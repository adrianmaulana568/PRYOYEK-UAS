import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CreditCard,
  Edit3,
  History,
  IdCard,
  ImagePlus,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import type {
  CardStatus,
  FineRecord,
  MemberCategory,
  MemberRecord,
  MembershipPackage,
  PaymentStatus,
  RfidDevice,
  UserRole,
} from '../../types/sportCenter';
import {
  addMonthsToIsoDate,
  computeMemberDisplayState,
  type ComputedMemberDisplayState,
  filterAndSortMembers,
  formatIndoDate,
  formatRupiah,
  formatSecondsHMS,
  formatWibTime,
  getInstitutionalIdLabel,
  isValidIndonesianPhone,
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
  MaskedValueField,
  Modal,
  Pagination,
  PhoneInput,
  PhotoUploadCropper,
  Select,
} from '../ui/DesignSystemPrimitives';
import { CardEnrollmentModal } from './CardEnrollmentModal';

type ProfileTab = 'profil' | 'membership' | 'kartu' | 'kunjungan' | 'loker' | 'aktivitas';

interface MemberManagementSectionProps {
  members: MemberRecord[];
  packages: MembershipPackage[];
  devices: RfidDevice[];
  fines?: FineRecord[];
  role: UserRole;
  selectedMemberId: string | null;
  onSelectMemberId: (id: string | null) => void;
  onStartRegistration: () => void;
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
  onNavigateToFines?: () => void;
  onNotify: (message: string, tone?: 'success' | 'danger' | 'info') => void;
}

