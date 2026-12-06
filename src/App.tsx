import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  createInitialActivityFeed,
  createInitialFines,
  createInitialLockers,
  createInitialSessions,
  FACILITIES,
  INITIAL_AUDIT_LOGS,
  INITIAL_DEVICES,
  INITIAL_MEMBERS,
  INITIAL_MEMBERSHIP_PACKAGES,
  INITIAL_STAFF_USERS,
} from './data/mockData';
import type {
  ActivityFeedItem,
  AdminNavSection,
  AuditLogEntry,
  CardStatus,
  CheckInSession,
  DashboardConnectionState,
  DashboardViewState,
  FineRecord,
  KioskPayload,
  KioskState,
  LockerRecord,
  MemberRecord,
  MembershipPackage,
  PaymentStatus,
  RejectionReason,
  RfidDevice,
  SurfaceMode,
  UserRole,
} from './types/sportCenter';
import {
  computeFacilityOccupancy,
  formatLockerCode,
} from './utils/operations';
import { PublicWebsite } from './components/public/PublicWebsite';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { MemberRegistrationWizard } from './components/admin/MemberRegistrationWizard';
import { KioskCheckIn } from './components/kiosk/KioskCheckIn';
import { DeviceStatusView } from './components/devices/DeviceStatusView';
import { LoginModal } from './components/auth/LoginModal';
import { Button, Toast, UbLogoMark } from './components/ui/DesignSystemPrimitives';

const REJECTION_POOL: { reason: RejectionReason; memberName: string; facility: string }[] = [
  { reason: 'Kartu tidak terdaftar', memberName: 'Kartu #F4-8102', facility: 'Perangkat RFID Pintu Masuk Gym' },
  { reason: 'Kartu diblokir', memberName: 'Dimas Aditya Saputra', facility: 'Perangkat RFID Pintu Masuk Gym' },
  { reason: 'Membership berakhir', memberName: 'Dimas Aditya Saputra', facility: 'Perangkat RFID Pintu Masuk Gym' },
  { reason: 'Membership belum aktif', memberName: 'Calon Anggota #UB-2026-009', facility: 'Perangkat RFID Pintu Masuk Gym' },
  { reason: 'Anggota nonaktif', memberName: 'Reza Mahendra', facility: 'Perangkat RFID Pintu Masuk Gym' },
  { reason: 'Kunci sebelumnya belum dikembalikan', memberName: 'Fajar Ramadhan', facility: 'Perangkat RFID Pintu Masuk Gym' },
  { reason: 'Denda belum lunas', memberName: 'Bima Sakti Nugroho', facility: 'Perangkat RFID Pintu Masuk Gym' },
  { reason: 'Kunci loker sedang habis', memberName: 'Raka Pratama Putra', facility: 'Perangkat RFID Pintu Masuk Gym' },
];

interface ServerAppState {
  members: MemberRecord[];
  sessions: CheckInSession[];
  lockers: LockerRecord[];
  fines: FineRecord[];
  devices: RfidDevice[];
  packages: MembershipPackage[];
  activityFeed: ActivityFeedItem[];
  auditLogs: AuditLogEntry[];
  lastUpdatedMs: number;
}

interface StaffSessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

function getInitialSurface(): SurfaceMode {
  if (typeof window === 'undefined') return 'public';
  const params = new URLSearchParams(window.location.search);
  const s = params.get('surface');
  if (
    s === 'admin' ||
    s === 'wizard' ||
    s === 'kiosk' ||
    s === 'devices' ||
    s === 'public'
  ) {
    return s;
  }
  return 'public';
}

