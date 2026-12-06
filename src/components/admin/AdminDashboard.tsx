import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Download,
  ExternalLink,
  FileBarChart2,
  Flag,
  History,
  IdCard,
  KeyRound,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  UserCog,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { FACILITIES } from '../../data/mockData';
import type {
  ActivityFeedItem,
  AdminNavSection,
  AuditLogEntry,
  CardStatus,
  CheckInSession,
  DashboardConnectionState,
  DashboardViewState,
  FineRecord,
  LockerRecord,
  MemberRecord,
  MembershipPackage,
  PaymentStatus,
  RfidDevice,
  SessionStatus,
  StaffUser,
  UserRole,
} from '../../types/sportCenter';
import {
  buildCsvExport,
  computeAdminDashboardStats,
  computeSessionStatus,
  filterSessions,
  formatDurationHMS,
  formatIndoDate,
  formatLockerCode,
  formatSecondsHMS,
  formatWibTime,
  isSessionOpen,
  maskMemberForRole,
} from '../../utils/operations';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Input,
  LiveIndicator,
  Pagination,
  Select,
  Skeleton,
  StatCard,
} from '../ui/DesignSystemPrimitives';
import { DeviceStatusView } from '../devices/DeviceStatusView';
import { MemberManagementSection } from './MemberManagementSection';
import { MemberRegistrationWizard } from './MemberRegistrationWizard';
import {
  MembershipManagementPage,
  RfidCardsManagementPage,
} from './MembershipAndCardsPages';
import {
  FinesManagementPage,
  LockerManagementPage,
} from './LockerAndFinesPages';

interface AdminDashboardProps {
  sessions: CheckInSession[];
  activityFeed: ActivityFeedItem[];
  devices: RfidDevice[];
  members: MemberRecord[];
  packages: MembershipPackage[];
  lockers: LockerRecord[];
  fines: FineRecord[];
  staffUsers: StaffUser[];
  currentUser: { id: string; name: string; email: string; role: UserRole };
  showLogout: boolean;
  auditLogs: AuditLogEntry[];
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  connectionState: DashboardConnectionState;
  viewState: DashboardViewState;
  lastUpdatedMs: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onConnectionChange: (state: DashboardConnectionState) => void;
  onViewStateChange: (state: DashboardViewState) => void;
  onSimulateCheckIn: () => void;
  onSimulateRejected: () => void;
  onAutoCloseOverdue: () => void;
  onCloseSession: (sessionId: string, reason: string) => void;
  onToggleDeviceDisabled: (deviceId: string, reason?: string) => void;
  onCreateMember: (newMember: MemberRecord) => Promise<boolean>;
  onUpdateMember: (
    memberId: string,
    patch: Partial<MemberRecord>,
    auditAction: string,
    auditDetail: string
  ) => Promise<boolean>;
  onDeleteMember: (memberId: string) => Promise<boolean>;
  onRenewOrChangePlan: (
    memberId: string,
    pkg: MembershipPackage,
    mode: 'renew' | 'change',
    paymentStatus: PaymentStatus,
    paymentMethod: string
  ) => void;
  onCancelMembership: (memberId: string, reason: string) => void;
  onSavePlan: (plan: MembershipPackage, isNew: boolean) => void;
  onTogglePlanActive: (planId: string) => void;
  onEnrollCard: (
    memberId: string,
    uid: string,
    replaceOldUid?: string | null,
    reason?: string
  ) => void;
  onUpdateCardStatus: (
    memberId: string,
    uid: string,
    nextStatus: CardStatus,
    reason?: string
  ) => void;
  onConfirmLockerReturn: (keyNumber: number, note?: string) => void;
  onCorrectLockerStatus: (
    keyNumber: number,
    action: 'revert_return' | 'set_maintenance' | 'finish_maintenance' | 'restore_lost_to_available',
    reason: string
  ) => void;
  onMarkLockerLost: (keyNumber: number, note: string) => void;
  onPayFine: (fineId: string) => void;
  onWaiveFine: (fineId: string, reason: string) => void;
  onCancelFine: (fineId: string, reason: string) => void;
  onOpenPublic: () => void;
  onLogout: () => void;
  onOpenKiosk: () => void;
  onOpenDevicesSurface: () => void;
  onNotify: (message: string, tone?: 'success' | 'danger' | 'info') => void;
  initialTarget?: { nav: AdminNavSection; memberId?: string | null } | null;
  onConsumeInitialTarget?: () => void;
}

