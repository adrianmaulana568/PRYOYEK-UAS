import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  IdCard,
  MessageCircle,
  Plus,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type {
  CardStatus,
  MemberCategory,
  MemberRecord,
  MembershipPackage,
  UserRole,
} from '../../types/sportCenter';
import {
  computeMemberDisplayState,
  type ComputedMemberDisplayState,
  formatIndoDate,
  formatRupiah,
} from '../../utils/operations';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  MaskedValueField,
  Modal,
  Select,
} from '../ui/DesignSystemPrimitives';

interface MembershipManagementPageProps {
  members: MemberRecord[];
  packages: MembershipPackage[];
  role: UserRole;
  onOpenMemberProfile: (memberId: string) => void;
  onSavePlan: (plan: MembershipPackage, isNew: boolean) => void;
  onTogglePlanActive: (planId: string) => void;
  onNotify: (message: string, tone?: 'success' | 'danger' | 'info') => void;
}

const ALL_CATEGORIES: MemberCategory[] = ['Mahasiswa', 'Dosen / Tendik', 'Umum'];

export function MembershipManagementPage({
  members,
  packages,
  role,
  onOpenMemberProfile,
  onSavePlan,
  onTogglePlanActive,
  onNotify,
}: MembershipManagementPageProps) {
  const [subTab, setSubTab] = useState<'memberships' | 'plans'>('memberships');
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<'all' | ComputedMemberDisplayState>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');

  // Plan Modal state (Admin only)
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    audience: '',
    eligibleCategories: ['Mahasiswa'] as MemberCategory[],
    durationMonths: '1',
    priceAmount: '150000',
    benefitsText: '',
    recommended: false,
  });
  const [planError, setPlanError] = useState('');

  const expiringSoonMembers = useMemo(
    () =>
      members.filter(
        (m) => computeMemberDisplayState(m) === 'Akan berakhir dalam 14 hari'
      ),
    [members]
  );

  const filteredMemberships = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      const displayState = computeMemberDisplayState(m);
      if (stateFilter !== 'all' && displayState !== stateFilter) return false;
      if (planFilter !== 'all' && m.membership.planId !== planFilter) return false;
      if (q) {
        const hitName = m.name.toLowerCase().includes(q);
        const hitId = m.id.toLowerCase().includes(q);
        const hitPlan = m.membership.planName.toLowerCase().includes(q);
        if (!hitName && !hitId && !hitPlan) return false;
      }
      return true;
    });
  }, [members, query, stateFilter, planFilter]);

  const handleContactMember = async (member: MemberRecord) => {
    try {
      await navigator.clipboard.writeText(member.phone);
    } catch {
      // Clipboard may be blocked in headless environments; still show notification
    }
    onNotify(
      `Nomor ${member.phone} (${member.name}) disalin — siap dihubungi via WhatsApp untuk perpanjangan paket.`,
      'info'
    );
  };

  const openNewPlanModal = () => {
    setEditingPlanId(null);
    setPlanForm({
      name: '',
      audience: 'Mahasiswa aktif S1/S2/S3 Universitas Brawijaya',
      eligibleCategories: ['Mahasiswa'],
      durationMonths: '3',
      priceAmount: '400000',
      benefitsText:
        'Akses penuh Gym & Fitness Center\nAkses Kolam Renang & Lintasan\nKartu RFID terintegrasi',
      recommended: false,
    });
    setPlanError('');
    setPlanModalOpen(true);
  };

  const openEditPlanModal = (pkg: MembershipPackage) => {
    setEditingPlanId(pkg.id);
    setPlanForm({
      name: pkg.name,
      audience: pkg.audience,
      eligibleCategories: [...pkg.eligibleCategories],
      durationMonths: String(pkg.durationMonths),
      priceAmount: String(pkg.priceAmount),
      benefitsText: pkg.benefits.join('\n'),
      recommended: Boolean(pkg.recommended),
    });
    setPlanError('');
    setPlanModalOpen(true);
  };

  const handleToggleCategory = (cat: MemberCategory) => {
    setPlanForm((prev) => {
      const exists = prev.eligibleCategories.includes(cat);
      const next = exists
        ? prev.eligibleCategories.filter((c) => c !== cat)
        : [...prev.eligibleCategories, cat];
      return { ...prev, eligibleCategories: next };
    });
  };

  const handleSavePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const durationNum = Number(planForm.durationMonths);
    const priceNum = Number(planForm.priceAmount);
    if (!planForm.name.trim()) {
      setPlanError('Nama paket wajib diisi.');
      return;
    }
    if (!Number.isFinite(durationNum) || durationNum < 1) {
      setPlanError('Durasi minimal 1 bulan.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setPlanError('Harga paket tidak valid.');
      return;
    }
    if (planForm.eligibleCategories.length === 0) {
      setPlanError('Pilih minimal satu kategori anggota yang berhak.');
      return;
    }

    const existing = editingPlanId ? packages.find((p) => p.id === editingPlanId) : null;
    const slug =
      existing?.id ??
      `${planForm.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;

    const benefits = planForm.benefitsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: MembershipPackage = {
      id: slug,
      name: planForm.name.trim(),
      audience: planForm.audience.trim() || planForm.eligibleCategories.join(', '),
      eligibleCategories: planForm.eligibleCategories,
      duration: `${durationNum} Bulan`,
      durationMonths: durationNum,
      priceAmount: priceNum,
      priceDisplay: formatRupiah(priceNum),
      recommended: planForm.recommended,
      active: existing ? existing.active : true,
      benefits:
        benefits.length > 0
          ? benefits
          : ['Akses fasilitas olahraga terpadu UB Sport Center'],
      ctaLabel: `Daftar ${planForm.name.trim()}`,
    };

    onSavePlan(payload, !existing);
    setPlanModalOpen(false);
  };

  const renderStateBadge = (state: ComputedMemberDisplayState) => {
    if (state === 'Aktif') return <Badge tone="active">Aktif</Badge>;
    if (state === 'Akan berakhir dalam 14 hari')
      return <Badge tone="warning">Akan berakhir (&le;14 hari)</Badge>;
    if (state === 'Kedaluwarsa') return <Badge tone="danger">Kedaluwarsa</Badge>;
    if (state === 'Belum aktif') return <Badge tone="info">Belum aktif</Badge>;
    if (state === 'Dibatalkan') return <Badge tone="neutral">Dibatalkan</Badge>;
    return <Badge tone="neutral">Nonaktif</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Manajemen Membership &amp; Paket
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Pantau status keanggotaan, tindak lanjuti paket yang akan berakhir dalam 14 hari, dan
            kelola katalog paket.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Submenu manajemen membership"
            className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'memberships'}
              onClick={() => setSubTab('memberships')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                subTab === 'memberships'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950'
              }`}
            >
              Keanggotaan ({members.length})
            </button>
            {role === 'admin' && (
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'plans'}
                onClick={() => setSubTab('plans')}
                className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  subTab === 'plans'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950'
                }`}
              >
                Kelola Paket ({packages.length})
              </button>
            )}
          </div>
        </div>
      </div>

      {subTab === 'memberships' && (
        <>
          {/* Highlighted Expiring Within 14 Days Banner */}
          {expiringSoonMembers.length > 0 && (
            <Card className="p-4 border-amber-300 dark:border-amber-800 bg-amber-50/75 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-amber-950 dark:text-amber-200">
                    {expiringSoonMembers.length} Membership Akan Berakhir dalam 14 Hari
                  </div>
                  <p className="text-xs text-amber-900/85 dark:text-amber-200/80 mt-0.5">
                    Segera hubungi anggota terkait untuk konfirmasi perpanjangan paket sebelum
                    akses RFID di kiosk otomatis terhenti.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant={stateFilter === 'Akan berakhir dalam 14 hari' ? 'primary' : 'secondary'}
                  onClick={() =>
                    setStateFilter((prev) =>
                      prev === 'Akan berakhir dalam 14 hari'
                        ? 'all'
                        : 'Akan berakhir dalam 14 hari'
                    )
                  }
                >
                  {stateFilter === 'Akan berakhir dalam 14 hari'
                    ? 'Tampilkan Semua'
                    : 'Sorot Akan Berakhir'}
                </Button>
              </div>
            </Card>
          )}

          {/* Filters */}
          <Card className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama, ID anggota, atau paket..."
                  aria-label="Cari keanggotaan"
                  className="h-10 w-full pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-[#6e6e73] bg-white dark:bg-zinc-900 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                />
              </div>

              <Select
                aria-label="Filter status membership"
                value={stateFilter}
                onChange={(e) =>
                  setStateFilter(e.target.value as 'all' | ComputedMemberDisplayState)
                }
                options={[
                  { value: 'all', label: 'Semua Status' },
                  { value: 'Aktif', label: 'Aktif' },
                  {
                    value: 'Akan berakhir dalam 14 hari',
                    label: 'Akan berakhir dalam 14 hari',
                  },
                  { value: 'Kedaluwarsa', label: 'Kedaluwarsa' },
                  { value: 'Belum aktif', label: 'Belum aktif' },
                  { value: 'Dibatalkan', label: 'Dibatalkan' },
                  { value: 'Nonaktif', label: 'Nonaktif' },
                ]}
              />

              <Select
                aria-label="Filter paket membership"
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'Semua Paket' },
                  ...packages.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            </div>
          </Card>

          {/* Memberships Table */}
          <Card className="p-5 overflow-x-auto">
            {filteredMemberships.length === 0 ? (
              <EmptyState
                title="Tidak ada keanggotaan yang cocok."
                description="Sesuaikan filter status atau paket untuk melihat daftar keanggotaan."
                actionLabel="Reset Filter"
                onAction={() => {
                  setQuery('');
                  setStateFilter('all');
                  setPlanFilter('all');
                }}
              />
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                    <th className="py-3 pr-4">Anggota</th>
                    <th className="py-3 px-3">Kategori</th>
                    <th className="py-3 px-3">Paket Aktif / Terakhir</th>
                    <th className="py-3 px-3">Periode Berlaku</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredMemberships.map((m) => {
                    const displayState = computeMemberDisplayState(m);
                    const isExpiring = displayState === 'Akan berakhir dalam 14 hari';
                    return (
                      <tr
                        key={m.id}
                        className={
                          isExpiring
                            ? 'bg-amber-50/50 dark:bg-amber-950/15'
                            : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                        }
                      >
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-zinc-950 dark:text-white">
                            {m.name}
                          </div>
                          <div className="text-xs font-mono-tabular text-zinc-500">
                            {m.id} · {m.phone}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs">{m.category}</td>
                        <td className="py-3.5 px-3 font-medium">{m.membership.planName}</td>
                        <td className="py-3.5 px-3 font-mono-tabular text-xs">
                          <div>
                            {formatIndoDate(m.membership.startsAt)} –{' '}
                            {formatIndoDate(m.membership.endsAt)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">{renderStateBadge(displayState)}</td>
                        <td className="py-3.5 pl-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {(isExpiring || displayState === 'Kedaluwarsa') && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleContactMember(m)}
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Hubungi anggota</span>
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onOpenMemberProfile(m.id)}
                            >
                              Profil
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}

      {/* ADMIN-ONLY: PLANS MANAGEMENT */}
      {subTab === 'plans' && role === 'admin' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-600 dark:text-zinc-400">
              Menonaktifkan paket hanya menyembunyikannya dari pendaftaran baru dan tidak mengubah
              membership anggota yang sudah berjalan.
            </div>
            <Button variant="primary" size="sm" onClick={openNewPlanModal}>
              <Plus className="w-4 h-4" />
              <span>Tambah Paket Baru</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {packages.map((pkg) => (
              <Card
                key={pkg.id}
                className={`p-5 flex flex-col justify-between gap-4 ${
                  !pkg.active ? 'opacity-65 bg-zinc-50 dark:bg-zinc-900/40' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display font-bold text-lg">{pkg.name}</h2>
                      <div className="text-xs text-zinc-500 mt-0.5">
                        Kategori: {pkg.eligibleCategories.join(', ')}
                      </div>
                    </div>
                    <Badge tone={pkg.active ? 'active' : 'neutral'}>
                      {pkg.active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>

                  <div className="flex items-baseline justify-between border-y border-zinc-200 dark:border-[#333336] py-3">
                    <span className="font-display text-2xl font-bold tabular-nums">
                      {pkg.priceDisplay}
                    </span>
                    <span className="text-xs font-mono-tabular text-zinc-500">
                      {pkg.duration}
                    </span>
                  </div>

                  <ul className="text-xs space-y-1.5 text-zinc-700 dark:text-zinc-300">
                    {pkg.benefits.map((b) => (
                      <li key={b} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-200 dark:border-[#333336]">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openEditPlanModal(pkg)}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    size="sm"
                    variant={pkg.active ? 'danger' : 'primary'}
                    onClick={() => onTogglePlanActive(pkg.id)}
                  >
                    {pkg.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* CREATE / EDIT PLAN MODAL */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlanId ? 'Edit Paket Membership' : 'Buat Paket Membership Baru'}
      >
        <form onSubmit={handleSavePlanSubmit} className="space-y-4">
          {planError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
              {planError}
            </div>
          )}

          <Input
            label="Nama Paket"
            placeholder="Contoh: Mahasiswa Semester (3 Bulan)"
            value={planForm.name}
            onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))}
            required
          />

          <Input
            label="Deskripsi Sasaran"
            placeholder="Contoh: Khusus mahasiswa aktif UB"
            value={planForm.audience}
            onChange={(e) => setPlanForm((p) => ({ ...p, audience: e.target.value }))}
          />

          <div className="space-y-1.5">
            <div className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Kategori Anggota yang Berhak
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_CATEGORIES.map((cat) => {
                const checked = planForm.eligibleCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#0071e3] text-white border-[#0071e3]'
                        : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-[#6e6e73] text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Durasi (Bulan)"
              type="number"
              min={1}
              value={planForm.durationMonths}
              onChange={(e) =>
                setPlanForm((p) => ({ ...p, durationMonths: e.target.value }))
              }
              required
            />
            <Input
              label="Harga (IDR)"
              type="number"
              min={0}
              step={5000}
              value={planForm.priceAmount}
              onChange={(e) =>
                setPlanForm((p) => ({ ...p, priceAmount: e.target.value }))
              }
              required
            />
          </div>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Daftar Manfaat (1 baris per manfaat)
            </span>
            <textarea
              rows={3}
              value={planForm.benefitsText}
              onChange={(e) =>
                setPlanForm((p) => ({ ...p, benefitsText: e.target.value }))
              }
              className="w-full rounded-lg border border-zinc-300 dark:border-[#6e6e73] bg-white dark:bg-zinc-900 p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
            />
          </label>

          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={planForm.recommended}
              onChange={(e) =>
                setPlanForm((p) => ({ ...p, recommended: e.target.checked }))
              }
              className="w-4 h-4 accent-[#0071e3]"
            />
            <span>Tandai sebagai paket unggulan (Direkomendasikan)</span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPlanModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Simpan Paket
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

interface RfidCardsManagementPageProps {
  members: MemberRecord[];
  role: UserRole;
  onOpenMemberProfile: (memberId: string) => void;
  onUpdateCardStatus: (
    memberId: string,
    uid: string,
    nextStatus: CardStatus,
    reason?: string
  ) => void;
}

export function RfidCardsManagementPage({
  members,
  role,
  onOpenMemberProfile,
  onUpdateCardStatus,
}: RfidCardsManagementPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CardStatus>('all');
  const [blockTarget, setBlockTarget] = useState<{
    memberId: string;
    memberName: string;
    uid: string;
    nextStatus: 'Diblokir' | 'Aktif';
  } | null>(null);

  const flattenedCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: {
      member: MemberRecord;
      uid: string;
      status: CardStatus;
      issuedDate: string;
      revokedDate?: string;
      reason?: string;
    }[] = [];

    for (const m of members) {
      for (const c of m.cards) {
        if (statusFilter !== 'all' && c.status !== statusFilter) continue;
        if (q) {
          const hitName = m.name.toLowerCase().includes(q);
          const hitId = m.id.toLowerCase().includes(q);
          const hitUid = c.uid.toLowerCase().includes(q);
          if (!hitName && !hitId && !hitUid) continue;
        }
        list.push({
          member: m,
          uid: c.uid,
          status: c.status,
          issuedDate: c.issuedDate,
          revokedDate: c.revokedDate,
          reason: c.reason,
        });
      }
    }
    return list;
  }, [members, query, statusFilter]);

  const renderCardBadge = (status: CardStatus) => {
    if (status === 'Aktif') return <Badge tone="active">Aktif</Badge>;
    if (status === 'Diblokir') return <Badge tone="danger">Diblokir</Badge>;
    if (status === 'Hilang') return <Badge tone="warning">Hilang</Badge>;
    return <Badge tone="neutral">Diganti</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Manajemen Seluruh Kartu RFID</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            UID kartu disamarkan secara default (mis. ••••7890) untuk keamanan. Admin dapat
            membuka UID penuh atau memblokir kartu.
          </p>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari UID kartu, nama, atau ID anggota..."
              aria-label="Cari kartu RFID"
              className="h-10 w-full pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-[#6e6e73] bg-white dark:bg-zinc-900 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
            />
          </div>

          <Select
            aria-label="Filter status kartu RFID"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CardStatus)}
            options={[
              { value: 'all', label: 'Semua Status Kartu' },
              { value: 'Aktif', label: 'Aktif' },
              { value: 'Diblokir', label: 'Diblokir' },
              { value: 'Hilang', label: 'Hilang' },
              { value: 'Diganti', label: 'Diganti' },
            ]}
          />
        </div>
      </Card>

      <Card className="p-5 overflow-x-auto">
        {flattenedCards.length === 0 ? (
          <EmptyState
            title="Tidak ada kartu RFID yang sesuai."
            description="Ubah filter status kartu atau kata kunci pencarian."
            actionLabel="Reset Filter"
            onAction={() => {
              setQuery('');
              setStatusFilter('all');
            }}
          />
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                <th className="py-3 pr-4">UID Kartu</th>
                <th className="py-3 px-3">Pemegang Kartu</th>
                <th className="py-3 px-3">Diterbitkan</th>
                <th className="py-3 px-3">Dicabut / Keterangan</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {flattenedCards.map((row) => (
                <tr
                  key={`${row.member.id}-${row.uid}-${row.issuedDate}`}
                  className={row.status !== 'Aktif' ? 'opacity-70' : ''}
                >
                  <td className="py-3.5 pr-4">
                    <MaskedValueField
                      value={row.uid}
                      canReveal={role === 'admin'}
                      label="UID"
                    />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-semibold">{row.member.name}</div>
                    <div className="text-xs font-mono-tabular text-zinc-500">
                      {row.member.id} · {row.member.category}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 font-mono-tabular text-xs">
                    {formatIndoDate(row.issuedDate)}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-zinc-500">
                    <div>{row.revokedDate ? formatIndoDate(row.revokedDate) : '—'}</div>
                    {row.reason && <div className="text-[11px] mt-0.5">{row.reason}</div>}
                  </td>
                  <td className="py-3.5 px-3">{renderCardBadge(row.status)}</td>
                  <td className="py-3.5 pl-3 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      {row.status === 'Aktif' && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            setBlockTarget({
                              memberId: row.member.id,
                              memberName: row.member.name,
                              uid: row.uid,
                              nextStatus: 'Diblokir',
                            })
                          }
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Blokir</span>
                        </Button>
                      )}
                      {row.status === 'Diblokir' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            setBlockTarget({
                              memberId: row.member.id,
                              memberName: row.member.name,
                              uid: row.uid,
                              nextStatus: 'Aktif',
                            })
                          }
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Buka blokir</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenMemberProfile(row.member.id)}
                      >
                        <IdCard className="w-3.5 h-3.5" />
                        <span>Profil</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        onConfirm={(reason) => {
          if (blockTarget) {
            onUpdateCardStatus(blockTarget.memberId, blockTarget.uid, blockTarget.nextStatus, reason);
          }
          setBlockTarget(null);
        }}
        title={blockTarget?.nextStatus === 'Aktif' ? 'Konfirmasi Buka Blokir Kartu RFID' : 'Konfirmasi Blokir Kartu RFID'}
        description={
          blockTarget?.nextStatus === 'Aktif'
            ? `Kartu milik ${blockTarget?.memberName ?? ''} akan diaktifkan kembali dan dapat digunakan untuk tap masuk.`
            : `Kartu milik ${blockTarget?.memberName ?? ''} akan langsung diblokir dan ditolak oleh semua kiosk check-in.`
        }
        confirmLabel={blockTarget?.nextStatus === 'Aktif' ? 'Ya, Buka Blokir' : 'Ya, Blokir Kartu'}
        tone={blockTarget?.nextStatus === 'Aktif' ? 'primary' : 'danger'}
        requireReason={blockTarget?.nextStatus !== 'Aktif'}
        reasonLabel="Alasan pemblokiran kartu"
        reasonPlaceholder="Contoh: Penyalahgunaan kartu atau laporan kehilangan"
      />
    </div>
  );
}