export default function App() {
  const [surface, setSurface] = useState<SurfaceMode>(getInitialSurface);
  const [darkMode, setDarkMode] = useState(false);
  const [role, setRole] = useState<UserRole>('admin');
  const [staffUser, setStaffUser] = useState<StaffSessionUser | null>(null);
  const [authRequired, setAuthRequired] = useState(true);
  const [loginOpen, setLoginOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return getInitialSurface() === 'admin' || params.get('login') === '1';
  });
  const [registerTrigger, setRegisterTrigger] = useState(0);
  const [rejectionCounter, setRejectionCounter] = useState(0);
  const [viewState, setViewState] = useState<DashboardViewState>('populated');

  const [sessions, setSessions] = useState<CheckInSession[]>(() =>
    createInitialSessions(Date.now())
  );
  const [activityFeed, setActivityFeed] = useState<ActivityFeedItem[]>(() =>
    createInitialActivityFeed(Date.now())
  );
  const [lockers, setLockers] = useState<LockerRecord[]>(() =>
    createInitialLockers(Date.now())
  );
  const [fines, setFines] = useState<FineRecord[]>(() =>
    createInitialFines(Date.now())
  );
  const [devices, setDevices] = useState<RfidDevice[]>(INITIAL_DEVICES);
  const [members, setMembers] = useState<MemberRecord[]>(INITIAL_MEMBERS);
  const [packages, setPackages] = useState<MembershipPackage[]>(INITIAL_MEMBERSHIP_PACKAGES);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);

  const [connectionState, setConnectionState] = useState<DashboardConnectionState>('live');
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number>(() => Date.now());
  const [pendingAdminTarget, setPendingAdminTarget] = useState<{
    nav: AdminNavSection;
    memberId?: string | null;
  } | null>(null);
  const consumePendingAdminTarget = useCallback(() => setPendingAdminTarget(null), []);

  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'danger' | 'info';
  } | null>(null);

  // Sync Tailwind dark class on <html> — Public & Kiosk use DESAIN.md dark theme; Admin/Wizard/Devices stay bright by default
  useEffect(() => {
    const root = document.documentElement;
    if (surface === 'public' || surface === 'kiosk' || darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode, surface]);

  const notify = useCallback(
    (message: string, tone: 'success' | 'danger' | 'info' = 'info') => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const actorLabel = staffUser
    ? `${staffUser.name} (${role === 'admin' ? 'Admin' : 'Staf Front-Desk'})`
    : role === 'admin'
      ? 'Adrian Maulana (Admin)'
      : 'Dewi Anggraini (Staf Front-Desk)';

  const applyServerState = useCallback((state: ServerAppState) => {
    setMembers(state.members);
    setSessions(state.sessions);
    setLockers(state.lockers);
    setFines(state.fines);
    setDevices(state.devices);
    setPackages(state.packages);
    setActivityFeed(state.activityFeed);
    setAuditLogs(state.auditLogs);
    setLastUpdatedMs(state.lastUpdatedMs ?? Date.now());
  }, []);

  const fetchLatestState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Gagal memuat state server');
      const data = (await res.json()) as ServerAppState;
      applyServerState(data);
      setConnectionState('live');
    } catch {
      // Keep fallback state if backend unreachable during static preview
    }
  }, [applyServerState]);

  useEffect(() => {
    void fetchLatestState();
  }, [fetchLatestState]);

  useEffect(() => {
    let active = true;
    void fetch('/api/health')
      .then(async (res) => {
        if (!res.ok) throw new Error('Gagal memeriksa backend.');
        return (await res.json()) as { backend?: string };
      })
      .then(async (health) => {
        if (!active) return;
        const requiresLogin = health.backend === 'mysql' || health.backend === 'sqlite';
        setAuthRequired(requiresLogin);
        if (!requiresLogin) {
          setStaffUser(null);
          setLoginOpen(false);
          if (new URLSearchParams(window.location.search).get('login') === '1') {
            setSurface('admin');
          }
          return;
        }

        const res = await fetch('/api/auth/me');
        if (res.status === 401) {
          if (surface === 'admin' || new URLSearchParams(window.location.search).get('login') === '1') {
            setLoginOpen(true);
          }
          return;
        }
        const data = (await res.json()) as { user?: StaffSessionUser; error?: string };
        if (!res.ok || !data.user) {
          throw new Error(data.error || 'Gagal memeriksa sesi login.');
        }
        setStaffUser(data.user);
        setRole(data.user.role);
        setLoginOpen(false);
        void fetchLatestState();
      })
      .catch(() => {
        if (!active) return;
        if (surface === 'admin') setLoginOpen(true);
      });
    return () => {
      active = false;
    };
  }, [surface]);

  const postMutation = useCallback(
    async (
      url: string,
      method: 'POST' | 'PATCH' | 'DELETE',
      body?: Record<string, unknown>
    ): Promise<ServerAppState | null> => {
      try {
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: body ? JSON.stringify({ ...body, actorLabel }) : JSON.stringify({ actorLabel }),
        });
        const data = (await res.json()) as { state?: ServerAppState; error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal menyimpan perubahan ke database.');
        }
        if (data.state) {
          applyServerState(data.state);
          return data.state;
        }
        return null;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menghubungi server database.';
        notify(msg, 'danger');
        return null;
      }
    },
    [actorLabel, applyServerState, notify]
  );

  const facilityOccupancy = useMemo(
    () => computeFacilityOccupancy(FACILITIES, sessions),
    [sessions]
  );

  const facilityCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of facilityOccupancy) {
      map[item.facilityId] = item.occupied;
    }
    return map;
  }, [facilityOccupancy]);

  const totalOccupied = useMemo(
    () => facilityOccupancy.reduce((acc, f) => acc + f.occupied, 0),
    [facilityOccupancy]
  );
  const totalCapacity = useMemo(
    () => facilityOccupancy.reduce((acc, f) => acc + f.capacity, 0),
    [facilityOccupancy]
  );

  // ==================== GYM ENTRANCE RFID TAP IN / TAP OUT ====================

  const handleProcessKioskTap = useCallback(
    async (
      uid: string,
      options?: {
        deviceId?: string;
        deviceName?: string;
        ignoreDebounce?: boolean;
      }
    ): Promise<{ kioskState: KioskState; payload: KioskPayload }> => {
      const res = await fetch('/api/kiosk/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid,
          deviceId: options?.deviceId ?? 'dev-1',
          deviceName: options?.deviceName ?? 'Perangkat RFID Pintu Masuk Gym',
          facilityId: 'gym',
          facilityName: 'Gym & Fitness Center',
          ignoreDebounce: Boolean(options?.ignoreDebounce),
        }),
      });
      const data = (await res.json()) as {
        kioskState: KioskState;
        payload: KioskPayload;
        state?: ServerAppState;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memproses tap kartu RFID.');
      }
      if (data.state) {
        applyServerState(data.state);
      }
      return {
        kioskState: data.kioskState,
        payload: data.payload,
      };
    },
    [applyServerState]
  );

  // ==================== SIMULATIONS & REJECTIONS ====================

  const handleSimulateCheckIn = useCallback(async () => {
    const eligibleMember = members.find(
      (m) =>
        m.accountStatus === 'active' &&
        m.membership.status === 'active' &&
        m.gymPresence === 'outside' &&
        !m.openKey &&
        m.fineStatus !== 'unpaid' &&
        m.cards.some((c) => c.status === 'Aktif')
    );

    if (!eligibleMember) {
      notify(
        'Semua anggota uji dengan kartu aktif & tanpa kunci tertunda sudah berada di dalam gym.',
        'info'
      );
      return;
    }

    const activeCard = eligibleMember.cards.find((c) => c.status === 'Aktif')!;
    try {
      const result = await handleProcessKioskTap(activeCard.uid, { ignoreDebounce: true });
      if (result.kioskState === 'success' && result.payload.assignedLockerCode) {
        notify(
          `Tap IN berhasil: ${eligibleMember.name} · Kunci Loker ${result.payload.assignedLockerCode}`,
          'success'
        );
      } else if (result.kioskState === 'rejected') {
        notify(result.payload.reasonTitle ?? 'Tap IN ditolak.', 'danger');
      }
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Gagal menjalankan simulasi Tap IN.',
        'danger'
      );
    }
  }, [members, handleProcessKioskTap, notify]);

  const handleRecordRejectedScan = useCallback(
    async (
      reason: RejectionReason,
      memberName: string,
      facilityName = 'Perangkat RFID Pintu Masuk Gym',
      deviceName = 'Perangkat RFID Pintu Masuk Gym',
      errorCode?: string
    ) => {
      await postMutation('/api/activity/rejection', 'POST', {
        reason,
        memberName,
        facilityName,
        deviceName,
        errorCode,
      });
    },
    [postMutation]
  );

  const handleSimulateRejected = useCallback(async () => {
    const item = REJECTION_POOL[rejectionCounter % REJECTION_POOL.length];
    setRejectionCounter((c) => c + 1);
    await handleRecordRejectedScan(item.reason, item.memberName, item.facility);
    notify(`Scan ditolak: ${item.reason} (${item.memberName})`, 'danger');
  }, [rejectionCounter, handleRecordRejectedScan, notify]);

  const handleAutoCloseOverdue = useCallback(async () => {
    try {
      const res = await fetch('/api/sessions/auto-close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorLabel }),
      });
      const data = (await res.json()) as {
        closedCount?: number;
        state?: ServerAppState;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Gagal menjalankan auto-tutup.');
      if (data.state) applyServerState(data.state);
      if (!data.closedCount) {
        notify('Tidak ada sesi terbuka yang perlu ditutup otomatis.', 'info');
      } else {
        notify(
          `${data.closedCount} sesi terbuka ditandai Auto-selesai. Kunci terkait berstatus Menunggu Pengembalian.`,
          'info'
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menutup sesi otomatis.', 'danger');
    }
  }, [actorLabel, applyServerState, notify]);

  const handleCloseSession = useCallback(
    async (sessionId: string, reason: string) => {
      const state = await postMutation(`/api/sessions/${encodeURIComponent(sessionId)}/close`, 'POST', {
        reason,
      });
      if (state) {
        notify(
          'Sesi kunjungan ditutup manual. Jika ada kunci loker, statusnya menjadi Menunggu Pengembalian.',
          'info'
        );
      }
    },
    [postMutation, notify]
  );

  // ==================== LOCKER RETURN CONFIRMATION & CORRECTION ====================

  const handleConfirmLockerReturn = useCallback(
    async (keyNumber: number, note?: string) => {
      const state = await postMutation(`/api/lockers/${keyNumber}/confirm-return`, 'POST', {
        note,
      });
      if (state) {
        notify(
          `Pengembalian kunci ${formatLockerCode(keyNumber)} dikonfirmasi. Status kembali Tersedia.`,
          'success'
        );
      }
    },
    [postMutation, notify]
  );

  const handleCorrectLockerStatus = useCallback(
    async (
      keyNumber: number,
      action: 'revert_return' | 'set_maintenance' | 'finish_maintenance' | 'restore_lost_to_available',
      reason: string
    ) => {
      const state = await postMutation(`/api/lockers/${keyNumber}/correct-status`, 'POST', {
        action,
        reason,
      });
      if (state) {
        const msgMap: Record<typeof action, string> = {
          revert_return: `Pengembalian kunci ${formatLockerCode(keyNumber)} dibatalkan (kembali Menunggu Pengembalian).`,
          set_maintenance: `Kunci ${formatLockerCode(keyNumber)} ditandai dalam Maintenance.`,
          finish_maintenance: `Maintenance kunci ${formatLockerCode(keyNumber)} selesai dan kembali Tersedia.`,
          restore_lost_to_available: `Status kunci ${formatLockerCode(keyNumber)} dipulihkan menjadi Tersedia.`,
        };
        notify(msgMap[action], 'info');
      }
    },
    [postMutation, notify]
  );

  const handleMarkLockerLost = useCallback(
    async (keyNumber: number, note: string) => {
      const state = await postMutation(`/api/lockers/${keyNumber}/lost`, 'POST', { note });
      if (state) {
        notify(
          `Kunci ${formatLockerCode(keyNumber)} ditandai hilang & denda Rp 50.000 diterbitkan.`,
          'info'
        );
      }
    },
    [postMutation, notify]
  );

  // ==================== FINES MANAGEMENT ====================

  const handlePayFine = useCallback(
    async (fineId: string) => {
      const state = await postMutation(`/api/fines/${encodeURIComponent(fineId)}/resolve`, 'POST', {
        action: 'paid',
      });
      if (state) notify('Pembayaran denda berhasil dicatat lunas.', 'success');
    },
    [postMutation, notify]
  );

  const handleWaiveFine = useCallback(
    async (fineId: string, reason: string) => {
      const state = await postMutation(`/api/fines/${encodeURIComponent(fineId)}/resolve`, 'POST', {
        action: 'waived',
        reason,
      });
      if (state) notify('Denda telah dibebaskan oleh Admin.', 'info');
    },
    [postMutation, notify]
  );

  const handleCancelFine = useCallback(
    async (fineId: string, reason: string) => {
      const state = await postMutation(`/api/fines/${encodeURIComponent(fineId)}/resolve`, 'POST', {
        action: 'cancelled',
        reason,
      });
      if (state) notify('Denda dibatalkan dan status kunci diperbarui.', 'info');
    },
    [postMutation, notify]
  );

  // ==================== DEVICES & MEMBERS ====================

  const handleToggleDeviceDisabled = useCallback(
    async (deviceId: string, reason?: string) => {
      const target = devices.find((d) => d.id === deviceId);
      const state = await postMutation(`/api/devices/${encodeURIComponent(deviceId)}`, 'PATCH', {
        reason,
      });
      if (state && target) {
        const restoring = target.status === 'disabled' || target.status === 'offline';
        notify(
          restoring
            ? `${target.name} diaktifkan kembali.`
            : `${target.name} dinonaktifkan.`,
          restoring ? 'success' : 'info'
        );
      }
    },
    [devices, postMutation, notify]
  );

  const handleEnrollCard = useCallback(
    async (memberId: string, newUid: string, replaceOldUid?: string | null, reason?: string) => {
      const state = await postMutation(`/api/members/${encodeURIComponent(memberId)}/cards`, 'POST', {
        newUid,
        replaceOldUid: replaceOldUid ?? null,
        reason,
      });
      if (state) notify(`Kartu RFID ${newUid} berhasil ditautkan.`, 'success');
    },
    [postMutation, notify]
  );

  const handleUpdateCardStatus = useCallback(
    async (memberId: string, uid: string, nextStatus: CardStatus, reason?: string) => {
      const state = await postMutation(
        `/api/members/${encodeURIComponent(memberId)}/cards/${encodeURIComponent(uid)}`,
        'PATCH',
        { nextStatus, reason }
      );
      if (state) notify(`Status kartu ${uid} diperbarui menjadi ${nextStatus}.`, 'info');
    },
    [postMutation, notify]
  );

  const handleCreateMember = useCallback(
    async (newMember: MemberRecord): Promise<boolean> => {
      const state = await postMutation('/api/members', 'POST', { member: newMember });
      if (state) notify(`Anggota baru ${newMember.name} berhasil disimpan ke database.`, 'success');
      return state !== null;
    },
    [postMutation, notify]
  );

  const handleUpdateMember = useCallback(
    async (
      memberId: string,
      patch: Partial<MemberRecord>,
      auditAction: string,
      auditDetail: string
    ): Promise<boolean> => {
      const state = await postMutation(`/api/members/${encodeURIComponent(memberId)}`, 'PATCH', {
        patch,
        auditAction,
        auditDetail,
      });
      if (state) {
        const memberName = state.members.find((member) => member.id === memberId)?.name ?? memberId;
        notify(`Profil anggota ${memberName} berhasil diperbarui.`, 'success');
      }
      return state !== null;
    },
    [postMutation, notify]
  );

  const handleDeleteMember = useCallback(
    async (memberId: string): Promise<boolean> => {
      const target = members.find((m) => m.id === memberId);
      const state = await postMutation(`/api/members/${encodeURIComponent(memberId)}`, 'DELETE');
      if (state && target) {
        notify(`Anggota ${target.name} dihapus permanen.`, 'info');
      }
      return state !== null;
    },
    [members, postMutation, notify]
  );

  const handleRenewOrChangePlan = useCallback(
    async (
      memberId: string,
      pkg: MembershipPackage,
      mode: 'renew' | 'change',
      paymentStatus: PaymentStatus,
      paymentMethod: string
    ) => {
      const target = members.find((m) => m.id === memberId);
      const state = await postMutation(
        `/api/members/${encodeURIComponent(memberId)}/membership`,
        'POST',
        { pkg, mode, paymentStatus, paymentMethod }
      );
      if (state && target) {
        notify(
          `${mode === 'renew' ? 'Perpanjang' : 'Ubah'} paket untuk ${target.name} berhasil disimpan.`,
          'success'
        );
      }
    },
    [members, postMutation, notify]
  );

  const handleCancelMembership = useCallback(
    async (memberId: string, reason: string) => {
      const target = members.find((m) => m.id === memberId);
      const state = await postMutation(
        `/api/members/${encodeURIComponent(memberId)}/cancel-membership`,
        'POST',
        { reason }
      );
      if (state && target) {
        notify(`Membership ${target.name} telah dibatalkan.`, 'info');
      }
    },
    [members, postMutation, notify]
  );

  const handleSavePlan = useCallback(
    async (plan: MembershipPackage, isNew: boolean) => {
      const state = await postMutation('/api/packages', 'POST', { plan, isNew });
      if (state) {
        notify(
          isNew ? `Paket "${plan.name}" berhasil ditambahkan.` : `Paket "${plan.name}" diperbarui.`,
          'success'
        );
      }
    },
    [postMutation, notify]
  );

  const handleTogglePlanActive = useCallback(
    async (planId: string) => {
      const target = packages.find((p) => p.id === planId);
      const state = await postMutation(
        `/api/packages/${encodeURIComponent(planId)}/toggle`,
        'POST'
      );
      if (state && target) {
        notify(
          `Paket "${target.name}" ${!target.active ? 'diaktifkan' : 'dinonaktifkan'}.`,
          'info'
        );
      }
    },
    [packages, postMutation, notify]
  );

  const handleConnectionChange = useCallback((next: DashboardConnectionState) => {
    setConnectionState(next);
    if (next === 'live') {
      void fetchLatestState();
    }
  }, [fetchLatestState]);

  return (
    <div className="min-h-screen">
      {surface === 'public' && (
        <PublicWebsite
          totalOccupied={totalOccupied}
          totalCapacity={totalCapacity}
          facilityCounts={facilityCounts}
          packages={packages}
          registerTrigger={registerTrigger}
          onOpenAdmin={() => {
            if (!authRequired || staffUser) setSurface('admin');
            else setLoginOpen(true);
          }}
          onNotify={notify}
        />
      )}

      {surface === 'admin' && (
        <AdminDashboard
          sessions={sessions}
          activityFeed={activityFeed}
          devices={devices}
          members={members}
          packages={packages}
          lockers={lockers}
          fines={fines}
          staffUsers={INITIAL_STAFF_USERS}
          currentUser={staffUser ?? {
            id: 'local',
            name: role === 'admin' ? 'Adrian Maulana' : 'Dewi Anggraini',
            email: role === 'admin'
              ? 'admin.sportcenter@ub.ac.id'
              : 'dewi.frontdesk@ub.ac.id',
            role,
          }}
          showLogout={authRequired}
          auditLogs={auditLogs}
          role={role}
          onRoleChange={(nextRole) => {
            setRole(
              !authRequired || staffUser?.role === 'admin' ? nextRole : 'staff'
            );
          }}
          connectionState={connectionState}
          viewState={viewState}
          onConnectionChange={handleConnectionChange}
          onViewStateChange={setViewState}
          lastUpdatedMs={lastUpdatedMs}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onSimulateCheckIn={() => void handleSimulateCheckIn()}
          onSimulateRejected={() => void handleSimulateRejected()}
          onAutoCloseOverdue={() => void handleAutoCloseOverdue()}
          onCloseSession={(id, reason) => void handleCloseSession(id, reason)}
          onToggleDeviceDisabled={(id, reason) => void handleToggleDeviceDisabled(id, reason)}
          onCreateMember={handleCreateMember}
          onUpdateMember={handleUpdateMember}
          onDeleteMember={handleDeleteMember}
          onRenewOrChangePlan={(id, pkg, mode, ps, pm) =>
            void handleRenewOrChangePlan(id, pkg, mode, ps, pm)
          }
          onCancelMembership={(id, reason) => void handleCancelMembership(id, reason)}
          onSavePlan={(plan, isNew) => void handleSavePlan(plan, isNew)}
          onTogglePlanActive={(id) => void handleTogglePlanActive(id)}
          onEnrollCard={(id, uid, oldUid, reason) =>
            void handleEnrollCard(id, uid, oldUid, reason)
          }
          onUpdateCardStatus={(id, uid, status, reason) =>
            void handleUpdateCardStatus(id, uid, status, reason)
          }
          onConfirmLockerReturn={(keyNum, note) => void handleConfirmLockerReturn(keyNum, note)}
          onCorrectLockerStatus={(keyNum, action, reason) =>
            void handleCorrectLockerStatus(keyNum, action, reason)
          }
          onMarkLockerLost={(keyNum, note) => void handleMarkLockerLost(keyNum, note)}
          onPayFine={(id) => void handlePayFine(id)}
          onWaiveFine={(id, reason) => void handleWaiveFine(id, reason)}
          onCancelFine={(id, reason) => void handleCancelFine(id, reason)}
          onOpenPublic={() => setSurface('public')}
          onLogout={() => {
            void fetch('/api/auth/logout', { method: 'POST' })
              .then((res) => {
                if (!res.ok) throw new Error('Gagal mengakhiri sesi login.');
                setStaffUser(null);
                setSurface('public');
                notify('Anda telah keluar dari dashboard.', 'info');
              })
              .catch((error) =>
                notify(
                  error instanceof Error ? error.message : 'Gagal mengakhiri sesi login.',
                  'danger'
                )
              );
          }}
          onOpenKiosk={() => setSurface('kiosk')}
          onOpenDevicesSurface={() => setSurface('devices')}
          onNotify={notify}
          initialTarget={pendingAdminTarget}
          onConsumeInitialTarget={consumePendingAdminTarget}
        />
      )}

      {surface === 'wizard' && (
        <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#111111] text-[#1d1d1f] dark:text-[#f5f5f7]">
          <header className="sticky top-0 z-30 bg-[#ffffff]/95 dark:bg-[#111111]/95 backdrop-blur-md border-b border-[#d2d2d7] dark:border-[#333336] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <UbLogoMark inverted={darkMode} />
              <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wider text-[#86868b] border-l border-[#d2d2d7] dark:border-[#333336] pl-4">
                Registrasi Anggota Baru
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setSurface('admin')}>
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Admin</span>
              </Button>
            </div>
          </header>
          <main className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
            <MemberRegistrationWizard
              members={members}
              packages={packages}
              devices={devices}
              onCompleteCreateMember={handleCreateMember}
              onOpenMemberProfile={(memberId) => {
                setPendingAdminTarget({ nav: 'anggota', memberId });
                setSurface('admin');
              }}
              onCancelToMembers={() => {
                setPendingAdminTarget({ nav: 'anggota', memberId: null });
                setSurface('admin');
              }}
              onNotify={notify}
            />
          </main>
        </div>
      )}

      {surface === 'kiosk' && (
        <KioskCheckIn
          devices={devices}
          onExitKiosk={() => setSurface('admin')}
          onProcessTap={handleProcessKioskTap}
        />
      )}

      {surface === 'devices' && (
        <DeviceStatusView
          devices={devices}
          role={role}
          lastUpdatedMs={lastUpdatedMs}
          standalone
          onToggleDeviceDisabled={(id, reason) => void handleToggleDeviceDisabled(id, reason)}
          onBackToAdmin={() => setSurface('admin')}
          onBackToPublic={() => setSurface('public')}
        />
      )}

      <LoginModal
        open={loginOpen && authRequired}
        onClose={() => {
          setLoginOpen(false);
          if (!staffUser) setSurface('public');
        }}
        onLoginSuccess={async (email, password) => {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            user?: StaffSessionUser;
            error?: string;
          };
          if (!res.ok || !data.user) {
            throw new Error(
              data.error ||
                (res.status === 404
                  ? 'API login database tidak ditemukan. Jalankan backend PHP/MySQL XAMPP.'
                  : 'Gagal masuk ke dashboard.')
            );
          }
          setStaffUser(data.user);
          setRole(data.user.role);
          setLoginOpen(false);
          setSurface('admin');
          await fetchLatestState();
          notify(`Berhasil masuk sebagai ${data.user.name}.`, 'success');
        }}
        onNotify={notify}
      />

      <Toast
        message={toast?.message ?? null}
        tone={toast?.tone ?? 'info'}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