interface SidebarNavItem {
  id: AdminNavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const SIDEBAR_GROUPS: { groupLabel: string; items: SidebarNavItem[] }[] = [
  {
    groupLabel: 'Operasional',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'absensi', label: 'Absensi', icon: ClipboardList },
      { id: 'loker', label: 'Loker', icon: KeyRound },
      { id: 'denda', label: 'Denda', icon: Banknote },
      { id: 'perangkat', label: 'Perangkat', icon: Wifi },
    ],
  },
  {
    groupLabel: 'Keanggotaan',
    items: [
      { id: 'anggota', label: 'Anggota', icon: Users },
      { id: 'membership', label: 'Membership', icon: IdCard },
      { id: 'kartu-rfid', label: 'Kartu RFID', icon: CreditCard },
    ],
  },
  {
    groupLabel: 'Administrasi',
    items: [
      { id: 'laporan', label: 'Laporan', icon: FileBarChart2 },
      { id: 'pengguna', label: 'Pengguna', icon: UserCog, adminOnly: true },
      { id: 'audit-log', label: 'Audit Log', icon: History, adminOnly: true },
      { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
];

const NAV_TITLES: Record<AdminNavSection, string> = {
  dashboard: 'Dashboard Operasional',
  anggota: 'Direktori Anggota',
  registrasi: 'Registrasi Anggota Baru',
  membership: 'Manajemen Membership',
  'kartu-rfid': 'Kartu RFID',
  loker: 'Manajemen Loker',
  denda: 'Manajemen Denda',
  absensi: 'Log Absensi',
  laporan: 'Laporan & Privasi',
  perangkat: 'Perangkat RFID & Reader',
  pengguna: 'Pengguna Sistem',
  'audit-log': 'Audit Log',
  pengaturan: 'Pengaturan',
};

export function AdminDashboard({
  sessions,
  activityFeed,
  devices,
  members,
  packages,
  lockers,
  fines,
  staffUsers,
  currentUser,
  showLogout,
  auditLogs,
  role,
  onRoleChange,
  connectionState,
  viewState,
  lastUpdatedMs,
  darkMode,
  onToggleDarkMode,
  onConnectionChange,
  onViewStateChange,
  onSimulateCheckIn,
  onSimulateRejected,
  onAutoCloseOverdue,
  onCloseSession,
  onToggleDeviceDisabled,
  onCreateMember,
  onUpdateMember,
  onDeleteMember,
  onRenewOrChangePlan,
  onCancelMembership,
  onSavePlan,
  onTogglePlanActive,
  onEnrollCard,
  onUpdateCardStatus,
  onConfirmLockerReturn,
  onCorrectLockerStatus,
  onMarkLockerLost,
  onPayFine,
  onWaiveFine,
  onCancelFine,
  onOpenPublic,
  onLogout,
  onOpenKiosk,
  onOpenDevicesSurface,
  onNotify,
  initialTarget,
  onConsumeInitialTarget,
}: AdminDashboardProps) {
  const [activeNav, setActiveNav] = useState<AdminNavSection>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [simMenuOpen, setSimMenuOpen] = useState(false);

  // Consume deep-link target when arriving from standalone wizard (?surface=wizard)
  useEffect(() => {
    if (!initialTarget) return;
    setActiveNav(initialTarget.nav);
    setSelectedMemberProfileId(initialTarget.memberId ?? null);
    onConsumeInitialTarget?.();
  }, [initialTarget, onConsumeInitialTarget]);

  // Redirect away from admin-only sections if role changes to staff
  useEffect(() => {
    if (role !== 'admin' && (activeNav === 'pengguna' || activeNav === 'audit-log')) {
      setActiveNav('dashboard');
    }
  }, [role, activeNav]);

  // 1-second ticker for live duration counters
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (connectionState === 'offline') return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [connectionState]);

  // Active session table filters (debounced search lives inside panel, never in sticky topbar)
  const [sessionSearchInput, setSessionSearchInput] = useState('');
  const [debouncedSessionQuery, setDebouncedSessionQuery] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSessionQuery(sessionSearchInput), 250);
    return () => window.clearTimeout(t);
  }, [sessionSearchInput]);

  const [facilityFilter, setFacilityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SessionStatus>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<'today' | '7d' | 'all'>('today');
  const [page, setPage] = useState(1);

  const [auditQuery, setAuditQuery] = useState('');

  // Selected session for detail drawer & manual close confirmation
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [confirmCloseModalOpen, setConfirmCloseModalOpen] = useState(false);

  // Selected member profile (null shows member directory table)
  const [selectedMemberProfileId, setSelectedMemberProfileId] = useState<string | null>(null);
  const [photoRetentionDays, setPhotoRetentionDays] = useState('30');

  const newestArrival = sessions.find((s) => s.isNewArrival);

  const visibleSidebarGroups = useMemo(
    () =>
      SIDEBAR_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.adminOnly || role === 'admin'),
      })).filter((group) => group.items.length > 0),
    [role]
  );

  const enrichedSessions = useMemo(
    () =>
      sessions.map((s) => ({
        ...s,
        status: computeSessionStatus(s.checkedInAt, nowMs, s.status),
      })),
    [sessions, nowMs]
  );

  const filteredSessions = useMemo(
    () =>
      filterSessions(enrichedSessions, {
        query: debouncedSessionQuery,
        facilityId: facilityFilter,
        status: statusFilter,
        dateRange: dateRangeFilter,
        nowMs,
        members,
      }),
    [enrichedSessions, debouncedSessionQuery, facilityFilter, statusFilter, dateRangeFilter, nowMs, members]
  );

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / pageSize));
  const pagedSessions = filteredSessions.slice((page - 1) * pageSize, page * pageSize);


  const dashboardStats = useMemo(
    () => computeAdminDashboardStats(members, enrichedSessions, lockers, nowMs),
    [members, enrichedSessions, lockers, nowMs]
  );

  const rejectedTodayCount = activityFeed.filter((a) => a.type === 'rejected').length;
  const onlineDevicesCount = devices.filter((d) => d.status === 'online').length;

  const selectedSession =
    enrichedSessions.find((s) => s.sessionId === selectedSessionId) ?? null;

  const hasActiveFilters =
    sessionSearchInput.trim().length > 0 ||
    facilityFilter !== 'all' ||
    statusFilter !== 'all' ||
    dateRangeFilter !== 'today';

  const resetFilters = () => {
    setSessionSearchInput('');
    setDebouncedSessionQuery('');
    setFacilityFilter('all');
    setStatusFilter('all');
    setDateRangeFilter('today');
    setPage(1);
  };

  const handleExportCsv = () => {
    const csv = buildCsvExport(filteredSessions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ub-sport-center-absensi.csv';
    link.click();
    URL.revokeObjectURL(url);
    onNotify('Laporan CSV diekspor tanpa foto anggota (sesuai kebijakan privasi).', 'success');
  };

  const renderStatusBadge = (status: SessionStatus) => {
    if (status === 'active') return <Badge tone="active">Aktif</Badge>;
    if (status === 'overtime') return <Badge tone="overtime">Melebihi batas</Badge>;
    if (status === 'auto_closed') return <Badge tone="warning">Auto-selesai</Badge>;
    return <Badge tone="completed">Selesai</Badge>;
  };

  const lastUpdatedText = formatWibTime(lastUpdatedMs);

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between py-5 px-3.5 overflow-y-auto">
      <div className="space-y-6">
        <div className="px-2.5 flex items-center justify-center">
          <img
            src="/ubsc.svg"
            alt="UB Sport Center"
            className={`h-14 w-14 shrink-0 object-contain ${darkMode ? 'brightness-0 invert' : ''}`}
          />
        </div>

        <nav aria-label="Menu admin" className="space-y-5">
          {visibleSidebarGroups.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              <div className="px-3 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                {group.groupLabel}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    activeNav === item.id ||
                    (item.id === 'anggota' && activeNav === 'registrasi');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(item.id);
                        if (item.id === 'anggota') {
                          setSelectedMemberProfileId(null);
                        }
                        setMobileSidebarOpen(false);
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full h-10 px-3.5 rounded-[980px] flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#0071e3] text-[#ffffff]'
                          : 'text-[#6e6e73] dark:text-[#cccccc] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] dark:hover:bg-[#333336]/70 dark:hover:text-[#f5f5f7]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="pt-4 border-t border-[#d2d2d7] dark:border-[#333336] space-y-1.5">
        <Button variant="secondary" size="sm" onClick={onOpenKiosk} className="w-full justify-start">
          <Activity className="w-4 h-4 text-[#0071e3] dark:text-[#00d959]" />
          <span>Perangkat RFID Pintu Gym</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onOpenPublic} className="w-full justify-start">
          <ExternalLink className="w-4 h-4" />
          <span>Lihat Website Publik</span>
        </Button>
      </div>
    </div>
  );

  const currentPageTitle =
    activeNav === 'dashboard' && role === 'staff'
      ? 'Meja Layanan Front-Desk'
      : NAV_TITLES[activeNav];

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#111111] text-[#1d1d1f] dark:text-[#f5f5f7] flex">
      {/* Screen reader live announcement for new RFID check-ins */}
      <div className="sr-only" aria-live="polite">
        {newestArrival
          ? `Check-in baru: ${newestArrival.member.name} di ${newestArrival.facility}`
          : ''}
      </div>

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#ffffff] dark:bg-[#000000] border-r border-[#d2d2d7] dark:border-[#333336] sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile / Tablet Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 bg-[#ffffff] dark:bg-[#000000] border-r border-[#d2d2d7] dark:border-[#333336] h-full">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 bg-[#ffffff]/90 dark:bg-[#111111]/90 backdrop-blur-md border-b border-[#d2d2d7] dark:border-[#333336]">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Buka menu samping"
                className="lg:hidden w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-full border border-[#d2d2d7] dark:border-[#333336] hover:bg-[#f5f5f7] dark:hover:bg-[#333336] cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="hidden md:flex items-center gap-2 min-w-0 text-sm">
                <span className="text-[#86868b] whitespace-nowrap">
                  UB Sport Center
                </span>
                <span className="text-[#6e6e73]">/</span>
                <span className="font-display font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] truncate">
                  {currentPageTitle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 relative">
              {/* Role Segmented Switcher: Admin | Front-Desk */}
              <div
                role="group"
                aria-label="Pilih mode tampilan staf"
                className="hidden sm:inline-flex items-center p-1 rounded-[980px] bg-[#f5f5f7] dark:bg-[#000000] border border-[#d2d2d7] dark:border-[#333336]"
              >
                <button
                  type="button"
                  onClick={() => onRoleChange('admin')}
                  aria-pressed={role === 'admin'}
                  className={`h-7 px-3.5 rounded-[980px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    role === 'admin'
                      ? 'bg-[#ffffff] dark:bg-[#333336] text-[#1d1d1f] dark:text-[#f5f5f7]'
                      : 'text-[#6e6e73] dark:text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                  }`}
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => onRoleChange('staff')}
                  aria-pressed={role === 'staff'}
                  className={`h-7 px-3.5 rounded-[980px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    role === 'staff'
                      ? 'bg-[#ffffff] dark:bg-[#333336] text-[#1d1d1f] dark:text-[#f5f5f7]'
                      : 'text-[#6e6e73] dark:text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                  }`}
                >
                  Front-Desk
                </button>
              </div>

              <LiveIndicator state={connectionState} lastUpdatedLabel={lastUpdatedText} />

              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveNav('registrasi')}
                className="shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden md:inline">Registrasi Anggota</span>
                <span className="md:hidden">Registrasi</span>
              </Button>

              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-[#d2d2d7] dark:border-[#333336] hover:bg-[#f5f5f7] dark:hover:bg-[#333336] cursor-pointer transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-expanded={profileMenuOpen}
                  aria-label="Menu profil staf"
                  className="h-9 pl-1.5 pr-3 rounded-[980px] border border-[#d2d2d7] dark:border-[#333336] bg-[#ffffff] dark:bg-[#000000] inline-flex items-center gap-2 hover:bg-[#f5f5f7] dark:hover:bg-[#333336] cursor-pointer transition-colors"
                >
                  <Avatar
                    name={currentUser.name}
                    showPhoto={false}
                    size="sm"
                  />
                  <span className="hidden xl:inline text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] whitespace-nowrap">
                    {currentUser.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#86868b]" />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-[28px] bg-[#ffffff] dark:bg-[#000000] border border-[#d2d2d7] dark:border-[#333336] p-2.5 z-50 space-y-1 text-sm"
                  >
                    <div className="px-3 py-2 border-b border-zinc-200 dark:border-[#333336]">
                      <div className="font-semibold text-zinc-950 dark:text-white">
                        {currentUser.name}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {currentUser.email} · {currentUser.role === 'admin' ? 'Admin' : 'Front-Desk'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onRoleChange(role === 'admin' ? 'staff' : 'admin');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
                    >
                      Beralih ke {role === 'admin' ? 'Staf Front-Desk' : 'Admin Penuh'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenDevicesSurface();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer"
                    >
                      Buka Layar Status Perangkat
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenPublic();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      Keluar ke Website Publik
                    </button>
                    {showLogout && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        Keluar dari akun
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Offline / Stale Banner */}
        {connectionState === 'offline' && (
          <div
            role="alert"
            className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Koneksi terputus — menampilkan data terakhir yang tersimpan (sejak{' '}
                <strong className="font-mono-tabular">{lastUpdatedText}</strong>).
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => onConnectionChange('live')}>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Hubungkan Ulang</span>
            </Button>
          </div>
        )}

        {/* Partial Data Warning Banner */}
        {viewState === 'partial' && (
          <div
            role="alert"
            className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Sebagian data tidak termuat — arus aktivitas tap RFID tertunda dari server. Sesi
                aktif dan okupansi fasilitas tetap tersedia.
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => onViewStateChange('populated')}>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Muat Ulang Penuh</span>
            </Button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <>
              {/* Clean Role-Aware Workspace Header */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {role === 'admin'
                      ? 'Panel Admin · Adrian Maulana'
                      : 'Meja Front-Desk · Dewi Anggraini'}
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {role === 'admin'
                      ? 'Pemantauan Kunjungan Real-Time'
                      : 'Dashboard Layanan Front-Desk'}
                  </h1>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {role === 'admin'
                      ? 'Pantau pengunjung aktif, okupansi tiap fasilitas, dan aktivitas tap RFID secara langsung.'
                      : 'Kelola penerimaan anggota, kartu RFID, serta pantau kehadiran pengunjung di gerbang masuk.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 relative">
                  <div
                    role="group"
                    aria-label="Pilih mode tampilan staf (mobile)"
                    className="sm:hidden inline-flex items-center p-1 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336]"
                  >
                    <button
                      type="button"
                      onClick={() => onRoleChange('admin')}
                      aria-pressed={role === 'admin'}
                      className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        role === 'admin'
                          ? 'bg-[#0071e3] text-white dark:bg-blue-600'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => onRoleChange('staff')}
                      aria-pressed={role === 'staff'}
                      className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        role === 'staff'
                          ? 'bg-[#0071e3] text-white dark:bg-blue-600'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      Front-Desk
                    </button>
                  </div>
                  <Button variant="primary" size="sm" onClick={onSimulateCheckIn}>
                    <Plus className="w-4 h-4" />
                    <span>Simulasi Check-in</span>
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleExportCsv}>
                    <Download className="w-4 h-4" />
                    <span>Ekspor CSV</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setSimMenuOpen((v) => !v)}
                    aria-expanded={simMenuOpen}
                    className="h-9 px-3 rounded-xl border border-zinc-200 dark:border-[#6e6e73] bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mode Uji</span>
                  </button>

                  {simMenuOpen && (
                    <div className="absolute right-0 top-11 w-72 rounded-2xl bg-white dark:bg-[#000000] border border-zinc-200 dark:border-[#333336] shadow-2xl p-3.5 z-40 space-y-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-zinc-900 dark:text-white">
                          Simulasi &amp; Status Tampilan
                        </span>
                        <button
                          type="button"
                          onClick={() => setSimMenuOpen(false)}
                          aria-label="Tutup menu uji"
                          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-zinc-500">Status Data</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { id: 'populated', label: 'Normal' },
                              { id: 'loading', label: 'Loading' },
                              { id: 'empty', label: 'Empty' },
                              { id: 'partial', label: 'Partial' },
                              { id: 'error', label: 'Error' },
                            ] as const
                          ).map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => onViewStateChange(st.id)}
                              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                                viewState === st.id
                                  ? 'bg-[#0071e3] text-white dark:bg-blue-600'
                                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-zinc-500">Koneksi</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { id: 'live', label: 'Live' },
                              { id: 'reconnecting', label: 'Menghubungkan ulang' },
                              { id: 'offline', label: 'Offline' },
                            ] as const
                          ).map((conn) => (
                            <button
                              key={conn.id}
                              type="button"
                              onClick={() => onConnectionChange(conn.id)}
                              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                                connectionState === conn.id
                                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                              }`}
                            >
                              {conn.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-zinc-200 dark:border-[#333336] space-y-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            onSimulateRejected();
                            setSimMenuOpen(false);
                          }}
                          className="w-full"
                        >
                          Simulasi Tap Ditolak
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            onAutoCloseOverdue();
                            setSimMenuOpen(false);
                          }}
                          className="w-full"
                        >
                          Simulasi Auto-Tutup Jam Tutup
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Front-Desk Quick Action Shortcuts */}
              {role === 'staff' && (
                <section aria-label="Pintasan layanan front-desk" className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveNav('registrasi')}
                    className="group text-left p-5 rounded-2xl bg-white dark:bg-[#000000] border border-zinc-200/80 dark:border-[#333336] hover:border-[#0071e3]/40 dark:hover:border-blue-500/40 shadow-[0_1px_2px_rgba(10,10,11,0.03)] transition-all cursor-pointer flex items-start gap-4"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#0071e3]/10 text-[#0071e3] dark:bg-blue-950 dark:text-blue-300 flex items-center justify-center shrink-0">
                      <UserPlus className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-sm text-zinc-950 dark:text-white flex items-center justify-between gap-2">
                        <span>Registrasi Anggota Baru</span>
                        <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#0071e3] dark:group-hover:text-blue-400 transition-colors shrink-0" />
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        Daftarkan member, pilih paket &amp; tautkan kartu RFID baru.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveNav('anggota')}
                    className="group text-left p-5 rounded-2xl bg-white dark:bg-[#000000] border border-zinc-200/80 dark:border-[#333336] hover:border-[#0071e3]/40 dark:hover:border-blue-500/40 shadow-[0_1px_2px_rgba(10,10,11,0.03)] transition-all cursor-pointer flex items-start gap-4"
                  >
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <CreditCard className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-sm text-zinc-950 dark:text-white flex items-center justify-between gap-2">
                        <span>Direktori &amp; Kartu RFID</span>
                        <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#0071e3] dark:group-hover:text-blue-400 transition-colors shrink-0" />
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        Cari profil anggota, perpanjang paket, atau blokir kartu hilang.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveNav('perangkat')}
                    className="group text-left p-5 rounded-2xl bg-white dark:bg-[#000000] border border-zinc-200/80 dark:border-[#333336] hover:border-[#0071e3]/40 dark:hover:border-blue-500/40 shadow-[0_1px_2px_rgba(10,10,11,0.03)] transition-all cursor-pointer flex items-start gap-4"
                  >
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <Wifi className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-sm text-zinc-950 dark:text-white flex items-center justify-between gap-2">
                        <span>Status Kiosk &amp; Reader</span>
                        <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#0071e3] dark:group-hover:text-blue-400 transition-colors shrink-0" />
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        Pantau kesehatan reader resepsionis dan kiosk gerbang utama.
                      </p>
                    </div>
                  </button>
                </section>
              )}

              {/* A. STATS ROW (8 Summary Statistics: Member, Kehadiran & Inventaris 40 Kunci) */}
              <section aria-label="Ringkasan metrik operasional" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                  <span className="font-medium">
                    Ringkasan Operasional · Perangkat Online:{' '}
                    <strong className="font-mono-tabular text-zinc-800 dark:text-zinc-200">
                      {onlineDevicesCount}/{devices.length}
                    </strong>{' '}
                    · Scan Ditolak:{' '}
                    <strong className="font-mono-tabular text-zinc-800 dark:text-zinc-200">
                      {rejectedTodayCount}
                    </strong>
                  </span>
                  <span className="font-mono-tabular">
                    Terakhir diperbarui: {lastUpdatedText}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {viewState === 'loading' ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <Card key={i} className="p-5 space-y-3">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-8 w-16" />
                        <Skeleton className="h-3 w-36" />
                      </Card>
                    ))
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveNav('anggota')}
                        className="text-left h-full rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                      >
                        <StatCard
                          label="Total Member Terdaftar"
                          value={viewState === 'empty' ? 0 : dashboardStats.totalRegisteredMembers}
                          subtext="Seluruh sivitas & umum terdaftar"
                          tone="neutral"
                          icon={<Users className="w-4 h-4" />}
                        />
                      </button>
                      <StatCard
                        label="Member Sedang di Gym"
                        value={viewState === 'empty' ? 0 : dashboardStats.membersInsideGym}
                        subtext="Sesi aktif belum Tap OUT"
                        tone="info"
                        icon={<Activity className="w-4 h-4" />}
                      />
                      <StatCard
                        label="Member Telah Keluar"
                        value={viewState === 'empty' ? 0 : dashboardStats.membersExitedGym}
                        subtext="Sudah Tap OUT / selesai hari ini"
                        tone="success"
                        icon={<CheckCircle2 className="w-4 h-4" />}
                      />
                      <button
                        type="button"
                        onClick={() => setActiveNav('loker')}
                        className="text-left h-full rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                      >
                        <StatCard
                          label="Total Kunci Loker"
                          value={dashboardStats.totalLockers}
                          subtext="Inventaris nomor #1 hingga #40"
                          tone="neutral"
                          icon={<KeyRound className="w-4 h-4" />}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveNav('loker')}
                        className="text-left h-full rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                      >
                        <StatCard
                          label="Kunci Tersedia"
                          value={viewState === 'empty' ? 0 : dashboardStats.availableLockers}
                          subtext="Siap alokasi berurutan (FIFO)"
                          tone="success"
                          icon={<KeyRound className="w-4 h-4" />}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveNav('loker')}
                        className="text-left h-full rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                      >
                        <StatCard
                          label="Kunci Sedang Digunakan"
                          value={viewState === 'empty' ? 0 : dashboardStats.inUseLockers}
                          subtext="Dipegang member selama latihan"
                          tone="info"
                          icon={<KeyRound className="w-4 h-4" />}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveNav('loker')}
                        className="text-left h-full rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                      >
                        <StatCard
                          label="Menunggu Pengembalian"
                          value={viewState === 'empty' ? 0 : dashboardStats.returnPendingLockers}
                          subtext={
                            dashboardStats.returnPendingLockers > 0
                              ? 'Sudah Tap OUT · perlu konfirmasi admin'
                              : 'Belum ada kunci tertunda'
                          }
                          tone={dashboardStats.returnPendingLockers > 0 ? 'warning' : 'neutral'}
                          icon={<AlertTriangle className="w-4 h-4" />}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveNav('loker')}
                        className="text-left h-full rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                      >
                        <StatCard
                          label="Kunci Maintenance"
                          value={viewState === 'empty' ? 0 : dashboardStats.maintenanceLockers}
                          subtext="Sementara tidak dialokasikan"
                          tone={dashboardStats.maintenanceLockers > 0 ? 'warning' : 'neutral'}
                          icon={<Settings className="w-4 h-4" />}
                        />
                      </button>
                    </>
                  )}
                </div>
              </section>

              {/* MAIN GRID: Live Check-in Panel */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* B. LIVE CHECK-IN PANEL */}
                <Card className="xl:col-span-12 overflow-hidden">
                  <div className="p-5 border-b border-zinc-200 dark:border-[#333336] space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-bold">
                          Sesi Check-in Aktif &amp; Riwayat Hari Ini
                        </h2>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Klik baris anggota untuk membuka detail kunjungan ·{' '}
                          <span className="font-mono-tabular">
                            Terakhir diperbarui: {lastUpdatedText}
                          </span>
                        </p>
                      </div>
                      {hasActiveFilters && (
                        <Button variant="ghost" size="sm" onClick={resetFilters}>
                          <X className="w-3.5 h-3.5" />
                          <span>Reset Filter</span>
                        </Button>
                      )}
                    </div>

                    {/* Filters (Search inside panel toolbar, never in sticky topbar) */}
                    <div className="space-y-2.5">
                      <div className="relative">
                        <Search
                          className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          aria-label="Cari sesi anggota atau UID"
                          placeholder="Cari nama anggota, ID UB, atau UID kartu..."
                          value={sessionSearchInput}
                          onChange={(e) => {
                            setSessionSearchInput(e.target.value);
                            setPage(1);
                          }}
                          className="w-full h-10 pl-9 pr-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-[#6e6e73] text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0071e3]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <Select
                          aria-label="Filter fasilitas"
                          value={facilityFilter}
                          onChange={(e) => {
                            setFacilityFilter(e.target.value);
                            setPage(1);
                          }}
                          options={[
                            { value: 'all', label: 'Semua Fasilitas' },
                            ...FACILITIES.map((f) => ({ value: f.id, label: f.name })),
                          ]}
                        />
                        <Select
                          aria-label="Filter status sesi"
                          value={statusFilter}
                          onChange={(e) => {
                            setStatusFilter(e.target.value as 'all' | SessionStatus);
                            setPage(1);
                          }}
                          options={[
                            { value: 'all', label: 'Semua Status' },
                            { value: 'active', label: 'Aktif' },
                            { value: 'overtime', label: 'Melebihi batas' },
                            { value: 'completed', label: 'Selesai' },
                            { value: 'auto_closed', label: 'Auto-selesai' },
                          ]}
                        />
                        <Select
                          aria-label="Filter rentang tanggal"
                          value={dateRangeFilter}
                          onChange={(e) => {
                            setDateRangeFilter(e.target.value as 'today' | '7d' | 'all');
                            setPage(1);
                          }}
                          options={[
                            { value: 'today', label: 'Hari Ini (24 Jam)' },
                            { value: '7d', label: '7 Hari Terakhir' },
                            { value: 'all', label: 'Semua Riwayat' },
                          ]}
                        />
                      </div>
                    </div>
                  </div>

                  {viewState === 'loading' ? (
                    <div className="p-5 space-y-4">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-4">
                          <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-48" />
                            <Skeleton className="h-3 w-32" />
                          </div>
                          <Skeleton className="h-6 w-20" />
                        </div>
                      ))}
                    </div>
                  ) : viewState === 'error' ? (
                    <div className="py-14 px-6 text-center space-y-3">
                      <AlertTriangle className="w-9 h-9 text-red-600 mx-auto" />
                      <h3 className="text-base font-bold">Gagal Memuat Sesi Real-Time</h3>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                        Terjadi gangguan saat menyinkronkan data dari server absensi RFID.
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onViewStateChange('populated')}
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>Coba Lagi</span>
                      </Button>
                    </div>
                  ) : viewState === 'empty' || pagedSessions.length === 0 ? (
                    <EmptyState
                      title="Belum ada anggota di fasilitas ini."
                      description="Tidak ada sesi aktif yang sesuai dengan kriteria pencarian atau filter saat ini."
                      actionLabel={hasActiveFilters ? 'Reset Filter' : 'Tampilkan Data Contoh'}
                      onAction={() => {
                        if (viewState === 'empty') {
                          onViewStateChange('populated');
                        } else {
                          resetFilters();
                        }
                      }}
                    />
                  ) : (
                    <div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-zinc-200 dark:border-[#333336] bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                              <th className="py-3 pl-4 pr-2">Anggota</th>
                              <th className="py-3 px-2">Kunci</th>
                              <th className="py-3 px-2">Waktu</th>
                              <th className="py-3 px-2">Durasi</th>
                              <th className="py-3 pl-2 pr-4 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800 text-sm">
                            {pagedSessions.map((session) => {
                              const masked = maskMemberForRole(session.member, role);
                              return (
                                <tr
                                  key={session.sessionId}
                                  className={`group hover:bg-zinc-50/90 dark:hover:bg-zinc-900/60 transition-colors ${
                                    session.isNewArrival ? 'animate-row-arrival' : ''
                                  }`}
                                >
                                  <td className="py-3 pl-4 pr-2 max-w-[180px]">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedSessionId(session.sessionId)}
                                      className="flex items-center gap-2.5 text-left w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] rounded-xl"
                                    >
                                      <Avatar
                                        name={masked.name}
                                        photoUrl={masked.photoUrl}
                                        showPhoto={role === 'admin'}
                                        size="md"
                                      />
                                      <div className="min-w-0">
                                        <div className="font-semibold text-zinc-950 dark:text-white group-hover:text-[#0071e3] dark:group-hover:text-blue-400 truncate flex items-center gap-1">
                                          <span className="truncate">{masked.name}</span>
                                          {session.flaggedForReview && (
                                            <Flag
                                              className="w-3.5 h-3.5 text-amber-600 shrink-0"
                                              aria-label="Perlu tinjauan petugas"
                                            />
                                          )}
                                        </div>
                                        <div className="text-[11px] font-mono-tabular text-zinc-500 dark:text-zinc-400 truncate">
                                          {session.member.institutionalId ?? masked.id} · {session.facility}
                                        </div>
                                      </div>
                                    </button>
                                  </td>
                                  <td className="py-3 px-2 whitespace-nowrap">
                                    {session.lockerNumber ? (
                                      <Badge tone="info">{formatLockerCode(session.lockerNumber)}</Badge>
                                    ) : (
                                      <span className="text-xs text-zinc-400">—</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-2 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                                    <div>{formatWibTime(session.checkedInAt)}</div>
                                    {session.checkOutAt && (
                                      <div className="text-[11px] text-zinc-400">
                                        Keluar {formatWibTime(session.checkOutAt)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3 px-2 font-mono-tabular text-xs font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                                    {session.status === 'completed' || session.status === 'auto_closed'
                                      ? session.durationSeconds !== undefined
                                        ? formatSecondsHMS(session.durationSeconds)
                                        : 'Selesai'
                                      : formatDurationHMS(session.checkedInAt, nowMs)}
                                  </td>
                                  <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      {renderStatusBadge(session.status)}
                                      <ChevronRight
                                        className="w-4 h-4 text-zinc-300 group-hover:text-zinc-600 dark:text-zinc-600 dark:group-hover:text-zinc-300 transition-colors"
                                        aria-hidden="true"
                                      />
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="px-5 pb-5 pt-2 border-t border-zinc-200/70 dark:border-[#333336]">
                        <Pagination
                          page={page}
                          totalPages={totalPages}
                          onPageChange={setPage}
                        />
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            </>
          )}

          {/* ANGGOTA (CRUD DIRECTORY + 6-TAB MEMBER PROFILE + EDIT DRAWER) */}
          {activeNav === 'anggota' && (
            <MemberManagementSection
              members={members}
              packages={packages}
              devices={devices}
              fines={fines}
              role={role}
              selectedMemberId={selectedMemberProfileId}
              onSelectMemberId={setSelectedMemberProfileId}
              onStartRegistration={() => setActiveNav('registrasi')}
              onNavigateToFines={() => setActiveNav('denda')}
              onUpdateMember={onUpdateMember}
              onDeleteMember={async (memberId) => {
                const deleted = await onDeleteMember(memberId);
                if (deleted) setSelectedMemberProfileId(null);
                return deleted;
              }}
              onRenewOrChangePlan={onRenewOrChangePlan}
              onCancelMembership={onCancelMembership}
              onEnrollCard={onEnrollCard}
              onUpdateCardStatus={onUpdateCardStatus}
              onNotify={onNotify}
            />
          )}

          {/* MANAJEMEN LOKER & KUNCI FISIK (#1–#40) */}
          {activeNav === 'loker' && (
            <LockerManagementPage
              lockers={lockers}
              activityFeed={activityFeed}
              role={role}
              nowMs={nowMs}
              onConfirmReturn={onConfirmLockerReturn}
              onCorrectStatus={onCorrectLockerStatus}
              onMarkLost={onMarkLockerLost}
              onOpenMemberProfile={(memberId) => {
                setSelectedMemberProfileId(memberId);
                setActiveNav('anggota');
              }}
            />
          )}

          {/* MANAJEMEN DENDA KUNCI LOKER */}
          {activeNav === 'denda' && (
            <FinesManagementPage
              fines={fines}
              role={role}
              onPayFine={onPayFine}
              onWaiveFine={onWaiveFine}
              onCancelFine={onCancelFine}
              onOpenMemberProfile={(memberId) => {
                setSelectedMemberProfileId(memberId);
                setActiveNav('anggota');
              }}
            />
          )}

          {/* REGISTRASI ANGGOTA (7-STEP WIZARD) */}
          {activeNav === 'registrasi' && (
            <MemberRegistrationWizard
              members={members}
              packages={packages}
              devices={devices}
              onCompleteCreateMember={onCreateMember}
              onOpenMemberProfile={(memberId) => {
                setSelectedMemberProfileId(memberId);
                setActiveNav('anggota');
              }}
              onCancelToMembers={() => {
                setSelectedMemberProfileId(null);
                setActiveNav('anggota');
              }}
              onNotify={onNotify}
            />
          )}

          {/* MEMBERSHIP MANAGEMENT + EXPIRING 14 DAYS + ADMIN PLANS */}
          {activeNav === 'membership' && (
            <MembershipManagementPage
              members={members}
              packages={packages}
              role={role}
              onOpenMemberProfile={(memberId) => {
                setSelectedMemberProfileId(memberId);
                setActiveNav('anggota');
              }}
              onSavePlan={onSavePlan}
              onTogglePlanActive={onTogglePlanActive}
              onNotify={onNotify}
            />
          )}

          {/* KARTU RFID MANAGEMENT */}
          {activeNav === 'kartu-rfid' && (
            <RfidCardsManagementPage
              members={members}
              role={role}
              onOpenMemberProfile={(memberId) => {
                setSelectedMemberProfileId(memberId);
                setActiveNav('anggota');
              }}
              onUpdateCardStatus={onUpdateCardStatus}
            />
          )}

          {activeNav === 'absensi' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-bold">Log Absensi Lengkap</h1>
                <Button variant="secondary" size="sm" onClick={handleExportCsv}>
                  <Download className="w-4 h-4" />
                  <span>Ekspor CSV (Tanpa Foto)</span>
                </Button>
              </div>
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-[#333336] bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                        <th className="py-3 pl-5 pr-4">Nama</th>
                        <th className="py-3 px-3">ID / NIM</th>
                        <th className="py-3 px-3">Fasilitas</th>
                        <th className="py-3 px-3">Kunci Loker</th>
                        <th className="py-3 px-3">Tap IN</th>
                        <th className="py-3 px-3">Tap OUT</th>
                        <th className="py-3 px-3">Durasi</th>
                        <th className="py-3 pl-3 pr-5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                      {enrichedSessions.map((s) => (
                        <tr key={s.sessionId} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                          <td className="py-3.5 pl-5 pr-4 font-semibold">{s.member.name}</td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs">
                            {s.member.institutionalId ?? s.member.id}
                          </td>
                          <td className="py-3.5 px-3">{s.facility}</td>
                          <td className="py-3.5 px-3">
                            {s.lockerNumber ? (
                              <Badge tone="info">{formatLockerCode(s.lockerNumber)}</Badge>
                            ) : (
                              <span className="text-xs text-zinc-400">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs">
                            {formatWibTime(s.checkedInAt)}
                          </td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs text-zinc-500">
                            {s.checkOutAt ? formatWibTime(s.checkOutAt) : '—'}
                          </td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs font-semibold">
                            {s.status === 'completed' || s.status === 'auto_closed'
                              ? s.durationSeconds !== undefined
                                ? formatSecondsHMS(s.durationSeconds)
                                : 'Selesai'
                              : formatDurationHMS(s.checkedInAt, nowMs)}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right">{renderStatusBadge(s.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {activeNav === 'laporan' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold">Laporan Kunjungan &amp; Privasi</h1>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                    Laporan ekspor secara otomatis mengecualikan foto dokumentasi anggota.
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={handleExportCsv}>
                  <Download className="w-4 h-4" />
                  <span>Unduh Laporan CSV</span>
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatCard
                  label="Rata-rata Durasi Latihan"
                  value="68 mnt"
                  subtext="Berdasarkan sesi selesai 7 hari terakhir"
                  tone="info"
                />
                <StatCard
                  label="Jam Puncak Kunjungan"
                  value="16:00 – 19:00"
                  subtext="WIB · Mayoritas kategori Mahasiswa UB"
                  tone="neutral"
                />
                <StatCard
                  label="Kepatuhan Privasi Ekspor"
                  value="100%"
                  subtext="0 foto disertakan pada file cetak & CSV"
                  tone="success"
                />
              </div>
            </div>
          )}

          {activeNav === 'perangkat' && (
            <DeviceStatusView
              devices={devices}
              role={role}
              lastUpdatedMs={lastUpdatedMs}
              onToggleDeviceDisabled={onToggleDeviceDisabled}
            />
          )}

          {/* ADMIN-ONLY: PENGGUNA */}
          {activeNav === 'pengguna' && role === 'admin' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold">Manajemen Pengguna Sistem</h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                  Hanya dapat diakses oleh Admin. Mengatur hak akses Staf Front-Desk dan Admin.
                </p>
              </div>
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-[#333336] bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                        <th className="py-3 pl-5 pr-4">Nama Staf</th>
                        <th className="py-3 px-3">Email UB</th>
                        <th className="py-3 px-3">Peran</th>
                        <th className="py-3 px-3">Aktivitas Terakhir</th>
                        <th className="py-3 pl-3 pr-5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                      {staffUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                          <td className="py-3.5 pl-5 pr-4 font-semibold">{u.name}</td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs">{u.email}</td>
                          <td className="py-3.5 px-3">
                            <Badge tone={u.role === 'admin' ? 'info' : 'neutral'}>
                              {u.role === 'admin' ? 'Admin' : 'Staf Front-Desk'}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-3 text-xs text-zinc-500">{u.lastActive}</td>
                          <td className="py-3.5 pl-3 pr-5 text-right">
                            <Badge tone={u.status === 'Aktif' ? 'active' : 'neutral'}>
                              {u.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ADMIN-ONLY: AUDIT LOG */}
          {activeNav === 'audit-log' && role === 'admin' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold">Audit Log Keamanan &amp; Tindakan</h1>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                    Catatan kronologis konfirmasi pengembalian kunci, koreksi status, kartu RFID, dan perubahan operasional.
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <input
                    type="search"
                    aria-label="Cari audit log"
                    placeholder="Cari aktor, aksi, kunci, atau member..."
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-[#6e6e73] text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0071e3]"
                  />
                </div>
              </div>
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-[#333336] bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                        <th className="py-3 pl-5 pr-4">Waktu</th>
                        <th className="py-3 px-3">Aktor</th>
                        <th className="py-3 px-3">Aksi</th>
                        <th className="py-3 px-3">Target</th>
                        <th className="py-3 pl-3 pr-5">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                      {auditLogs
                        .filter((log) => {
                          const q = auditQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            log.actor.toLowerCase().includes(q) ||
                            log.action.toLowerCase().includes(q) ||
                            log.target.toLowerCase().includes(q) ||
                            log.detail.toLowerCase().includes(q)
                          );
                        })
                        .map((log) => (
                          <tr key={log.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 transition-colors">
                            <td className="py-3.5 pl-5 pr-4 font-mono-tabular text-xs whitespace-nowrap">
                              {log.timestamp}
                            </td>
                            <td className="py-3.5 px-3 font-medium">{log.actor}</td>
                            <td className="py-3.5 px-3">
                              <Badge tone="info">{log.action}</Badge>
                            </td>
                            <td className="py-3.5 px-3 text-xs font-mono-tabular">{log.target}</td>
                            <td className="py-3.5 pl-3 pr-5 text-xs text-zinc-600 dark:text-zinc-400">
                              {log.detail}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {activeNav === 'pengaturan' && (
            <div className="space-y-6 max-w-2xl">
              <h1 className="font-display text-2xl font-bold">Pengaturan Operasional</h1>
              <Card className="p-6 space-y-5">
                <Input
                  label="Batas Durasi Sesi Ideal (Menit)"
                  defaultValue="120"
                  type="number"
                />
                <Input
                  label="Lokasi Kampus"
                  defaultValue="UB Sport Center · Jl. Veteran No. 10–16, Malang"
                />

                {role === 'admin' && (
                  <Select
                    label="Retensi Foto Dokumentasi Check-in (Admin)"
                    value={photoRetentionDays}
                    onChange={(e) => setPhotoRetentionDays(e.target.value)}
                    options={[
                      { value: '7', label: '7 Hari (Hapus otomatis setelah 7 hari)' },
                      { value: '30', label: '30 Hari (Standar Universitas)' },
                      { value: '90', label: '90 Hari (Arsip Semester)' },
                    ]}
                  />
                )}

                <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-[#333336]">
                  <div>
                    <div className="text-sm font-semibold">Mode Tampilan Dashboard</div>
                    <div className="text-xs text-zinc-500">
                      Beralih antara tema terang institusional dan tema gelap ruang kontrol.
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={onToggleDarkMode}>
                    {darkMode ? 'Gunakan Mode Terang' : 'Gunakan Mode Gelap'}
                  </Button>
                </div>
                <div className="pt-2">
                  <Button
                    variant="primary"
                    onClick={() =>
                      onNotify(
                        `Pengaturan operasional disimpan (Retensi foto: ${photoRetentionDays} hari).`,
                        'success'
                      )
                    }
                  >
                    Simpan Pengaturan
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* E. SESSION DETAIL DRAWER */}
      <Drawer
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSessionId(null)}
        title={selectedSession?.member.name ?? 'Detail Sesi'}
        subtitle={
          selectedSession
            ? `${selectedSession.member.id} · ${selectedSession.facility}`
            : undefined
        }
      >
        {selectedSession && (() => {
          const memberRecord = members.find((m) => m.id === selectedSession.member.id);
          const memberPhoto = selectedSession.member.photoUrl ?? memberRecord?.photoUrl;
          const openKey = memberRecord?.openKey;
          const isClosed =
            selectedSession.status === 'completed' || selectedSession.status === 'auto_closed';

          return (
            <div className="space-y-6">
              {/* Profile photo + key indicator (no camera failure warning) */}
              <div className="pb-6 border-b border-zinc-200 dark:border-[#333336] space-y-3">
                <div className="flex items-center gap-4">
                  <Avatar
                    name={selectedSession.member.name}
                    photoUrl={memberPhoto}
                    showPhoto={role === 'admin'}
                    size="xl"
                  />
                  <div className="space-y-1.5 min-w-0">
                    <div className="font-display text-lg font-bold truncate">
                      {selectedSession.member.name}
                    </div>
                    <div className="text-xs font-mono-tabular text-zinc-500">
                      ID: {selectedSession.member.id}
                    </div>
                    {role !== 'admin' ? (
                      <div className="text-xs text-zinc-600 dark:text-zinc-400">
                        Foto anggota disamarkan pada mode Staf Front-Desk.
                      </div>
                    ) : !memberPhoto ? (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        Foto belum ada · Ditampilkan dengan inisial anggota.
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-600 dark:text-zinc-400">
                        Check-in pukul {formatWibTime(selectedSession.checkedInAt)}
                      </div>
                    )}
                    {(openKey || selectedSession.lockerNumber) && (
                      <div className="pt-0.5 flex flex-wrap gap-1.5">
                        {openKey ? (
                          <Badge tone="warning">Memegang Kunci Loker {openKey}</Badge>
                        ) : selectedSession.lockerNumber ? (
                          <Badge tone="info">Kunci Sesi: {formatLockerCode(selectedSession.lockerNumber)}</Badge>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Membership & Live Session Info */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-[#333336]">
                  <div className="text-xs text-zinc-500">Status Membership</div>
                  <div className="mt-1">
                    <Badge
                      tone={selectedSession.membership.status === 'active' ? 'active' : 'danger'}
                    >
                      {selectedSession.membership.status === 'active' ? 'Aktif' : 'Berakhir'}
                    </Badge>
                  </div>
                  <div className="text-xs font-mono-tabular text-zinc-500 mt-1.5">
                    Berlaku s/d {formatIndoDate(selectedSession.membership.endsAt)}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-[#333336]">
                  <div className="text-xs text-zinc-500">Durasi Kunjungan</div>
                  <div className="font-mono-tabular text-xl font-bold mt-1">
                    {isClosed
                      ? selectedSession.durationSeconds !== undefined
                        ? formatSecondsHMS(selectedSession.durationSeconds)
                        : 'Selesai'
                      : formatDurationHMS(selectedSession.checkedInAt, nowMs)}
                  </div>
                  <div className="text-xs font-mono-tabular text-zinc-500 mt-1">
                    Masuk {formatWibTime(selectedSession.checkedInAt)}
                    {selectedSession.checkOutAt
                      ? ` · Keluar ${formatWibTime(selectedSession.checkOutAt)}`
                      : ''}
                  </div>
                </div>
              </div>

              {(selectedSession.closedReason || selectedSession.flagNote) && (
                <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  {selectedSession.flagNote && (
                    <div className="font-semibold flex items-center gap-1.5">
                      <Flag className="w-3.5 h-3.5 shrink-0" />
                      <span>{selectedSession.flagNote}</span>
                    </div>
                  )}
                  {selectedSession.closedReason && (
                    <div>
                      <strong>Keterangan penutupan:</strong> {selectedSession.closedReason}
                    </div>
                  )}
                </div>
              )}

              {/* Last 10 Visits */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold">10 Kunjungan Terakhir</h3>
                <ul className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-[#333336] rounded-xl overflow-hidden text-xs">
                  {selectedSession.recentVisits.slice(0, 10).map((visit) => (
                    <li
                      key={visit.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-[#000000]"
                    >
                      <div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {visit.facility}
                        </div>
                        <div className="text-zinc-500">{visit.deviceName}</div>
                      </div>
                      <div className="text-right font-mono-tabular text-zinc-600 dark:text-zinc-400">
                        <div>{formatWibTime(visit.checkedInAt)}</div>
                        <div>{visit.durationMinutes} mnt</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Actions */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 dark:border-[#333336]">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSelectedMemberProfileId(selectedSession.member.id);
                    setSelectedSessionId(null);
                    setActiveNav('anggota');
                  }}
                >
                  Lihat profil
                </Button>

                {role === 'admin' && isSessionOpen(selectedSession.status) && (
                  <Button variant="danger" onClick={() => setConfirmCloseModalOpen(true)}>
                    Tutup sesi manual
                  </Button>
                )}
              </div>
            </div>
          );
        })()}
      </Drawer>

      {/* CONFIRMATION DIALOG FOR MANUAL SESSION CLOSE (WITH REQUIRED REASON) */}
      <ConfirmDialog
        open={confirmCloseModalOpen}
        onClose={() => setConfirmCloseModalOpen(false)}
        onConfirm={(reason) => {
          if (selectedSession) {
            onCloseSession(selectedSession.sessionId, reason);
          }
          setConfirmCloseModalOpen(false);
          setSelectedSessionId(null);
        }}
        title="Konfirmasi Tutup Sesi Manual"
        description={`Apakah Anda yakin ingin menutup sesi kunjungan ${selectedSession?.member.name ?? ''} di ${selectedSession?.facility ?? ''} secara manual?`}
        confirmLabel="Ya, Tutup Sesi"
        tone="danger"
        requireReason
        reasonLabel="Alasan penutupan sesi"
        reasonPlaceholder="Contoh: Anggota lupa tap keluar setelah sesi selesai"
      />
    </div>
  );
}