export function MemberManagementSection({
  members,
  packages,
  devices,
  fines = [],
  role,
  selectedMemberId,
  onSelectMemberId,
  onStartRegistration,
  onUpdateMember,
  onDeleteMember,
  onRenewOrChangePlan,
  onCancelMembership,
  onEnrollCard,
  onUpdateCardStatus,
  onNavigateToFines,
  onNotify,
}: MemberManagementSectionProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MemberCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ComputedMemberDisplayState>('all');
  const [cardFilter, setCardFilter] = useState<'all' | 'Terdaftar' | 'Belum ada kartu'>('all');
  const [fineFilter, setFineFilter] = useState<'all' | 'unpaid' | 'none'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'expiryDate' | 'registeredAt'>('name');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [profileTab, setProfileTab] = useState<ProfileTab>('profil');
  const [enrollmentTarget, setEnrollmentTarget] = useState<{
    member: MemberRecord;
    replaceCardUid?: string | null;
  } | null>(null);
  const [cardConfirmAction, setCardConfirmAction] = useState<{
    memberId: string;
    memberName: string;
    uid: string;
    nextStatus: 'Diblokir' | 'Hilang' | 'Aktif';
  } | null>(null);

  // Edit Drawer state
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editDraft, setEditDraft] = useState({
    name: '',
    facultyOrUnit: '',
    phone: '',
    email: '',
    birthDate: '',
    gender: '' as 'Laki-laki' | 'Perempuan' | '',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    institutionalId: '',
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [editSnapshotUpdatedAt, setEditSnapshotUpdatedAt] = useState<number>(0);
  const [simulatedConflictBanner, setSimulatedConflictBanner] = useState<string | null>(null);
  const [unsavedWarningOpen, setUnsavedWarningOpen] = useState(false);

  // Membership Plan Modal (Renew / Change)
  const [planModalMode, setPlanModalMode] = useState<'renew' | 'change' | null>(null);
  const [chosenPlanId, setChosenPlanId] = useState(packages[0]?.id ?? 'mahasiswa-1b');
  const [planPaymentStatus, setPlanPaymentStatus] = useState<PaymentStatus>('Lunas');
  const [planPaymentMethod, setPlanPaymentMethod] = useState('QRIS UB');
  const [cancelMembershipOpen, setCancelMembershipOpen] = useState(false);

  // Deactivate / Permanent Delete / Photo Upload dialogs
  const [deactivateTarget, setDeactivateTarget] = useState<MemberRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemberRecord | null>(null);
  const [photoUploadOpen, setPhotoUploadOpen] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState('');

  const selectedMember = useMemo(
    () => (selectedMemberId ? members.find((m) => m.id === selectedMemberId) ?? null : null),
    [members, selectedMemberId]
  );

  const filteredMembers = useMemo(
    () =>
      filterAndSortMembers(members, {
        query,
        category: categoryFilter,
        membershipState: statusFilter,
        cardStatus: cardFilter,
        fineStatus: fineFilter,
        sortBy,
        refDateIso: '2026-11-28',
      }),
    [members, query, categoryFilter, statusFilter, cardFilter, fineFilter, sortBy]
  );

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
  const pagedMembers = filteredMembers.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const openEditDrawer = (m: MemberRecord) => {
    setEditDraft({
      name: m.name,
      facultyOrUnit: m.facultyOrUnit,
      phone: m.phone,
      email: m.email ?? '',
      birthDate: m.birthDate,
      gender: m.gender ?? '',
      address: m.address ?? '',
      emergencyContactName: m.emergencyContactName ?? '',
      emergencyContactPhone: m.emergencyContactPhone ?? '',
      institutionalId: m.institutionalId,
    });
    setEditErrors({});
    setSimulatedConflictBanner(null);
    setEditSnapshotUpdatedAt(m.updatedAt ?? 1);
    setEditDrawerOpen(true);
  };

  const isEditDirty = Boolean(
    selectedMember &&
      (editDraft.name !== selectedMember.name ||
        editDraft.facultyOrUnit !== selectedMember.facultyOrUnit ||
        editDraft.phone !== selectedMember.phone ||
        editDraft.email !== (selectedMember.email ?? '') ||
        editDraft.birthDate !== selectedMember.birthDate ||
        editDraft.gender !== (selectedMember.gender ?? '') ||
        editDraft.address !== (selectedMember.address ?? '') ||
        editDraft.emergencyContactName !== (selectedMember.emergencyContactName ?? '') ||
        editDraft.emergencyContactPhone !== (selectedMember.emergencyContactPhone ?? '') ||
        editDraft.institutionalId !== selectedMember.institutionalId)
  );

  const attemptCloseEditDrawer = () => {
    if (isEditDirty) {
      setUnsavedWarningOpen(true);
    } else {
      setEditDrawerOpen(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;

    if (simulatedConflictBanner || (selectedMember.updatedAt ?? 1) > editSnapshotUpdatedAt) {
      setSimulatedConflictBanner(
        `Data ini telah diubah oleh ${selectedMember.updatedBy ?? 'Dewi Anggraini'}. Muat ulang sebelum menyimpan?`
      );
      return;
    }

    const errs: Record<string, string> = {};
    if (editDraft.name.trim().length < 3) {
      errs.name = 'Nama lengkap minimal 3 karakter.';
    }
    if (!isValidIndonesianPhone(editDraft.phone)) {
      errs.phone = 'Nomor HP harus diawali 08 atau +62 (10–15 digit).';
    }
    if (editDraft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editDraft.email.trim())) {
      errs.email = 'Format email tidak valid.';
    }
    if (!editDraft.birthDate) {
      errs.birthDate = 'Tanggal lahir wajib diisi.';
    }
    setEditErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const saved = await onUpdateMember(
      selectedMember.id,
      {
        name: editDraft.name.trim(),
        facultyOrUnit: editDraft.facultyOrUnit.trim(),
        phone: editDraft.phone.trim(),
        email: editDraft.email.trim() || undefined,
        birthDate: editDraft.birthDate,
        gender: editDraft.gender,
        address: editDraft.address.trim() || undefined,
        emergencyContactName: editDraft.emergencyContactName.trim() || undefined,
        emergencyContactPhone: editDraft.emergencyContactPhone.trim() || undefined,
        institutionalId: selectedMember.institutionalIdApproved
          ? selectedMember.institutionalId
          : editDraft.institutionalId.trim(),
      },
      'Edit Profil Anggota',
      `Memperbarui data profil ${editDraft.name.trim()}.`
    );
    if (saved) setEditDrawerOpen(false);
  };

  const renderMembershipBadge = (state: ComputedMemberDisplayState) => {
    if (state === 'Aktif') return <Badge tone="active">Aktif</Badge>;
    if (state === 'Akan berakhir dalam 14 hari')
      return <Badge tone="warning">Akan berakhir (&le;14 hr)</Badge>;
    if (state === 'Belum aktif') return <Badge tone="info">Belum aktif</Badge>;
    if (state === 'Nonaktif') return <Badge tone="neutral">Nonaktif</Badge>;
    if (state === 'Dibatalkan') return <Badge tone="neutral">Dibatalkan</Badge>;
    return <Badge tone="danger">Kedaluwarsa</Badge>;
  };

  const renderCardStatusBadge = (status: CardStatus) => {
    if (status === 'Aktif') return <Badge tone="active">Aktif</Badge>;
    if (status === 'Diblokir') return <Badge tone="danger">Diblokir</Badge>;
    if (status === 'Hilang') return <Badge tone="warning">Hilang</Badge>;
    return <Badge tone="neutral">Diganti</Badge>;
  };

  // ==================== DETAIL PROFILE VIEW ====================
  if (selectedMember) {
    const memberState = computeMemberDisplayState(selectedMember, '2026-11-28');
    const activeCard = selectedMember.cards.find((c) => c.status === 'Aktif');
    const hasMissingPhoto = !selectedMember.photoUrl;
    const canDelete =
      role === 'admin' &&
      selectedMember.gymPresence !== 'inside' &&
      !selectedMember.openKey;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onSelectMemberId(null);
              setProfileTab('profil');
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Anggota</span>
          </Button>
          <span className="text-xs font-mono-tabular text-zinc-500">
            Terdaftar sejak {formatIndoDate(selectedMember.registeredAt)}
          </span>
        </div>

        {/* Deactivated Grey Banner */}
        {selectedMember.accountStatus === 'inactive' && (
          <div
            role="status"
            className="rounded-xl border border-zinc-300 dark:border-[#6e6e73] bg-zinc-100 dark:bg-zinc-900 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 text-sm text-zinc-800 dark:text-zinc-200">
              <UserX className="w-5 h-5 text-zinc-600 dark:text-zinc-400 shrink-0" />
              <span>
                <strong>Anggota Nonaktif:</strong> Anggota tidak dapat melakukan check-in di kiosk
                sampai diaktifkan kembali. Riwayat tetap tersimpan.
              </span>
            </div>
            {role === 'admin' && (
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  onUpdateMember(
                    selectedMember.id,
                    { accountStatus: 'active' },
                    'Aktifkan Anggota',
                    `Akun ${selectedMember.name} diaktifkan kembali.`
                  )
                }
              >
                <UserCheck className="w-4 h-4" />
                <span>Aktifkan kembali</span>
              </Button>
            )}
          </div>
        )}

        {/* Unpaid Fine Banner */}
        {(selectedMember.fineStatus === 'unpaid' ||
          fines.some((f) => f.memberId === selectedMember.id && f.status === 'unpaid')) && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-900 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>
                <strong>Denda: Rp 50.000</strong> · Anggota memiliki denda kunci loker hilang yang
                belum dibayar dan diblokir mengambil kunci baru.
              </span>
            </div>
            {onNavigateToFines && (
              <Button size="sm" variant="danger" onClick={onNavigateToFines}>
                Kelola Denda
              </Button>
            )}
          </div>
        )}

        {/* Optional Missing Photo Chip Banner */}
        {hasMissingPhoto && (
          <div className="rounded-xl border border-zinc-200 dark:border-[#333336] bg-zinc-50 dark:bg-zinc-900 px-4 py-3 text-xs text-zinc-700 dark:text-zinc-300 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImagePlus className="w-4 h-4 shrink-0 text-zinc-500" />
              <span>
                <strong>Foto belum ada.</strong> Foto bersifat opsional; anggota tampil dengan
                inisial di dashboard dan kiosk.
              </span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setPhotoUploadError('');
                setPhotoUploadOpen(true);
              }}
            >
              Unggah foto
            </Button>
          </div>
        )}

        {/* Profile Header Card */}
        <Card className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <Avatar
              name={selectedMember.name}
              photoUrl={selectedMember.photoUrl}
              showPhoto={role === 'admin'}
              size="xl"
            />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-white">
                  {selectedMember.name}
                </h1>
                {renderMembershipBadge(memberState)}
                <Badge tone={activeCard ? 'active' : 'warning'}>
                  {activeCard ? 'Kartu Terdaftar' : 'Belum ada kartu'}
                </Badge>
                {selectedMember.fineStatus === 'unpaid' && (
                  <Badge tone="danger">Denda: Rp 50.000</Badge>
                )}
                {selectedMember.gymPresence === 'inside' && (
                  <Badge tone="info">Di dalam gym</Badge>
                )}
                {selectedMember.openKey && (
                  <Badge tone="warning">Kunci: {selectedMember.openKey}</Badge>
                )}
              </div>
              <div className="text-sm font-mono-tabular text-zinc-600 dark:text-zinc-400">
                {selectedMember.id} · {selectedMember.category} ·{' '}
                {getInstitutionalIdLabel(selectedMember.category)}: {selectedMember.institutionalId}
              </div>
              <div className="text-xs text-zinc-500">
                {selectedMember.facultyOrUnit} · {selectedMember.phone}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={() => openEditDrawer(selectedMember)}>
              <Edit3 className="w-4 h-4" />
              <span>Edit profil</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setChosenPlanId(selectedMember.membership.planId);
                setPlanModalMode('renew');
              }}
            >
              <IdCard className="w-4 h-4" />
              <span>Perpanjang membership</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                setEnrollmentTarget({
                  member: selectedMember,
                  replaceCardUid: activeCard?.uid ?? null,
                })
              }
            >
              <CreditCard className="w-4 h-4" />
              <span>Daftarkan kartu</span>
            </Button>
            {role === 'admin' && selectedMember.accountStatus === 'active' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeactivateTarget(selectedMember)}
              >
                <UserX className="w-4 h-4" />
                <span>Nonaktifkan</span>
              </Button>
            )}
            {canDelete && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteTarget(selectedMember)}
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Permanen</span>
              </Button>
            )}
          </div>
          {role === 'admin' && !canDelete && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Anggota yang masih berada di dalam gym atau memegang kunci loker belum dapat dihapus.
            </p>
          )}
        </Card>

        {/* 6 Tabs Navigation */}
        <div
          role="tablist"
          aria-label="Tab profil anggota"
          className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-zinc-200 dark:border-[#333336]"
        >
          {(
            [
              { id: 'profil', label: 'Profil' },
              { id: 'membership', label: `Membership (${selectedMember.membershipHistory.length})` },
              { id: 'kartu', label: `Kartu RFID (${selectedMember.cards.length})` },
              { id: 'kunjungan', label: `Kunjungan Gym (${selectedMember.visitHistory.length})` },
              { id: 'loker', label: `Loker (${selectedMember.lockerHistory?.length ?? 0})` },
              { id: 'aktivitas', label: `Aktivitas (${selectedMember.auditTrail.length})` },
            ] as const
          ).map((t) => {
            const active = profileTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setProfileTab(t.id)}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#0071e3] text-[#0071e3] dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: PROFIL */}
        {profileTab === 'profil' && (
          <Card className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Informasi Data Diri</h2>
              <Button size="sm" variant="secondary" onClick={() => openEditDrawer(selectedMember)}>
                <Edit3 className="w-3.5 h-3.5" />
                <span>Ubah Data</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336]">
                <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                  <Lock className="w-3 h-3" />
                  <span>ID Anggota (Terkunci)</span>
                </div>
                <div className="font-mono-tabular font-bold mt-1">{selectedMember.id}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336]">
                <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                  {selectedMember.institutionalIdApproved && <Lock className="w-3 h-3" />}
                  <span>
                    {getInstitutionalIdLabel(selectedMember.category)}
                    {selectedMember.institutionalIdApproved ? ' (Terverifikasi)' : ''}
                  </span>
                </div>
                <div className="font-mono-tabular font-bold mt-1">
                  {selectedMember.institutionalId}
                </div>
              </div>

              <div>
                <div className="text-xs text-zinc-500">Kategori &amp; Unit</div>
                <div className="font-semibold mt-1">{selectedMember.category}</div>
                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  {selectedMember.facultyOrUnit}
                </div>
              </div>

              <div>
                <div className="text-xs text-zinc-500">Nomor WhatsApp / HP</div>
                <div className="font-mono-tabular font-semibold mt-1">{selectedMember.phone}</div>
              </div>

              <div>
                <div className="text-xs text-zinc-500">Email</div>
                <div className="font-semibold mt-1">{selectedMember.email || '—'}</div>
              </div>

              <div>
                <div className="text-xs text-zinc-500">Tanggal Lahir &amp; Gender</div>
                <div className="font-semibold mt-1">
                  {formatIndoDate(selectedMember.birthDate)}
                  {selectedMember.gender ? ` · ${selectedMember.gender}` : ''}
                </div>
              </div>

              <div className="md:col-span-2">
                <div className="text-xs text-zinc-500">Alamat Domisili</div>
                <div className="font-medium mt-1">{selectedMember.address || '—'}</div>
              </div>

              <div>
                <div className="text-xs text-zinc-500">Kontak Darurat</div>
                <div className="font-medium mt-1">
                  {selectedMember.emergencyContactName
                    ? `${selectedMember.emergencyContactName} (${selectedMember.emergencyContactPhone ?? '-'})`
                    : '—'}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* TAB 2: MEMBERSHIP */}
        {profileTab === 'membership' && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Riwayat &amp; Status Membership</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Perubahan paket selalu membuat catatan baru tanpa mengubah riwayat sebelumnya.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setChosenPlanId(selectedMember.membership.planId);
                    setPlanModalMode('renew');
                  }}
                >
                  Perpanjang
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setChosenPlanId(packages[0]?.id ?? 'mahasiswa-1b');
                    setPlanModalMode('change');
                  }}
                >
                  Ganti paket
                </Button>
                {selectedMember.membership.status !== 'cancelled' && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setCancelMembershipOpen(true)}
                  >
                    Batalkan
                  </Button>
                )}
              </div>
            </div>

            {selectedMember.membershipHistory.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat transaksi membership"
                description="Gunakan tombol Perpanjang atau Ganti paket untuk menerbitkan periode aktif."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                      <th className="py-3 pr-3">Paket</th>
                      <th className="py-3 px-3">Periode Aktif</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Pembayaran</th>
                      <th className="py-3 pl-3 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {selectedMember.membershipHistory.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3.5 pr-3 font-semibold">{item.planName}</td>
                        <td className="py-3.5 px-3 font-mono-tabular text-xs">
                          {formatIndoDate(item.startsAt)} – {formatIndoDate(item.endsAt)}
                        </td>
                        <td className="py-3.5 px-3">
                          <Badge
                            tone={
                              item.state === 'active'
                                ? 'active'
                                : item.state === 'pending'
                                ? 'info'
                                : 'neutral'
                            }
                          >
                            {item.state === 'active'
                              ? 'Aktif'
                              : item.state === 'pending'
                              ? 'Belum aktif'
                              : item.state === 'cancelled'
                              ? 'Dibatalkan'
                              : 'Kedaluwarsa'}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-3 text-xs">
                          {item.paymentStatus} · {item.paymentMethod}
                        </td>
                        <td className="py-3.5 pl-3 text-right font-mono-tabular font-semibold">
                          {formatRupiah(item.amountPaid)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        {/* TAB 3: KARTU RFID */}
        {profileTab === 'kartu' && (
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Riwayat Kartu RFID Anggota</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Kartu yang diblokir atau diganti tetap tersimpan dan ditolak otomatis di kiosk.
                </p>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  setEnrollmentTarget({
                    member: selectedMember,
                    replaceCardUid: null,
                  })
                }
              >
                <Plus className="w-4 h-4" />
                <span>Daftarkan kartu baru</span>
              </Button>
            </div>

            {selectedMember.cards.length === 0 ? (
              <EmptyState
                title="Belum ada kartu RFID terdaftar"
                description="Anggota belum bisa tap masuk di kiosk sebelum kartu ditautkan."
                actionLabel="Daftarkan kartu baru"
                onAction={() => setEnrollmentTarget({ member: selectedMember, replaceCardUid: null })}
              />
            ) : (
              <div className="space-y-3">
                {selectedMember.cards.map((card) => {
                  const isRevoked = card.status !== 'Aktif';
                  return (
                    <div
                      key={`${card.uid}-${card.issuedDate}`}
                      className={`p-4 rounded-xl border border-zinc-200 dark:border-[#333336] flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isRevoked
                          ? 'opacity-60 bg-zinc-50 dark:bg-zinc-900/50'
                          : 'bg-white dark:bg-[#000000]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-sm">
                            UID: <MaskedValueField value={card.uid} canReveal={role === 'admin'} />
                          </span>
                          {renderCardStatusBadge(card.status)}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 font-mono-tabular">
                          <span>Diterbitkan: {formatIndoDate(card.issuedDate)}</span>
                          {card.revokedDate && (
                            <span>Dicabut: {formatIndoDate(card.revokedDate)}</span>
                          )}
                          {card.reason && <span>Catatan: {card.reason}</span>}
                        </div>
                      </div>

                      {card.status === 'Aktif' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setEnrollmentTarget({
                                member: selectedMember,
                                replaceCardUid: card.uid,
                              })
                            }
                          >
                            Ganti kartu
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setCardConfirmAction({
                                memberId: selectedMember.id,
                                memberName: selectedMember.name,
                                uid: card.uid,
                                nextStatus: 'Hilang',
                              })
                            }
                          >
                            Tandai hilang
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              setCardConfirmAction({
                                memberId: selectedMember.id,
                                memberName: selectedMember.name,
                                uid: card.uid,
                                nextStatus: 'Diblokir',
                              })
                            }
                          >
                            Blokir
                          </Button>
                        </div>
                      )}
                      {card.status === 'Diblokir' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              setCardConfirmAction({
                                memberId: selectedMember.id,
                                memberName: selectedMember.name,
                                uid: card.uid,
                                nextStatus: 'Aktif',
                              })
                            }
                          >
                            Buka blokir
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        {/* TAB 4: KUNJUNGAN GYM (Tanpa Foto) */}
        {profileTab === 'kunjungan' && (
          <Card className="p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Riwayat Kunjungan Gym</h2>
            {selectedMember.visitHistory.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat kunjungan"
                description="Catatan tap masuk dan tap keluar akan muncul setelah anggota pertama kali tap di kiosk."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                      <th className="py-3 pr-3">Tanggal</th>
                      <th className="py-3 px-3">Waktu Masuk</th>
                      <th className="py-3 px-3">Waktu Keluar</th>
                      <th className="py-3 px-3">Durasi</th>
                      <th className="py-3 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {selectedMember.visitHistory.map((v) => {
                      const visitStatus = v.status ?? (v.checkOutAt ? 'completed' : 'active');
                      return (
                        <tr key={v.id}>
                          <td className="py-3.5 pr-3 font-mono-tabular text-xs whitespace-nowrap">
                            {formatIndoDate(v.checkedInAt.slice(0, 10))}
                          </td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs whitespace-nowrap">
                            {formatWibTime(v.checkedInAt)}
                          </td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs whitespace-nowrap">
                            {v.checkOutAt ? formatWibTime(v.checkOutAt) : '—'}
                          </td>
                          <td className="py-3.5 px-3 font-mono-tabular text-xs whitespace-nowrap">
                            {formatSecondsHMS(v.durationMinutes * 60)}
                          </td>
                          <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                            {visitStatus === 'active' ? (
                              <Badge tone="active">Aktif</Badge>
                            ) : visitStatus === 'overtime' ? (
                              <Badge tone="overtime">Melebihi batas</Badge>
                            ) : visitStatus === 'auto_closed' ? (
                              <Badge tone="warning">Auto-selesai</Badge>
                            ) : (
                              <Badge tone="completed">Selesai</Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        {/* TAB 5: LOKER */}
        {profileTab === 'loker' && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Riwayat Kunci Loker &amp; Denda</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Alokasi kunci loker (#1–#40) otomatis saat Tap IN di pintu gym dan konfirmasi pengembalian oleh admin.
                </p>
              </div>
              {selectedMember.openKey ? (
                <Badge tone="warning">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Kunci Aktif: {selectedMember.openKey}</span>
                </Badge>
              ) : (
                <Badge tone="neutral">Tidak memegang kunci</Badge>
              )}
            </div>

            {(!selectedMember.lockerHistory || selectedMember.lockerHistory.length === 0) ? (
              <EmptyState
                title="Belum ada riwayat peminjaman kunci loker"
                description="Riwayat kunci loker tercatat otomatis saat anggota melakukan Tap IN dan Tap OUT di perangkat RFID pintu masuk gym."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                      <th className="py-3 pr-3">Nomor Kunci</th>
                      <th className="py-3 px-3">Tap IN / Ambil</th>
                      <th className="py-3 px-3">Tap OUT</th>
                      <th className="py-3 px-3">Konfirmasi Kembali</th>
                      <th className="py-3 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {selectedMember.lockerHistory.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3.5 pr-3 font-mono-tabular font-bold">
                          {item.lockerCode}
                        </td>
                        <td className="py-3.5 px-3 font-mono-tabular text-xs whitespace-nowrap">
                          {formatIndoDate(item.takenAt.slice(0, 10))} · {formatWibTime(item.takenAt)}
                        </td>
                        <td className="py-3.5 px-3 font-mono-tabular text-xs whitespace-nowrap text-zinc-500">
                          {item.tapOutAt
                            ? `${formatIndoDate(item.tapOutAt.slice(0, 10))} · ${formatWibTime(item.tapOutAt)}`
                            : 'Belum Tap OUT'}
                        </td>
                        <td className="py-3.5 px-3 text-xs whitespace-nowrap">
                          {item.confirmedAt ? (
                            <div>
                              <div className="font-mono-tabular">
                                {formatIndoDate(item.confirmedAt.slice(0, 10))} · {formatWibTime(item.confirmedAt)}
                              </div>
                              {item.confirmedBy && (
                                <div className="text-[11px] text-zinc-500">{item.confirmedBy}</div>
                              )}
                            </div>
                          ) : item.returnedAt ? (
                            <span className="font-mono-tabular">
                              {formatIndoDate(item.returnedAt.slice(0, 10))} · {formatWibTime(item.returnedAt)}
                            </span>
                          ) : (
                            <span className="text-zinc-500">Menunggu konfirmasi admin</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          {item.status === 'returned' ? (
                            <Badge tone="completed">Dikembalikan</Badge>
                          ) : item.status === 'lost' ? (
                            <Badge tone="danger">Hilang</Badge>
                          ) : item.status === 'return_pending' ? (
                            <Badge tone="warning">Menunggu Pengembalian</Badge>
                          ) : item.status === 'corrected' ? (
                            <Badge tone="neutral">Dikoreksi Admin</Badge>
                          ) : (
                            <Badge tone="info">Sedang Digunakan</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        {/* TAB 5: AKTIVITAS */}
        {profileTab === 'aktivitas' && (
          <Card className="p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Audit Trail Perubahan Anggota</h2>
            {selectedMember.auditTrail.length === 0 ? (
              <EmptyState
                title="Belum ada catatan perubahan"
                description="Setiap perubahan profil, perpanjangan paket, dan kartu RFID tercatat di sini."
              />
            ) : (
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                {selectedMember.auditTrail.map((entry) => (
                  <li key={entry.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold flex items-center gap-2">
                        <History className="w-3.5 h-3.5 text-[#0071e3]" />
                        <span>{entry.action}</span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        {entry.detail}
                      </p>
                    </div>
                    <div className="text-xs text-zinc-500 sm:text-right font-mono-tabular shrink-0">
                      <div>{entry.actor}</div>
                      <div>{entry.timestamp}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {/* EDIT MEMBER DRAWER */}
        <Drawer
          open={editDrawerOpen}
          onClose={attemptCloseEditDrawer}
          title="Edit Profil Anggota"
          subtitle={`${selectedMember.id} · ${selectedMember.category}`}
        >
          <form onSubmit={handleSaveEdit} className="space-y-4">
            {simulatedConflictBanner && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 space-y-2 text-xs text-amber-900 dark:text-amber-200"
              >
                <div className="font-bold">{simulatedConflictBanner}</div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => openEditDrawer(selectedMember)}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Muat Ulang Data Terbaru</span>
                </Button>
              </div>
            )}

            <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336] text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                ID Anggota ({selectedMember.id}) dan{' '}
                {getInstitutionalIdLabel(selectedMember.category)} terverifikasi terkunci setelah
                persetujuan.
              </span>
            </div>

            <Input
              label="Nama Lengkap"
              value={editDraft.name}
              onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
              error={editErrors.name}
            />
            <Input
              label={getInstitutionalIdLabel(selectedMember.category)}
              value={editDraft.institutionalId}
              disabled={Boolean(selectedMember.institutionalIdApproved)}
              onChange={(e) => setEditDraft({ ...editDraft, institutionalId: e.target.value })}
            />
            <Input
              label="Fakultas / Unit / Keterangan"
              value={editDraft.facultyOrUnit}
              onChange={(e) => setEditDraft({ ...editDraft, facultyOrUnit: e.target.value })}
            />
            <PhoneInput
              label="Nomor HP / WhatsApp"
              value={editDraft.phone}
              onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })}
              error={editErrors.phone}
            />
            <Input
              label="Email"
              type="email"
              value={editDraft.email}
              onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })}
              error={editErrors.email}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Tanggal Lahir"
                type="date"
                value={editDraft.birthDate}
                onChange={(e) => setEditDraft({ ...editDraft, birthDate: e.target.value })}
                error={editErrors.birthDate}
              />
              <Select
                label="Jenis Kelamin"
                value={editDraft.gender}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    gender: e.target.value as 'Laki-laki' | 'Perempuan' | '',
                  })
                }
                options={[
                  { value: '', label: 'Pilih...' },
                  { value: 'Laki-laki', label: 'Laki-laki' },
                  { value: 'Perempuan', label: 'Perempuan' },
                ]}
              />
            </div>
            <Input
              label="Alamat"
              value={editDraft.address}
              onChange={(e) => setEditDraft({ ...editDraft, address: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Nama Kontak Darurat"
                value={editDraft.emergencyContactName}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, emergencyContactName: e.target.value })
                }
              />
              <Input
                label="Telp Kontak Darurat"
                value={editDraft.emergencyContactPhone}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, emergencyContactPhone: e.target.value })
                }
              />
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-[#333336] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setSimulatedConflictBanner(
                    'Data ini telah diubah oleh Dewi Anggraini. Muat ulang?'
                  )
                }
                className="text-xs text-zinc-500 hover:underline cursor-pointer"
              >
                Uji Konflik Edit
              </button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" onClick={attemptCloseEditDrawer}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" disabled={!isEditDirty}>
                  Simpan Perubahan
                </Button>
              </div>
            </div>
          </form>
        </Drawer>

        {/* Unsaved Changes Warning */}
        <ConfirmDialog
          open={unsavedWarningOpen}
          onClose={() => setUnsavedWarningOpen(false)}
          onConfirm={() => {
            setUnsavedWarningOpen(false);
            setEditDrawerOpen(false);
          }}
          title="Perubahan Belum Disimpan"
          description="Anda memiliki perubahan pada profil yang belum disimpan. Keluar sekarang akan membatalkan perubahan tersebut."
          confirmLabel="Buang Perubahan"
          cancelLabel="Lanjut Edit"
          tone="danger"
        />

        {/* Renew / Change Plan Modal */}
        <Modal
          open={Boolean(planModalMode)}
          onClose={() => setPlanModalMode(null)}
          title={
            planModalMode === 'renew' ? 'Perpanjang Membership' : 'Ganti Paket Membership'
          }
        >
          <div className="space-y-4">
            <Select
              label="Pilih Paket"
              value={chosenPlanId}
              onChange={(e) => setChosenPlanId(e.target.value)}
              options={packages
                .filter((p) => p.active)
                .map((p) => ({
                  value: p.id,
                  label: `${p.name} (${p.duration}) — ${p.priceDisplay}`,
                }))}
            />
            {(() => {
              const chosenPkg = packages.find((p) => p.id === chosenPlanId) ?? packages[0];
              const startBase =
                planModalMode === 'renew' && selectedMember.membership.endsAt > '2026-11-28'
                  ? selectedMember.membership.endsAt
                  : '2026-11-28';
              const nextEnd = addMonthsToIsoDate(startBase, chosenPkg.durationMonths);
              return (
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336] text-xs space-y-1">
                  <div>
                    Mulai: <strong className="font-mono-tabular">{formatIndoDate(startBase)}</strong>
                  </div>
                  <div>
                    Berakhir Otomatis:{' '}
                    <strong className="font-mono-tabular">{formatIndoDate(nextEnd)}</strong>
                  </div>
                </div>
              );
            })()}
            <Select
              label="Status Pembayaran"
              value={planPaymentStatus}
              onChange={(e) => setPlanPaymentStatus(e.target.value as PaymentStatus)}
              options={[
                { value: 'Lunas', label: 'Lunas (Langsung Aktif)' },
                { value: 'Belum dibayar', label: 'Belum dibayar (Status: Belum aktif)' },
                { value: 'Dibayar sebagian', label: 'Dibayar sebagian' },
              ]}
            />
            <Input
              label="Metode Pembayaran"
              value={planPaymentMethod}
              onChange={(e) => setPlanPaymentMethod(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setPlanModalMode(null)}>
                Batal
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const chosenPkg = packages.find((p) => p.id === chosenPlanId) ?? packages[0];
                  if (planModalMode) {
                    onRenewOrChangePlan(
                      selectedMember.id,
                      chosenPkg,
                      planModalMode,
                      planPaymentStatus,
                      planPaymentMethod
                    );
                  }
                  setPlanModalMode(null);
                }}
              >
                Simpan Membership Baru
              </Button>
            </div>
          </div>
        </Modal>

        {/* Cancel Membership Confirm */}
        <ConfirmDialog
          open={cancelMembershipOpen}
          onClose={() => setCancelMembershipOpen(false)}
          onConfirm={(reason) => {
            onCancelMembership(selectedMember.id, reason);
            setCancelMembershipOpen(false);
          }}
          title="Batalkan Membership Aktif"
          description={`Batalkan paket ${selectedMember.membership.planName} milik ${selectedMember.name}?`}
          confirmLabel="Ya, Batalkan"
          requireReason
          reasonLabel="Alasan pembatalan"
        />

        {/* Upload Photo Modal (File Upload + Square Crop Only) */}
        <Modal
          open={photoUploadOpen}
          onClose={() => setPhotoUploadOpen(false)}
          title="Unggah Foto Identitas Anggota"
        >
          <div className="space-y-4">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Unggah file JPG atau PNG (maks. 2 MB) dan sesuaikan potongan persegi 1:1. Tidak ada
              pengenalan wajah.
            </p>
            <PhotoUploadCropper
              value={selectedMember.photoUrl}
              onChange={(croppedUrl) => {
                onUpdateMember(
                  selectedMember.id,
                  { photoUrl: croppedUrl || '' },
                  croppedUrl ? 'Unggah Foto Anggota' : 'Hapus Foto Anggota',
                  croppedUrl
                    ? 'Memperbarui foto profil anggota melalui unggahan file.'
                    : 'Menghapus foto profil anggota.'
                );
                setPhotoUploadOpen(false);
              }}
              onError={(err) => setPhotoUploadError(err)}
            />
            {photoUploadError && (
              <p className="text-xs font-medium text-red-600">{photoUploadError}</p>
            )}
          </div>
        </Modal>

        {/* Card Block / Mark Lost Confirm */}
        <ConfirmDialog
          open={Boolean(cardConfirmAction)}
          onClose={() => setCardConfirmAction(null)}
          onConfirm={(reason) => {
            if (cardConfirmAction) {
              onUpdateCardStatus(
                cardConfirmAction.memberId,
                cardConfirmAction.uid,
                cardConfirmAction.nextStatus,
                reason
              );
            }
            setCardConfirmAction(null);
          }}
          title={
            cardConfirmAction?.nextStatus === 'Aktif'
              ? 'Konfirmasi Buka Blokir Kartu RFID'
              : cardConfirmAction?.nextStatus === 'Diblokir'
                ? 'Konfirmasi Blokir Kartu RFID'
                : 'Konfirmasi Tandai Kartu Hilang'
          }
          description={
            cardConfirmAction?.nextStatus === 'Aktif'
              ? `Kartu dengan UID ${cardConfirmAction.uid} milik ${cardConfirmAction.memberName} akan diaktifkan kembali dan dapat digunakan untuk tap masuk.`
              : `Kartu dengan UID ${cardConfirmAction?.uid ?? ''} milik ${cardConfirmAction?.memberName ?? ''} akan berstatus ${cardConfirmAction?.nextStatus ?? ''} dan langsung ditolak untuk tap masuk oleh kiosk.`
          }
          confirmLabel={
            cardConfirmAction?.nextStatus === 'Aktif'
              ? 'Ya, Buka Blokir'
              : cardConfirmAction?.nextStatus === 'Diblokir'
                ? 'Ya, Blokir Kartu'
                : 'Ya, Tandai Hilang'
          }
          tone={cardConfirmAction?.nextStatus === 'Aktif' ? 'primary' : 'danger'}
          requireReason={cardConfirmAction?.nextStatus !== 'Aktif'}
          reasonLabel="Alasan pencabutan kartu"
        />

        {/* Deactivate / Permanent Delete Confirm */}
        <ConfirmDialog
          open={Boolean(deactivateTarget)}
          onClose={() => setDeactivateTarget(null)}
          onConfirm={(reason) => {
            if (deactivateTarget) {
              onUpdateMember(
                deactivateTarget.id,
                { accountStatus: 'inactive' },
                'Nonaktifkan Anggota',
                `Anggota dinonaktifkan. Alasan: ${reason}`
              );
            }
            setDeactivateTarget(null);
          }}
          title="Nonaktifkan Anggota"
          description={
            deactivateTarget && (deactivateTarget.gymPresence === 'inside' || deactivateTarget.openKey)
              ? `Perhatian: ${deactivateTarget.name} ${
                  deactivateTarget.gymPresence === 'inside' ? 'masih berada di dalam gym' : ''
                }${
                  deactivateTarget.gymPresence === 'inside' && deactivateTarget.openKey ? ' dan ' : ''
                }${
                  deactivateTarget.openKey
                    ? `masih memegang kunci loker ${deactivateTarget.openKey}`
                    : ''
                }. Anggota tetap dapat melakukan tap keluar dan mengembalikan kunci setelah dinonaktifkan.`
              : 'Anggota tidak dapat check-in atau mengambil kunci loker sampai diaktifkan kembali. Riwayat tetap tersimpan.'
          }
          confirmLabel="Ya, Nonaktifkan"
          requireReason
          reasonLabel="Alasan penonaktifan"
        />

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={async () => {
            if (!deleteTarget) return;
            const deleted = await onDeleteMember(deleteTarget.id);
            if (deleted) {
              onSelectMemberId(null);
              setDeleteTarget(null);
            }
          }}
          title="Hapus Anggota Permanen"
          description={`Data ${deleteTarget?.name ?? ''}, semua kartu RFID, dan seluruh riwayat terkait akan dihapus permanen. Anggota yang masih berada di dalam gym atau memegang kunci loker tidak dapat dihapus.`}
          confirmLabel="Hapus Permanen"
          expectedConfirmText={deleteTarget?.name}
        />

        <CardEnrollmentModal
          open={Boolean(enrollmentTarget)}
          member={enrollmentTarget?.member ?? null}
          members={members}
          devices={devices}
          replaceCardUid={enrollmentTarget?.replaceCardUid ?? null}
          onClose={() => setEnrollmentTarget(null)}
          onCompleteEnrollment={(mId, uid, oldUid, reason) =>
            onEnrollCard(mId, uid, oldUid, reason)
          }
          onJumpToMember={(targetId) => onSelectMemberId(targetId)}
        />
      </div>
    );
  }

  // ==================== MEMBER DIRECTORY LIST VIEW ====================
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Manajemen Anggota (CRUD)</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Cari, filter, ubah data, kelola membership, dan tautkan kartu RFID anggota UB Sport
            Center.
          </p>
        </div>
        <Button variant="primary" onClick={onStartRegistration}>
          <Plus className="w-4 h-4" />
          <span>Registrasi</span>
        </Button>
      </div>

      {/* Filters + Search Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              aria-label="Cari anggota berdasarkan nama, ID, NIM/NIP/NIK, atau nomor HP"
              placeholder="Cari nama, ID, NIM/NIP/NIK, atau HP..."
              className="h-10 w-full pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-[#6e6e73] bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter kategori anggota"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'all' | MemberCategory);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'Semua Kategori' },
                { value: 'Mahasiswa', label: 'Mahasiswa' },
                { value: 'Dosen / Tendik', label: 'Dosen / Tendik' },
                { value: 'Umum', label: 'Umum' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter status membership"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | ComputedMemberDisplayState);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'Semua Status' },
                { value: 'Aktif', label: 'Aktif' },
                { value: 'Akan berakhir dalam 14 hari', label: 'Akan berakhir (<=14 hr)' },
                { value: 'Kedaluwarsa', label: 'Kedaluwarsa' },
                { value: 'Belum aktif', label: 'Belum aktif' },
                { value: 'Nonaktif', label: 'Nonaktif' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter denda kunci"
              value={fineFilter}
              onChange={(e) => {
                setFineFilter(e.target.value as 'all' | 'unpaid' | 'none');
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'Semua Denda' },
                { value: 'unpaid', label: 'Denda Belum Lunas' },
                { value: 'none', label: 'Bebas Denda' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Urutkan anggota"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'name' | 'expiryDate' | 'registeredAt')
              }
              options={[
                { value: 'name', label: 'Urut: Nama A–Z' },
                { value: 'expiryDate', label: 'Urut: Tgl Berakhir' },
                { value: 'registeredAt', label: 'Urut: Tgl Daftar' },
              ]}
            />
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span>Kartu RFID:</span>
          {(['all', 'Terdaftar', 'Belum ada kartu'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setCardFilter(opt);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                cardFilter === opt
                  ? 'bg-[#0071e3] text-white font-semibold'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200'
              }`}
            >
              {opt === 'all' ? 'Semua' : opt}
            </button>
          ))}
        </div>
      </Card>

      {/* Member Table */}
      <Card className="p-5 overflow-hidden">
        {pagedMembers.length === 0 ? (
          <EmptyState
            title="Belum ada anggota. Mulai dengan registrasi anggota baru."
            description="Tidak ada data anggota yang cocok dengan pencarian atau filter aktif."
            actionLabel="+ Registrasi Anggota"
            onAction={onStartRegistration}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                    <th className="py-3 pr-3">Anggota</th>
                    <th className="py-3 px-2">Kategori</th>
                    <th className="py-3 px-2">Membership</th>
                    <th className="py-3 px-2">Gym</th>
                    <th className="py-3 px-2">Kunci Loker</th>
                    <th className="py-3 px-2">Denda</th>
                    <th className="py-3 px-2">Kartu</th>
                    <th className="py-3 pl-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {pagedMembers.map((m) => {
                    const state = computeMemberDisplayState(m, '2026-11-28');
                    const hasActiveCard = m.cards.some((c) => c.status === 'Aktif');
                    const hasUnpaidFine = m.fineStatus === 'unpaid';
                    return (
                      <tr
                        key={m.id}
                        className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
                      >
                        <td className="py-3.5 pr-3">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectMemberId(m.id);
                              setProfileTab('profil');
                            }}
                            className="flex items-center gap-3 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] rounded-lg"
                          >
                            <Avatar
                              name={m.name}
                              photoUrl={m.photoUrl}
                              showPhoto={role === 'admin'}
                            />
                            <div>
                              <div className="font-semibold text-zinc-950 dark:text-white group-hover:text-[#0071e3] dark:group-hover:text-blue-400">
                                {m.name}
                              </div>
                              <div className="text-xs font-mono-tabular text-zinc-500">
                                {m.id}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="py-3.5 px-2 text-xs whitespace-nowrap">{m.category}</td>
                        <td className="py-3.5 px-2 whitespace-nowrap">
                          {renderMembershipBadge(state)}
                        </td>
                        <td className="py-3.5 px-2 whitespace-nowrap">
                          {m.gymPresence === 'inside' ? (
                            <Badge tone="info">Di dalam</Badge>
                          ) : (
                            <span className="text-xs text-zinc-500">Di luar</span>
                          )}
                        </td>
                        <td className="py-3.5 px-2 whitespace-nowrap">
                          {m.openKey ? (
                            <Badge tone="warning">Ada kunci ({m.openKey})</Badge>
                          ) : (
                            <span className="text-xs text-zinc-500">Tidak ada</span>
                          )}
                        </td>
                        <td className="py-3.5 px-2 whitespace-nowrap">
                          {hasUnpaidFine ? (
                            <Badge tone="danger">Rp 50.000</Badge>
                          ) : (
                            <span className="text-xs text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-2 whitespace-nowrap">
                          <Badge tone={hasActiveCard ? 'active' : 'warning'}>
                            {hasActiveCard ? 'Terdaftar' : 'Belum ada'}
                          </Badge>
                        </td>
                        <td className="py-3.5 pl-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                onSelectMemberId(m.id);
                                setProfileTab('profil');
                              }}
                            >
                              Profil
                            </Button>
                            {role === 'admin' && m.accountStatus === 'active' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeactivateTarget(m)}
                              >
                                Nonaktifkan
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(1);
              }}
            />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={(reason) => {
          if (deactivateTarget) {
            onUpdateMember(
              deactivateTarget.id,
              { accountStatus: 'inactive' },
              'Nonaktifkan Anggota',
              `Anggota dinonaktifkan. Alasan: ${reason}`
            );
            onNotify(`${deactivateTarget.name} dinonaktifkan.`, 'info');
          }
          setDeactivateTarget(null);
        }}
        title="Nonaktifkan Anggota"
        description={
          deactivateTarget && (deactivateTarget.gymPresence === 'inside' || deactivateTarget.openKey)
            ? `Perhatian: ${deactivateTarget.name} ${
                deactivateTarget.gymPresence === 'inside' ? 'masih berada di dalam gym' : ''
              }${
                deactivateTarget.gymPresence === 'inside' && deactivateTarget.openKey ? ' dan ' : ''
              }${
                deactivateTarget.openKey
                  ? `masih memegang kunci loker ${deactivateTarget.openKey}`
                  : ''
              }. Anggota tetap dapat melakukan tap keluar dan mengembalikan kunci setelah dinonaktifkan.`
            : 'Anggota tidak dapat check-in atau mengambil kunci loker sampai diaktifkan kembali. Riwayat tetap tersimpan.'
        }
        confirmLabel="Ya, Nonaktifkan"
        requireReason
        reasonLabel="Alasan penonaktifan"
      />
    </div>
  );
}
