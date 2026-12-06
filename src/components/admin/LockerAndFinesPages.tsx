import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  History,
  KeyRound,
  RotateCcw,
  Search,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import type {
  ActivityFeedItem,
  FineRecord,
  FineStatus,
  LockerAssignmentStatus,
  LockerHistoryEntry,
  LockerRecord,
  LockerStatus,
  UserRole,
} from '../../types/sportCenter';
import {
  computeLockerInventorySummary,
  filterLockerHistory,
  formatDurationHMS,
  formatIndoDate,
  formatRupiah,
  formatSecondsHMS,
  formatWibTime,
  maskMemberForRole,
  TOTAL_LOCKER_KEYS,
} from '../../utils/operations';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DatePicker,
  Drawer,
  EmptyState,
  Input,
  LockerTile,
  Modal,
  Select,
  StatCard,
} from '../ui/DesignSystemPrimitives';

// ==================== LOCKER MANAGEMENT PAGE ====================

interface LockerManagementPageProps {
  lockers: LockerRecord[];
  activityFeed?: ActivityFeedItem[];
  role: UserRole;
  nowMs: number;
  onConfirmReturn: (keyNumber: number, note?: string) => void;
  onCorrectStatus: (
    keyNumber: number,
    action: 'revert_return' | 'set_maintenance' | 'finish_maintenance' | 'restore_lost_to_available',
    reason: string
  ) => void;
  onMarkLost: (keyNumber: number, note: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
}

export function LockerManagementPage({
  lockers,
  role,
  nowMs,
  onConfirmReturn,
  onCorrectStatus,
  onMarkLost,
  onOpenMemberProfile,
}: LockerManagementPageProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | LockerStatus>('all');
  const [gridQuery, setGridQuery] = useState('');
  const [selectedKeyNumber, setSelectedKeyNumber] = useState<number | null>(null);

  // Return Confirmation Preview Modal
  const [returnPreviewLocker, setReturnPreviewLocker] = useState<LockerRecord | null>(null);
  const [returnNote, setReturnNote] = useState('');
  const [quickSelectKey, setQuickSelectKey] = useState<string>('');

  // History Filters
  const [historyMemberQuery, setHistoryMemberQuery] = useState('');
  const [historyKeyFilter, setHistoryKeyFilter] = useState<'all' | number>('all');
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | LockerAssignmentStatus>('all');

  // Confirm Dialog for Lost / Maintenance / Revert Correction
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'lost'; locker: LockerRecord }
    | { type: 'maintenance'; locker: LockerRecord }
    | { type: 'revert_return'; locker: LockerRecord }
    | { type: 'restore_lost'; locker: LockerRecord }
    | null
  >(null);

  const inventory = useMemo(() => computeLockerInventorySummary(lockers), [lockers]);

  // Holders currently holding a physical key (either still inside gym or tapped out & pending return confirmation)
  const activeHolders = useMemo(
    () =>
      lockers
        .filter(
          (l) =>
            l.status === 'return_pending' ||
            l.status === 'in_use' ||
            l.status === 'assigned'
        )
        .sort((a, b) => {
          if (a.status === 'return_pending' && b.status !== 'return_pending') return -1;
          if (b.status === 'return_pending' && a.status !== 'return_pending') return 1;
          return a.keyNumber - b.keyNumber;
        }),
    [lockers]
  );

  const filteredGridLockers = useMemo(() => {
    const q = gridQuery.trim().toLowerCase();
    return lockers
      .filter((l) => {
        if (statusFilter !== 'all' && l.status !== statusFilter) return false;
        if (q.length > 0) {
          const hitCode = l.code.toLowerCase().includes(q) || String(l.keyNumber) === q;
          const hitName = l.holderName?.toLowerCase().includes(q) ?? false;
          const hitInst = l.holderInstitutionalId?.toLowerCase().includes(q) ?? false;
          if (!hitCode && !hitName && !hitInst) return false;
        }
        return true;
      })
      .sort((a, b) => a.keyNumber - b.keyNumber);
  }, [lockers, statusFilter, gridQuery]);

  const allHistoryEntries = useMemo<LockerHistoryEntry[]>(() => {
    const combined: LockerHistoryEntry[] = [];
    for (const l of lockers) {
      combined.push(...l.history);
    }
    return combined.sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt));
  }, [lockers]);

  const filteredHistoryEntries = useMemo(
    () =>
      filterLockerHistory(allHistoryEntries, {
        memberQuery: historyMemberQuery,
        keyNumber: historyKeyFilter,
        date: historyDateFilter,
        status: historyStatusFilter,
      }),
    [allHistoryEntries, historyMemberQuery, historyKeyFilter, historyDateFilter, historyStatusFilter]
  );

  const selectedLocker = useMemo(
    () =>
      selectedKeyNumber !== null
        ? lockers.find((l) => l.keyNumber === selectedKeyNumber) ?? null
        : null,
    [lockers, selectedKeyNumber]
  );

  const renderLockerStatusBadge = (status: LockerStatus) => {
    if (status === 'available') return <Badge tone="active">Tersedia</Badge>;
    if (status === 'assigned') return <Badge tone="info">Ditugaskan</Badge>;
    if (status === 'in_use') return <Badge tone="info">Sedang Digunakan</Badge>;
    if (status === 'return_pending') return <Badge tone="warning">Menunggu Pengembalian</Badge>;
    if (status === 'lost_key') return <Badge tone="danger">Kunci Hilang</Badge>;
    return <Badge tone="neutral">Perawatan</Badge>;
  };

  const renderHistoryStatusBadge = (status: LockerAssignmentStatus) => {
    if (status === 'returned') return <Badge tone="completed">Dikembalikan</Badge>;
    if (status === 'return_pending') return <Badge tone="warning">Menunggu Pengembalian</Badge>;
    if (status === 'in_use' || status === 'assigned') return <Badge tone="info">Sedang Digunakan</Badge>;
    if (status === 'lost') return <Badge tone="danger">Hilang</Badge>;
    return <Badge tone="neutral">Dikoreksi</Badge>;
  };

  const openReturnPreview = (locker: LockerRecord) => {
    setReturnNote('');
    setReturnPreviewLocker(locker);
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Quick Key Return Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Monitoring &amp; Manajemen Kunci Loker (#1–#{TOTAL_LOCKER_KEYS})
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Alokasi berurutan otomatis dari nomor terkecil saat Tap IN, status tunggu pengembalian pasca Tap OUT, dan konfirmasi admin.
          </p>
        </div>

        {/* Quick Confirm by Key Number */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="w-56">
            <Select
              aria-label="Pilih nomor kunci untuk konfirmasi pengembalian"
              value={quickSelectKey}
              onChange={(e) => setQuickSelectKey(e.target.value)}
              options={[
                { value: '', label: 'Pilih kunci kembali...' },
                ...activeHolders.map((l) => ({
                  value: String(l.keyNumber),
                  label: `${l.code} · ${l.holderName ?? 'Anggota'} (${
                    l.status === 'return_pending' ? 'Sudah Tap OUT' : 'Di Gym'
                  })`,
                })),
              ]}
            />
          </div>
          <Button
            variant="primary"
            size="md"
            disabled={!quickSelectKey}
            onClick={() => {
              const target = lockers.find((l) => l.keyNumber === Number(quickSelectKey));
              if (target) {
                openReturnPreview(target);
              }
            }}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Konfirmasi Pengembalian</span>
          </Button>
        </div>
      </div>

      {/* A. 40-Key Inventory Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Total Kunci Loker"
          value={inventory.total}
          subtext="Nomor inventaris #1 hingga #40"
          tone="neutral"
          icon={<KeyRound className="w-4 h-4" />}
        />
        <StatCard
          label="Kunci Tersedia"
          value={inventory.available}
          subtext="Siap dialokasikan berurutan"
          tone="success"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatCard
          label="Sedang Digunakan"
          value={inventory.inUse + inventory.assigned}
          subtext="Member aktif berada di gym"
          tone="info"
          icon={<Clock className="w-4 h-4" />}
        />
        <StatCard
          label="Menunggu Pengembalian"
          value={inventory.returnPending}
          subtext="Sudah Tap OUT · perlu konfirmasi"
          tone={inventory.returnPending > 0 ? 'warning' : 'neutral'}
          icon={<RotateCcw className="w-4 h-4" />}
        />
        <StatCard
          label="Maintenance / Hilang"
          value={inventory.maintenance + inventory.lostKey}
          subtext={`${inventory.maintenance} perawatan · ${inventory.lostKey} hilang`}
          tone={inventory.lostKey > 0 ? 'danger' : 'neutral'}
          icon={<Wrench className="w-4 h-4" />}
        />
      </div>

      {/* B. Daftar Member yang Sedang Menggunakan / Memegang Kunci */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">
              Daftar Member Pemegang Kunci Loker
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Termasuk member yang masih latihan di gym maupun yang sudah Tap OUT namun kunci fisiknya belum dikonfirmasi kembali.
            </p>
          </div>
          <Badge tone={inventory.returnPending > 0 ? 'warning' : 'info'}>
            {activeHolders.length} kunci sedang dipegang
          </Badge>
        </div>

        {activeHolders.length === 0 ? (
          <EmptyState
            title="Seluruh kunci loker (#1–#40) sudah kembali"
            description="Tidak ada member yang sedang memegang kunci loker fisik saat ini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-[#333336] text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                  <th className="py-2.5 pr-3">Member &amp; ID</th>
                  <th className="py-2.5 px-2">Kunci</th>
                  <th className="py-2.5 px-2">Tap IN / OUT</th>
                  <th className="py-2.5 px-2">Durasi</th>
                  <th className="py-2.5 px-2">Status Kunci</th>
                  <th className="py-2.5 pl-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {activeHolders.map((locker) => {
                  const masked = maskMemberForRole(
                    {
                      id: locker.holderMemberId ?? '—',
                      name: locker.holderName ?? 'Anggota UB',
                      photoUrl: locker.holderPhotoUrl,
                    },
                    role
                  );
                  const isPending = locker.status === 'return_pending';
                  const activeEntry = locker.history[0];
                  return (
                    <tr
                      key={locker.code}
                      className={
                        isPending
                          ? 'bg-amber-50/75 dark:bg-amber-950/25'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
                      }
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar
                            name={masked.name}
                            photoUrl={masked.photoUrl}
                            showPhoto={role === 'admin'}
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                locker.holderMemberId && onOpenMemberProfile(locker.holderMemberId)
                              }
                              className="font-semibold text-zinc-950 dark:text-white hover:text-[#0071e3] dark:hover:text-blue-400 cursor-pointer text-left truncate block max-w-[200px]"
                            >
                              {masked.name}
                            </button>
                            <div className="text-xs font-mono-tabular text-zinc-500 truncate">
                              {locker.holderInstitutionalId ?? masked.id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedKeyNumber(locker.keyNumber)}
                          className="font-mono-tabular font-extrabold text-sm px-2.5 py-1 rounded-lg bg-[#0071e3]/10 text-[#0071e3] dark:bg-blue-950 dark:text-blue-300 hover:bg-[#0071e3]/20 cursor-pointer"
                        >
                          {locker.code}
                        </button>
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-xs whitespace-nowrap">
                        <div className="text-zinc-900 dark:text-zinc-100">
                          IN {locker.takenAt ? formatWibTime(locker.takenAt) : '—'}
                        </div>
                        <div className="text-[11px] mt-0.5">
                          {locker.tapOutAt ? (
                            <span className="text-amber-800 dark:text-amber-300 font-semibold">
                              OUT {formatWibTime(locker.tapOutAt)}
                            </span>
                          ) : (
                            <span className="text-zinc-400">Masih di gym</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-2 font-mono-tabular text-xs font-semibold whitespace-nowrap">
                        {locker.takenAt
                          ? activeEntry?.durationSeconds != null && locker.tapOutAt
                            ? formatSecondsHMS(activeEntry.durationSeconds)
                            : formatDurationHMS(locker.takenAt, nowMs)
                          : '—'}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        {renderLockerStatusBadge(locker.status)}
                      </td>
                      <td className="py-3 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Detail kunci ${locker.code}`}
                            onClick={() => setSelectedKeyNumber(locker.keyNumber)}
                          >
                            Detail
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            aria-label={`Konfirmasi Pengembalian kunci ${locker.code}`}
                            onClick={() => openReturnPreview(locker)}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Konfirmasi Pengembalian</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* C. Monitoring Grid Kunci Loker #1–#40 */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">
              Monitoring Kunci Loker Real-Time (#1 – #40)
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Klik salah satu kartu kunci untuk melihat detail pemegang, riwayat penggunaan, konfirmasi pengembalian, atau perawatan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-56">
              <Search
                className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari nomor kunci atau nama member"
                placeholder="Cari kunci (#4) atau nama..."
                value={gridQuery}
                onChange={(e) => setGridQuery(e.target.value)}
                className="h-9 w-full pl-8 pr-3 rounded-lg border border-zinc-300 dark:border-[#6e6e73] bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0071e3]"
              />
            </div>
            <div className="w-52">
              <Select
                aria-label="Filter status kunci loker"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | LockerStatus)}
                options={[
                  { value: 'all', label: 'Semua Status (40 Kunci)' },
                  { value: 'available', label: 'Tersedia' },
                  { value: 'in_use', label: 'Sedang Digunakan' },
                  { value: 'return_pending', label: 'Menunggu Pengembalian' },
                  { value: 'maintenance', label: 'Perawatan' },
                  { value: 'lost_key', label: 'Hilang' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400 pb-1">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
            Tersedia ({inventory.available})
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-50 dark:bg-blue-950/40 border border-[#0071e3]/30 text-[#0071e3] dark:text-blue-200">
            Sedang Digunakan ({inventory.inUse + inventory.assigned})
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200">
            Menunggu Pengembalian ({inventory.returnPending})
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-[#6e6e73] text-zinc-700 dark:text-zinc-300">
            Perawatan ({inventory.maintenance})
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200">
            Hilang ({inventory.lostKey})
          </span>
        </div>

        {filteredGridLockers.length === 0 ? (
          <EmptyState
            title="Tidak ada kunci loker yang cocok"
            description="Ubah filter status atau kata kunci pencarian untuk menampilkan kunci #1–#40."
            actionLabel="Reset Filter"
            onAction={() => {
              setStatusFilter('all');
              setGridQuery('');
            }}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-8 gap-2.5">
            {filteredGridLockers.map((locker) => (
              <LockerTile
                key={locker.code}
                code={locker.code}
                status={locker.status}
                holderName={locker.holderName}
                takenAt={locker.takenAt}
                onClick={() => setSelectedKeyNumber(locker.keyNumber)}
              />
            ))}
          </div>
        )}
      </Card>

      {/* D. Riwayat Penggunaan & Pengembalian Kunci Loker */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <History className="w-4 h-4 text-[#0071e3]" aria-hidden="true" />
              <span>Riwayat Penggunaan &amp; Pengembalian Kunci</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Jejak lengkap Tap IN, Tap OUT, waktu pengembalian fisik, dan admin yang mengonfirmasi.
            </p>
          </div>
          {(historyMemberQuery || historyKeyFilter !== 'all' || historyDateFilter || historyStatusFilter !== 'all') && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setHistoryMemberQuery('');
                setHistoryKeyFilter('all');
                setHistoryDateFilter('');
                setHistoryStatusFilter('all');
              }}
            >
              Reset Filter Riwayat
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            label="Nama / ID Member"
            placeholder="Cari nama atau NIM..."
            value={historyMemberQuery}
            onChange={(e) => setHistoryMemberQuery(e.target.value)}
          />
          <Select
            label="Nomor Kunci"
            value={historyKeyFilter === 'all' ? 'all' : String(historyKeyFilter)}
            onChange={(e) =>
              setHistoryKeyFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            options={[
              { value: 'all', label: 'Semua Kunci (#1–#40)' },
              ...Array.from({ length: TOTAL_LOCKER_KEYS }, (_, idx) => ({
                value: String(idx + 1),
                label: `Kunci #${idx + 1}`,
              })),
            ]}
          />
          <DatePicker
            label="Tanggal Penggunaan"
            value={historyDateFilter}
            onChange={setHistoryDateFilter}
          />
          <Select
            label="Status Penggunaan"
            value={historyStatusFilter}
            onChange={(e) =>
              setHistoryStatusFilter(e.target.value as 'all' | LockerAssignmentStatus)
            }
            options={[
              { value: 'all', label: 'Semua Status' },
              { value: 'in_use', label: 'Sedang Digunakan' },
              { value: 'return_pending', label: 'Menunggu Pengembalian' },
              { value: 'returned', label: 'Dikembalikan & Dikonfirmasi' },
              { value: 'lost', label: 'Hilang' },
            ]}
          />
        </div>

        {filteredHistoryEntries.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat sesuai filter"
            description="Coba ubah filter nama member, nomor kunci, tanggal, atau status."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  <th className="py-3 pr-3">Kunci</th>
                  <th className="py-3 px-2">Member</th>
                  <th className="py-3 px-2">Tap IN</th>
                  <th className="py-3 px-2">Tap OUT</th>
                  <th className="py-3 px-2">Konfirmasi Kembali</th>
                  <th className="py-3 px-2">Dikonfirmasi Oleh</th>
                  <th className="py-3 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filteredHistoryEntries.slice(0, 30).map((item) => (
                  <tr key={item.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                    <td className="py-3 pr-3 font-mono-tabular font-bold text-[#0071e3] dark:text-blue-300 whitespace-nowrap">
                      {item.lockerCode}
                    </td>
                    <td className="py-3 px-2">
                      <button
                        type="button"
                        onClick={() => onOpenMemberProfile(item.memberId)}
                        className="font-semibold hover:text-[#0071e3] dark:hover:text-blue-400 cursor-pointer text-left"
                      >
                        {item.memberName}
                      </button>
                      <div className="text-xs font-mono-tabular text-zinc-500">
                        {item.memberInstitutionalId ?? item.memberId}
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono-tabular text-xs whitespace-nowrap">
                      {formatIndoDate(item.takenAt.slice(0, 10))} · {formatWibTime(item.takenAt)}
                    </td>
                    <td className="py-3 px-2 font-mono-tabular text-xs whitespace-nowrap">
                      {item.tapOutAt ? formatWibTime(item.tapOutAt) : '—'}
                    </td>
                    <td className="py-3 px-2 font-mono-tabular text-xs whitespace-nowrap">
                      {item.confirmedAt ? formatWibTime(item.confirmedAt) : 'Belum dikonfirmasi'}
                    </td>
                    <td className="py-3 px-2 text-xs text-zinc-600 dark:text-zinc-400">
                      {item.confirmedBy ?? '—'}
                    </td>
                    <td className="py-3 pl-2 text-right whitespace-nowrap">
                      {renderHistoryStatusBadge(item.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Locker Key Detail Drawer */}
      <Drawer
        open={Boolean(selectedLocker)}
        onClose={() => setSelectedKeyNumber(null)}
        title={selectedLocker ? `Detail Kunci Loker ${selectedLocker.code}` : 'Detail Kunci'}
        subtitle={
          selectedLocker
            ? `Kunci Nomor ${selectedLocker.keyNumber} dari ${TOTAL_LOCKER_KEYS} · Inventaris Gym`
            : undefined
        }
      >
        {selectedLocker && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-2xl font-extrabold">
                  {selectedLocker.code}
                </span>
                {renderLockerStatusBadge(selectedLocker.status)}
              </div>

              {selectedLocker.holderName && (
                <div className="text-sm space-y-1.5 pt-2 border-t border-zinc-200 dark:border-[#333336]">
                  <div className="text-xs text-zinc-500">Pemegang Kunci Saat Ini</div>
                  <div className="font-semibold text-zinc-950 dark:text-white">
                    {selectedLocker.holderName} ({selectedLocker.holderMemberId})
                  </div>
                  {selectedLocker.holderInstitutionalId && (
                    <div className="text-xs font-mono-tabular text-zinc-500">
                      ID / NIM: {selectedLocker.holderInstitutionalId}
                    </div>
                  )}
                  {selectedLocker.takenAt && (
                    <div className="text-xs font-mono-tabular text-zinc-500">
                      Tap IN: {formatIndoDate(selectedLocker.takenAt.slice(0, 10))} ·{' '}
                      {formatWibTime(selectedLocker.takenAt)}
                    </div>
                  )}
                  {selectedLocker.tapOutAt && (
                    <div className="text-xs font-mono-tabular text-amber-700 dark:text-amber-300 font-semibold">
                      Tap OUT: {formatWibTime(selectedLocker.tapOutAt)} (Menunggu konfirmasi kembali)
                    </div>
                  )}
                  {selectedLocker.holderMemberId && (
                    <button
                      type="button"
                      onClick={() => {
                        const id = selectedLocker.holderMemberId!;
                        setSelectedKeyNumber(null);
                        onOpenMemberProfile(id);
                      }}
                      className="text-xs font-semibold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Buka profil pemegang kunci
                    </button>
                  )}
                </div>
              )}

              {selectedLocker.maintenanceReason && (
                <div className="text-xs text-zinc-600 dark:text-zinc-400 pt-2 border-t border-zinc-200 dark:border-[#333336]">
                  Catatan perawatan: {selectedLocker.maintenanceReason}
                </div>
              )}
            </div>

            {/* Admin Actions */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold">Tindakan Admin</h3>
              <div className="flex flex-col gap-2">
                {(selectedLocker.status === 'assigned' ||
                  selectedLocker.status === 'in_use' ||
                  selectedLocker.status === 'return_pending' ||
                  selectedLocker.status === 'lost_key') && (
                  <Button
                    variant="primary"
                    onClick={() => openReturnPreview(selectedLocker)}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Konfirmasi Pengembalian Kunci</span>
                  </Button>
                )}

                {(selectedLocker.status === 'assigned' ||
                  selectedLocker.status === 'in_use' ||
                  selectedLocker.status === 'return_pending') && (
                  <Button
                    variant="danger"
                    onClick={() => setConfirmAction({ type: 'lost', locker: selectedLocker })}
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Tandai Hilang (Denda Rp 50.000)</span>
                  </Button>
                )}

                {selectedLocker.status === 'available' && (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        setConfirmAction({ type: 'maintenance', locker: selectedLocker })
                      }
                    >
                      <Wrench className="w-4 h-4" />
                      <span>Tandai Perawatan</span>
                    </Button>

                    {selectedLocker.history.some((h) => h.status === 'returned') && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setConfirmAction({ type: 'revert_return', locker: selectedLocker })
                        }
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Koreksi Status (Batalkan Pengembalian Terakhir)</span>
                      </Button>
                    )}
                  </>
                )}

                {selectedLocker.status === 'maintenance' && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      onCorrectStatus(
                        selectedLocker.keyNumber,
                        'finish_maintenance',
                        'Perawatan selesai; kunci loker siap digunakan kembali.'
                      );
                      setSelectedKeyNumber(null);
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Selesai Perawatan (Aktifkan Kunci)</span>
                  </Button>
                )}

                {selectedLocker.status === 'lost_key' && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setConfirmAction({ type: 'restore_lost', locker: selectedLocker })
                    }
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>Aktifkan Kunci Cadangan ke Tersedia</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Key Usage History */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold">
                Riwayat Penggunaan Kunci {selectedLocker.code}
              </h3>
              {selectedLocker.history.length === 0 ? (
                <p className="text-xs text-zinc-500">Belum ada riwayat penggunaan tercatat.</p>
              ) : (
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-[#333336] rounded-xl text-xs">
                  {selectedLocker.history.slice(0, 12).map((h) => (
                    <div key={h.id} className="p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{h.memberName}</span>
                        {renderHistoryStatusBadge(h.status)}
                      </div>
                      <div className="text-zinc-500 font-mono-tabular">
                        Tap IN: {formatIndoDate(h.takenAt.slice(0, 10))} {formatWibTime(h.takenAt)}
                        {h.tapOutAt ? ` · Tap OUT: ${formatWibTime(h.tapOutAt)}` : ''}
                      </div>
                      {h.confirmedAt && (
                        <div className="text-emerald-700 dark:text-emerald-300 font-mono-tabular">
                          Dikonfirmasi kembali: {formatWibTime(h.confirmedAt)} ·{' '}
                          {h.confirmedBy ?? 'Admin'}
                        </div>
                      )}
                      {h.note && <div className="text-zinc-600 dark:text-zinc-400">{h.note}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Return Confirmation Preview Modal (shows key # and member name before confirming) */}
      <Modal
        open={Boolean(returnPreviewLocker)}
        onClose={() => setReturnPreviewLocker(null)}
        title={`Konfirmasi Pengembalian Kunci ${returnPreviewLocker?.code ?? ''}`}
        maxWidth="max-w-md"
      >
        {returnPreviewLocker && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onConfirmReturn(returnPreviewLocker.keyNumber, returnNote.trim() || undefined);
              setReturnPreviewLocker(null);
              setQuickSelectKey('');
              setSelectedKeyNumber(null);
            }}
            className="space-y-4"
          >
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336] space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">
                  Nomor Kunci Loker
                </span>
                <span className="font-mono-tabular text-2xl font-extrabold text-[#0071e3] dark:text-blue-300">
                  {returnPreviewLocker.code}
                </span>
              </div>
              <div className="border-t border-zinc-200 dark:border-[#333336] pt-2.5 space-y-1">
                <div className="text-xs text-zinc-500">Digunakan oleh Member</div>
                <div className="font-bold text-zinc-950 dark:text-white">
                  {returnPreviewLocker.holderName ?? 'Anggota'}
                </div>
                <div className="text-xs font-mono-tabular text-zinc-500">
                  {returnPreviewLocker.holderMemberId}
                  {returnPreviewLocker.holderInstitutionalId
                    ? ` · ${returnPreviewLocker.holderInstitutionalId}`
                    : ''}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-200 dark:border-[#333336] text-xs font-mono-tabular">
                <div>
                  <span className="text-zinc-500 block font-sans">Waktu Tap IN</span>
                  <span>
                    {returnPreviewLocker.takenAt ? formatWibTime(returnPreviewLocker.takenAt) : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block font-sans">Waktu Tap OUT</span>
                  <span>
                    {returnPreviewLocker.tapOutAt
                      ? formatWibTime(returnPreviewLocker.tapOutAt)
                      : 'Belum Tap OUT'}
                  </span>
                </div>
              </div>
            </div>

            <Input
              label="Catatan Admin (Opsional)"
              placeholder="Contoh: Kunci diterima fisik di meja front-desk dalam kondisi baik."
              value={returnNote}
              onChange={(e) => setReturnNote(e.target.value)}
            />

            <p className="text-xs text-zinc-500">
              Setelah dikonfirmasi, status kunci {returnPreviewLocker.code} berubah menjadi{' '}
              <strong>Tersedia</strong> dan diprioritaskan kembali sesuai urutan nomor terkecil.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setReturnPreviewLocker(null)}
              >
                Batal
              </Button>
              <Button type="submit" variant="primary">
                <CheckCircle2 className="w-4 h-4" />
                <span>Konfirmasi Pengembalian</span>
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Dialog for Lost / Maintenance / Safe Status Correction */}
      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={(reason) => {
          if (!confirmAction) return;
          if (confirmAction.type === 'lost') {
            onMarkLost(confirmAction.locker.keyNumber, reason);
          } else if (confirmAction.type === 'maintenance') {
            onCorrectStatus(confirmAction.locker.keyNumber, 'set_maintenance', reason);
          } else if (confirmAction.type === 'revert_return') {
            onCorrectStatus(confirmAction.locker.keyNumber, 'revert_return', reason);
          } else if (confirmAction.type === 'restore_lost') {
            onCorrectStatus(
              confirmAction.locker.keyNumber,
              'restore_lost_to_available',
              reason
            );
          }
          setConfirmAction(null);
          setSelectedKeyNumber(null);
        }}
        title={
          confirmAction?.type === 'lost'
            ? `Tandai Kunci ${confirmAction.locker.code} Hilang`
            : confirmAction?.type === 'maintenance'
            ? `Tandai Kunci ${confirmAction.locker.code} Perawatan`
            : confirmAction?.type === 'revert_return'
            ? `Koreksi Status Kunci ${confirmAction.locker.code}`
            : `Aktifkan Kembali Kunci ${confirmAction?.locker.code ?? ''}`
        }
        description={
          confirmAction?.type === 'lost'
            ? `Menandai kunci ${confirmAction.locker.code} hilang akan langsung menerbitkan tagihan denda Rp 50.000 kepada ${confirmAction.locker.holderName ?? 'pemegang kunci'}.`
            : confirmAction?.type === 'maintenance'
            ? `Kunci ${confirmAction.locker.code} tidak akan dialokasikan otomatis saat Tap IN selama dalam perawatan.`
            : confirmAction?.type === 'revert_return'
            ? `Mengembalikan status kunci ${confirmAction.locker.code} dari Tersedia menjadi Menunggu Pengembalian pada pemegang terakhirnya. Semua koreksi tercatat permanen di Audit Log.`
            : `Mengubah status kunci ${confirmAction?.locker.code ?? ''} dari Hilang menjadi Tersedia (misal setelah penggantian kunci cadangan).`
        }
        confirmLabel={
          confirmAction?.type === 'lost'
            ? 'Ya, Tandai Hilang'
            : confirmAction?.type === 'maintenance'
            ? 'Ya, Tandai Perawatan'
            : confirmAction?.type === 'revert_return'
            ? 'Ya, Koreksi Status'
            : 'Ya, Aktifkan Kunci'
        }
        tone={confirmAction?.type === 'lost' ? 'danger' : 'primary'}
        requireReason
        reasonLabel={
          confirmAction?.type === 'lost'
            ? 'Kronologi / catatan kehilangan kunci'
            : confirmAction?.type === 'maintenance'
            ? 'Alasan perawatan kunci loker'
            : 'Alasan koreksi status (wajib untuk audit)'
        }
        reasonPlaceholder={
          confirmAction?.type === 'lost'
            ? 'Contoh: Anggota melapor kunci hilang di area parkir.'
            : confirmAction?.type === 'maintenance'
            ? 'Contoh: Silinder kunci macet atau gantungan nomor rusak.'
            : 'Contoh: Salah klik konfirmasi pengembalian untuk kunci #4.'
        }
      />
    </div>
  );
}

// ==================== FINES MANAGEMENT PAGE ====================

interface FinesManagementPageProps {
  fines: FineRecord[];
  role: UserRole;
  onPayFine: (fineId: string) => void;
  onWaiveFine: (fineId: string, reason: string) => void;
  onCancelFine: (fineId: string, reason: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
}

export function FinesManagementPage({
  fines,
  role,
  onPayFine,
  onWaiveFine,
  onCancelFine,
  onOpenMemberProfile,
}: FinesManagementPageProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | FineStatus>('all');
  const [confirmFine, setConfirmFine] = useState<{
    fine: FineRecord;
    action: 'pay' | 'waive' | 'cancel';
  } | null>(null);

  const unpaidFines = fines.filter((f) => f.status === 'unpaid');
  const paidFines = fines.filter((f) => f.status === 'paid');
  const waivedOrCancelled = fines.filter((f) => f.status === 'waived' || f.status === 'cancelled');

  const unpaidTotal = unpaidFines.reduce((sum, f) => sum + f.amount, 0);
  const paidTotal = paidFines.reduce((sum, f) => sum + f.amount, 0);

  const visibleFines = useMemo(
    () => (statusFilter === 'all' ? fines : fines.filter((f) => f.status === statusFilter)),
    [fines, statusFilter]
  );

  const renderFineBadge = (status: FineStatus) => {
    if (status === 'unpaid') return <Badge tone="danger">Belum dibayar</Badge>;
    if (status === 'paid') return <Badge tone="active">Lunas</Badge>;
    if (status === 'waived') return <Badge tone="info">Dibebaskan</Badge>;
    return <Badge tone="neutral">Dibatalkan</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Manajemen Denda Kunci Loker</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Pencatatan denda kunci hilang (Rp 50.000), pelunasan di meja informasi, dan pembebasan Admin.
          </p>
        </div>
        <div className="w-52">
          <Select
            aria-label="Filter status denda"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | FineStatus)}
            options={[
              { value: 'all', label: 'Semua Status Denda' },
              { value: 'unpaid', label: 'Belum dibayar' },
              { value: 'paid', label: 'Lunas' },
              { value: 'waived', label: 'Dibebaskan' },
              { value: 'cancelled', label: 'Dibatalkan' },
            ]}
          />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label="Denda Belum Dibayar"
          value={formatRupiah(unpaidTotal)}
          subtext={`${unpaidFines.length} anggota belum melunasi (diblokir Tap IN gym)`}
          tone={unpaidFines.length > 0 ? 'danger' : 'neutral'}
        />
        <StatCard
          label="Pembayaran Lunas"
          value={formatRupiah(paidTotal)}
          subtext={`${paidFines.length} transaksi pelunasan selesai`}
          tone="success"
        />
        <StatCard
          label="Dibebaskan / Dibatalkan"
          value={waivedOrCancelled.length}
          subtext="Kunci ditemukan atau kebijakan Admin"
          tone="neutral"
        />
      </div>

      {role !== 'admin' && (
        <div className="rounded-xl border border-zinc-200 dark:border-[#333336] bg-zinc-50 dark:bg-zinc-900 px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">
          Staf Front-Desk dapat mencatat pembayaran tunai/QRIS. Pembebasan atau pembatalan denda hanya
          dapat dilakukan oleh Admin.
        </div>
      )}

      {/* Fines Table */}
      <Card className="p-5 overflow-hidden">
        {visibleFines.length === 0 ? (
          <EmptyState
            title="Tidak ada catatan denda untuk filter ini"
            description="Catatan denda akan muncul otomatis ketika admin menandai kunci loker hilang."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                  <th className="py-3 pr-3">Anggota</th>
                  <th className="py-3 px-2">Kunci</th>
                  <th className="py-3 px-2">Tanggal Terbit</th>
                  <th className="py-3 px-2">Nominal</th>
                  <th className="py-3 px-2">Status</th>
                  <th className="py-3 px-2">Keterangan</th>
                  <th className="py-3 pl-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {visibleFines.map((fine) => (
                  <tr
                    key={fine.id}
                    className={
                      fine.status === 'unpaid'
                        ? 'bg-red-50/40 dark:bg-red-950/15'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
                    }
                  >
                    <td className="py-3.5 pr-3">
                      <button
                        type="button"
                        onClick={() => onOpenMemberProfile(fine.memberId)}
                        className="font-semibold text-zinc-950 dark:text-white hover:text-[#0071e3] dark:hover:text-blue-400 cursor-pointer text-left"
                      >
                        {fine.memberName}
                      </button>
                      <div className="text-xs font-mono-tabular text-zinc-500">{fine.memberId}</div>
                    </td>
                    <td className="py-3.5 px-2 font-mono-tabular font-bold whitespace-nowrap">
                      {fine.lockerCode}
                    </td>
                    <td className="py-3.5 px-2 font-mono-tabular text-xs whitespace-nowrap">
                      {formatIndoDate(fine.createdAt.slice(0, 10))}
                    </td>
                    <td className="py-3.5 px-2 font-mono-tabular font-bold whitespace-nowrap">
                      {formatRupiah(fine.amount)}
                    </td>
                    <td className="py-3.5 px-2 whitespace-nowrap">
                      {renderFineBadge(fine.status)}
                    </td>
                    <td className="py-3.5 px-2 text-xs text-zinc-600 dark:text-zinc-400 max-w-xs">
                      <div>{fine.reason || 'Kunci fisik hilang'}</div>
                      {fine.updatedBy && (
                        <div className="text-[11px] text-zinc-400 mt-0.5">Oleh: {fine.updatedBy}</div>
                      )}
                    </td>
                    <td className="py-3.5 pl-2 text-right whitespace-nowrap">
                      {fine.status === 'unpaid' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => setConfirmFine({ fine, action: 'pay' })}
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            <span>Catat pembayaran</span>
                          </Button>
                          {role === 'admin' && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setConfirmFine({ fine, action: 'waive' })}
                              >
                                Bebaskan
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmFine({ fine, action: 'cancel' })}
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Batalkan</span>
                              </Button>
                            </>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-400">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(confirmFine)}
        onClose={() => setConfirmFine(null)}
        onConfirm={(reason) => {
          if (!confirmFine) return;
          if (confirmFine.action === 'pay') {
            onPayFine(confirmFine.fine.id);
          } else if (confirmFine.action === 'waive') {
            onWaiveFine(confirmFine.fine.id, reason);
          } else {
            onCancelFine(confirmFine.fine.id, reason);
          }
          setConfirmFine(null);
        }}
        title={
          confirmFine?.action === 'pay'
            ? 'Catat Pembayaran Denda'
            : confirmFine?.action === 'waive'
            ? 'Bebaskan Denda (Kebijakan Admin)'
            : 'Batalkan Denda (Kunci Ditemukan)'
        }
        description={
          confirmFine?.action === 'pay'
            ? `Konfirmasi pelunasan denda ${formatRupiah(confirmFine.fine.amount)} dari ${confirmFine.fine.memberName} untuk kunci ${confirmFine.fine.lockerCode}.`
            : confirmFine?.action === 'waive'
            ? `Bebaskan kewajiban denda ${formatRupiah(confirmFine.fine.amount)} milik ${confirmFine.fine.memberName}. Wajib menyertakan alasan audit.`
            : `Batalkan tagihan denda kunci ${confirmFine?.fine.lockerCode ?? ''} karena kunci telah ditemukan dan dikembalikan.`
        }
        confirmLabel={
          confirmFine?.action === 'pay'
            ? 'Ya, Tandai Lunas'
            : confirmFine?.action === 'waive'
            ? 'Ya, Bebaskan Denda'
            : 'Ya, Batalkan Denda'
        }
        tone="primary"
        requireReason={confirmFine?.action !== 'pay'}
        reasonLabel={
          confirmFine?.action === 'cancel'
            ? 'Catatan penemuan kunci'
            : 'Alasan pembebasan denda'
        }
        reasonPlaceholder={
          confirmFine?.action === 'cancel'
            ? 'Contoh: Kunci ditemukan di ruang ganti oleh petugas kebersihan.'
            : 'Contoh: Dispensasi kebijakan pimpinan UB Sport Center.'
        }
      />
    </div>
  );
}
