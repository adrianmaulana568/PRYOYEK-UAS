import type {
  ActivityEventType,
  ActivityFeedItem,
  CardStatus,
  CheckInSession,
  FacilityInfo,
  FineRecord,
  KioskState,
  LockerHistoryEntry,
  LockerRecord,
  MemberRecord,
  RejectionReason,
  SessionStatus,
  UserRole,
} from '../types/sportCenter';

export const DUPLICATE_TAP_DEBOUNCE_MS = 10_000;
export const TAP_OUT_MIN_DELAY_MS = 60_000;
export const DEFAULT_LOST_KEY_FINE_AMOUNT = 50_000;
export const TOTAL_LOCKER_KEYS = 40;

export function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function formatLockerCode(keyNumber: number): string {
  return `#${keyNumber}`;
}

export function formatDurationHMS(checkedInAtIso: string, nowMs: number): string {
  const startMs = Date.parse(checkedInAtIso);
  if (Number.isNaN(startMs)) {
    return '00:00:00';
  }
  const diffSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  return formatSecondsHMS(diffSeconds);
}

export function formatSecondsHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatWibTime(input: string | number): string {
  const date = typeof input === 'number' ? new Date(input) : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return '--:-- WIB';
  }
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const wibDate = new Date(utcMs + 7 * 3600_000);
  return `${pad2(wibDate.getHours())}:${pad2(wibDate.getMinutes())} WIB`;
}

export function formatWibClock(input: string | number): string {
  const date = typeof input === 'number' ? new Date(input) : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return '--:--:-- WIB';
  }
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const wibDate = new Date(utcMs + 7 * 3600_000);
  return `${pad2(wibDate.getHours())}:${pad2(wibDate.getMinutes())}:${pad2(wibDate.getSeconds())} WIB`;
}

export function getWibDateKey(input: string | number): string {
  const date = typeof input === 'number' ? new Date(input) : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const wibDate = new Date(utcMs + 7 * 3600_000);
  const y = wibDate.getFullYear();
  const m = pad2(wibDate.getMonth() + 1);
  const d = pad2(wibDate.getDate());
  return `${y}-${m}-${d}`;
}

export function formatIndoDate(yyyyMmDd: string): string {
  const parsed = Date.parse(`${yyyyMmDd}T00:00:00+07:00`);
  if (Number.isNaN(parsed)) return yyyyMmDd;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(parsed));
}

export function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export function maskUid(uid: string): string {
  const clean = uid.trim();
  if (!clean) return '—';
  if (clean.length <= 4) return clean;
  return `••••${clean.slice(-4)}`;
}

export function isValidRfidUid(uid: string): boolean {
  const clean = uid.trim().toUpperCase();
  return /^[A-Z0-9]{8,14}$/.test(clean);
}

export function getInstitutionalIdLabel(category: string): string {
  if (category === 'Mahasiswa') return 'NIM';
  if (category === 'Dosen / Tendik') return 'NIP / NIDN';
  if (category === 'Umum') return 'NIK';
  return 'NIM / NIP / NIK';
}

export function getFirstName(fullName: string): string {
  const clean = fullName.trim().split(/\s+/).filter(Boolean);
  if (clean.length === 0) return 'Anggota';
  if (clean[0].endsWith('.') && clean.length > 1) {
    return clean[1];
  }
  return clean[0];
}

export function normalizeIndoPhone(phone: string): string {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+62')) {
    return `0${cleaned.slice(3)}`;
  }
  if (cleaned.startsWith('62')) {
    return `0${cleaned.slice(2)}`;
  }
  return cleaned;
}

export function isValidIndonesianPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed.startsWith('08') && !trimmed.startsWith('+62')) {
    return false;
  }
  const normalized = normalizeIndoPhone(trimmed);
  return /^08[0-9]{8,12}$/.test(normalized);
}

export function addMonthsToIsoDate(yyyyMmDd: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(yyyyMmDd);
  if (!match) return yyyyMmDd;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month + months, day));
  const y = d.getUTCFullYear();
  const m = pad2(d.getUTCMonth() + 1);
  const dt = pad2(d.getUTCDate());
  return `${y}-${m}-${dt}`;
}

export type ComputedMemberDisplayState =
  | 'Aktif'
  | 'Akan berakhir dalam 14 hari'
  | 'Kedaluwarsa'
  | 'Belum aktif'
  | 'Dibatalkan'
  | 'Nonaktif';

export function computeMemberDisplayState(
  member: MemberRecord,
  refDateIso = '2026-11-28'
): ComputedMemberDisplayState {
  if (member.accountStatus === 'inactive') {
    return 'Nonaktif';
  }
  if (member.membership.status === 'cancelled') {
    return 'Dibatalkan';
  }
  if (member.membership.status === 'pending') {
    return 'Belum aktif';
  }
  if (member.membership.status === 'expired') {
    return 'Kedaluwarsa';
  }
  const refMs = Date.parse(`${refDateIso}T00:00:00+07:00`);
  const endMs = Date.parse(`${member.membership.endsAt}T00:00:00+07:00`);
  if (!Number.isNaN(refMs) && !Number.isNaN(endMs)) {
    const diffDays = Math.ceil((endMs - refMs) / 86_400_000);
    if (diffDays < 0) return 'Kedaluwarsa';
    if (diffDays <= 14) return 'Akan berakhir dalam 14 hari';
  }
  return 'Aktif';
}

export function findDuplicateMember(
  input: { institutionalId?: string; phone?: string; email?: string },
  members: MemberRecord[],
  excludeMemberId?: string
): MemberRecord | null {
  const inst = input.institutionalId?.trim().toLowerCase() ?? '';
  const phone = input.phone ? normalizeIndoPhone(input.phone) : '';
  const email = input.email?.trim().toLowerCase() ?? '';

  for (const m of members) {
    if (excludeMemberId && m.id === excludeMemberId) continue;
    if (inst && m.institutionalId.trim().toLowerCase() === inst) {
      return m;
    }
    if (phone && phone.length >= 9 && normalizeIndoPhone(m.phone) === phone) {
      return m;
    }
    if (email && m.email && m.email.trim().toLowerCase() === email) {
      return m;
    }
  }
  return null;
}

export interface MemberFilterParams {
  query: string;
  category: 'all' | MemberRecord['category'];
  membershipState: 'all' | ComputedMemberDisplayState;
  cardStatus: 'all' | 'Terdaftar' | 'Belum ada kartu';
  fineStatus?: 'all' | 'unpaid' | 'none';
  sortBy: 'name' | 'expiryDate' | 'registeredAt';
  refDateIso?: string;
}

export function filterAndSortMembers(
  members: MemberRecord[],
  params: MemberFilterParams
): MemberRecord[] {
  const q = params.query.trim().toLowerCase();
  const refDate = params.refDateIso ?? '2026-11-28';

  const filtered = members.filter((m) => {
    if (params.category !== 'all' && m.category !== params.category) {
      return false;
    }
    const state = computeMemberDisplayState(m, refDate);
    if (params.membershipState !== 'all' && state !== params.membershipState) {
      return false;
    }
    const hasActiveCard = m.cards.some((c) => c.status === 'Aktif');
    if (params.cardStatus === 'Terdaftar' && !hasActiveCard) {
      return false;
    }
    if (params.cardStatus === 'Belum ada kartu' && hasActiveCard) {
      return false;
    }
    const memberFine = m.fineStatus ?? 'none';
    if (params.fineStatus && params.fineStatus !== 'all' && memberFine !== params.fineStatus) {
      return false;
    }
    if (q.length > 0) {
      const normalizedQueryPhone = normalizeIndoPhone(q);
      const matchesName = m.name.toLowerCase().includes(q);
      const matchesId = m.id.toLowerCase().includes(q);
      const matchesInst = m.institutionalId.toLowerCase().includes(q);
      const matchesPhone =
        m.phone.toLowerCase().includes(q) ||
        (normalizedQueryPhone.length >= 4 &&
          normalizeIndoPhone(m.phone).includes(normalizedQueryPhone));
      const matchesUid = m.cards.some((c) => c.uid.toLowerCase().includes(q));
      if (!matchesName && !matchesId && !matchesInst && !matchesPhone && !matchesUid) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (params.sortBy === 'name') {
      return a.name.localeCompare(b.name, 'id');
    }
    if (params.sortBy === 'expiryDate') {
      return a.membership.endsAt.localeCompare(b.membership.endsAt);
    }
    return b.registeredAt.localeCompare(a.registeredAt);
  });
}

export function computeSessionStatus(
  checkedInAtIso: string,
  nowMs: number,
  currentStatus: SessionStatus,
  limitMinutes = 120
): SessionStatus {
  if (currentStatus === 'completed' || currentStatus === 'auto_closed') {
    return currentStatus;
  }
  const startMs = Date.parse(checkedInAtIso);
  if (Number.isNaN(startMs)) {
    return currentStatus;
  }
  const elapsedMinutes = (nowMs - startMs) / 60_000;
  return elapsedMinutes > limitMinutes ? 'overtime' : 'active';
}

export function isSessionOpen(status: SessionStatus): boolean {
  return status === 'active' || status === 'overtime';
}

export function autoCloseOverdueSessions(
  sessions: CheckInSession[],
  nowMs: number
): CheckInSession[] {
  const closeIso = new Date(nowMs).toISOString();
  return sessions.map((s) => {
    if (!isSessionOpen(s.status)) return s;
    const startMs = Date.parse(s.checkedInAt);
    const durationSeconds = Number.isNaN(startMs)
      ? 0
      : Math.max(0, Math.floor((nowMs - startMs) / 1000));
    return {
      ...s,
      event: 'tap_out',
      status: 'auto_closed',
      checkOutAt: closeIso,
      durationSeconds,
      closedBy: 'system',
      closedReason: 'Ditutup otomatis sistem pada jam tutup operasional tanpa tap keluar.',
      flaggedForReview: true,
      flagNote: 'Perlu tinjauan petugas (tidak tap keluar)',
    };
  });
}

export interface SessionFilterParams {
  query: string;
  facilityId: string;
  status: 'all' | SessionStatus;
  dateRange: 'today' | '7d' | 'all';
  nowMs?: number;
  members?: MemberRecord[];
}

export function filterSessions(
  sessions: CheckInSession[],
  params: SessionFilterParams
): CheckInSession[] {
  const q = params.query.trim().toLowerCase();
  const refNow = params.nowMs ?? Date.now();

  return sessions.filter((s) => {
    if (params.facilityId !== 'all' && s.facilityId !== params.facilityId) {
      return false;
    }
    if (params.status !== 'all' && s.status !== params.status) {
      return false;
    }
    if (params.dateRange === 'today') {
      const checkedMs = Date.parse(s.checkedInAt);
      if (!Number.isNaN(checkedMs) && refNow - checkedMs > 24 * 3600_000) {
        return false;
      }
    } else if (params.dateRange === '7d') {
      const checkedMs = Date.parse(s.checkedInAt);
      if (!Number.isNaN(checkedMs) && refNow - checkedMs > 7 * 24 * 3600_000) {
        return false;
      }
    }
    if (q.length > 0) {
      const matchesName = s.member.name.toLowerCase().includes(q);
      const matchesId = s.member.id.toLowerCase().includes(q);
      const matchesFacility = s.facility.toLowerCase().includes(q);
      const matchesLocker = s.lockerNumber ? `#${s.lockerNumber}`.includes(q) || String(s.lockerNumber) === q : false;
      const matchedMemberRecord = params.members?.find((m) => m.id === s.member.id);
      const matchesInst = matchedMemberRecord
        ? matchedMemberRecord.institutionalId.toLowerCase().includes(q)
        : false;
      const matchesUid = matchedMemberRecord
        ? matchedMemberRecord.cards.some((c) => c.uid.toLowerCase().includes(q))
        : false;
      if (!matchesName && !matchesId && !matchesFacility && !matchesLocker && !matchesInst && !matchesUid) {
        return false;
      }
    }
    return true;
  });
}

export function filterActivityFeed(
  feed: ActivityFeedItem[],
  filter: 'all' | 'attention' | ActivityEventType,
  query = '',
  keyNumberFilter: 'all' | number = 'all',
  dateFilter = ''
): ActivityFeedItem[] {
  const q = query.trim().toLowerCase();
  return feed.filter((item) => {
    if (filter === 'attention') {
      if (item.type !== 'rejected' && item.type !== 'warning' && !item.needsAttention) {
        return false;
      }
    } else if (filter !== 'all' && item.eventType !== filter) {
      return false;
    }

    if (keyNumberFilter !== 'all') {
      const itemKey = item.keyNumber ?? (item.lockerCode ? Number(item.lockerCode.replace('#', '')) : null);
      if (itemKey !== keyNumberFilter) {
        return false;
      }
    }

    if (dateFilter) {
      const wibDate = getWibDateKey(item.timestamp);
      if (wibDate !== dateFilter) {
        return false;
      }
    }

    if (q.length > 0) {
      const hitName = item.memberName.toLowerCase().includes(q);
      const hitId = item.memberId?.toLowerCase().includes(q) ?? false;
      const hitLabel = item.eventLabel.toLowerCase().includes(q);
      const hitLocker = item.lockerCode?.toLowerCase().includes(q) ?? false;
      if (!hitName && !hitId && !hitLabel && !hitLocker) return false;
    }
    return true;
  });
}

export interface LockerHistoryFilterParams {
  memberQuery: string;
  keyNumber: 'all' | number;
  date: string; // YYYY-MM-DD or ''
  status: 'all' | LockerHistoryEntry['status'];
}

export function filterLockerHistory(
  entries: LockerHistoryEntry[],
  params: LockerHistoryFilterParams
): LockerHistoryEntry[] {
  const q = params.memberQuery.trim().toLowerCase();
  return entries.filter((entry) => {
    if (params.keyNumber !== 'all' && entry.keyNumber !== params.keyNumber) {
      return false;
    }
    if (params.status !== 'all' && entry.status !== params.status) {
      return false;
    }
    if (params.date) {
      const takenDate = getWibDateKey(entry.takenAt);
      const returnedDate = entry.returnedAt ? getWibDateKey(entry.returnedAt) : '';
      if (takenDate !== params.date && returnedDate !== params.date) {
        return false;
      }
    }
    if (q.length > 0) {
      const hitName = entry.memberName.toLowerCase().includes(q);
      const hitId = entry.memberId.toLowerCase().includes(q);
      const hitInst = entry.memberInstitutionalId?.toLowerCase().includes(q) ?? false;
      const hitKey = entry.lockerCode.toLowerCase().includes(q) || String(entry.keyNumber) === q;
      if (!hitName && !hitId && !hitInst && !hitKey) {
        return false;
      }
    }
    return true;
  });
}

export type OccupancyLevel = 'low' | 'medium' | 'full';

export function getOccupancyLevel(occupied: number, capacity: number): OccupancyLevel {
  if (capacity <= 0) return 'low';
  const ratio = occupied / capacity;
  if (ratio >= 0.88) return 'full';
  if (ratio >= 0.45) return 'medium';
  return 'low';
}

export interface FacilityOccupancySummary {
  facilityId: string;
  facilityName: string;
  occupied: number;
  capacity: number;
  percentage: number;
  level: OccupancyLevel;
}

export function computeFacilityOccupancy(
  facilities: FacilityInfo[],
  sessions: CheckInSession[]
): FacilityOccupancySummary[] {
  const counts = new Map<string, number>();
  for (const session of sessions) {
    if (isSessionOpen(session.status)) {
      counts.set(session.facilityId, (counts.get(session.facilityId) ?? 0) + 1);
    }
  }
  return facilities.map((facility) => {
    const occupied = counts.get(facility.id) ?? 0;
    const percentage =
      facility.capacity > 0
        ? Math.min(100, Math.round((occupied / facility.capacity) * 100))
        : 0;
    return {
      facilityId: facility.id,
      facilityName: facility.name,
      occupied,
      capacity: facility.capacity,
      percentage,
      level: getOccupancyLevel(occupied, facility.capacity),
    };
  });
}

export function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'UB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function maskMemberForRole(
  member: { id: string; name: string; photoUrl?: string },
  role: UserRole
): { id: string; name: string; initials: string; photoUrl?: string } {
  return {
    id: member.id,
    name: member.name,
    initials: getInitials(member.name),
    photoUrl: role === 'admin' ? member.photoUrl : undefined,
  };
}

export function findUidConflict(
  uid: string,
  members: MemberRecord[],
  targetMemberId: string
): { memberId: string; memberName: string } | null {
  const normalized = uid.trim().toUpperCase();
  if (!normalized) return null;

  for (const member of members) {
    if (member.id === targetMemberId) continue;
    const hasMatch = member.cards.some(
      (c) =>
        c.uid.trim().toUpperCase() === normalized &&
        (c.status === 'Aktif' || c.status === 'Diblokir')
    );
    if (hasMatch) {
      return { memberId: member.id, memberName: member.name };
    }
  }
  return null;
}

export function updateMemberCardStatus(
  members: MemberRecord[],
  memberId: string,
  uid: string,
  nextStatus: CardStatus,
  dateIso = '2026-11-28',
  reason?: string
): MemberRecord[] {
  return members.map((m) => {
    if (m.id !== memberId) return m;
    const updatedCards = m.cards.map((c) => {
      if (c.uid !== uid) return c;
      return {
        ...c,
        status: nextStatus,
        revokedDate: nextStatus === 'Aktif' ? undefined : dateIso,
        reason: reason ?? c.reason,
      };
    });
    const activeCard = updatedCards.find((c) => c.status === 'Aktif');
    return {
      ...m,
      rfidUid: activeCard?.uid ?? '',
      cards: updatedCards,
    };
  });
}

export function enrollMemberCard(
  members: MemberRecord[],
  memberId: string,
  newUid: string,
  replaceOldUid?: string | null,
  dateIso = '2026-11-28',
  reason?: string
): MemberRecord[] {
  const cleanUid = newUid.trim().toUpperCase();
  return members.map((m) => {
    if (m.id !== memberId) return m;
    const previousCards = m.cards.map((c) => {
      if (
        (replaceOldUid && c.uid === replaceOldUid) ||
        (!replaceOldUid && c.status === 'Aktif')
      ) {
        return {
          ...c,
          status: 'Diganti' as CardStatus,
          revokedDate: dateIso,
          reason: reason ?? 'Diganti kartu baru',
        };
      }
      return c;
    });
    return {
      ...m,
      rfidUid: cleanUid,
      cards: [
        {
          uid: cleanUid,
          status: 'Aktif' as CardStatus,
          issuedDate: dateIso,
        },
        ...previousCards,
      ],
    };
  });
}

export function buildCsvExport(sessions: CheckInSession[]): string {
  const headers = [
    'ID Anggota',
    'Nama Lengkap',
    'Fasilitas',
    'Kunci Loker',
    'Waktu Masuk',
    'Waktu Keluar',
    'Status',
    'Perangkat',
  ];
  const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = sessions.map((s) =>
    [
      s.member.id,
      s.member.name,
      s.facility,
      s.lockerNumber ? `#${s.lockerNumber}` : '—',
      formatWibTime(s.checkedInAt),
      s.checkOutAt ? formatWibTime(s.checkOutAt) : '—',
      s.status === 'active'
        ? 'Aktif'
        : s.status === 'overtime'
        ? 'Melebihi batas'
        : s.status === 'auto_closed'
        ? 'Auto-selesai'
        : 'Selesai',
      s.deviceName,
    ]
      .map(escapeCell)
      .join(',')
  );
  return [headers.map(escapeCell).join(','), ...rows].join('\n');
}

export interface RegistrationFormInput {
  fullName: string;
  email: string;
  phone: string;
  category: string;
}

export function validateRegistrationForm(
  input: RegistrationFormInput
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.fullName.trim().length < 3) {
    errors.fullName = 'Nama lengkap minimal 3 karakter.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Format email tidak valid.';
  }
  if (!/^[0-9+\-\s]{9,16}$/.test(input.phone.trim())) {
    errors.phone = 'Nomor WhatsApp harus 9-16 digit.';
  }
  if (!input.category.trim()) {
    errors.category = 'Pilih kategori membership.';
  }
  return errors;
}

export function canPermanentlyDeleteMember(member: MemberRecord): boolean {
  return (
    member.visitHistory.length === 0 &&
    member.membershipHistory.length === 0 &&
    (member.lockerHistory?.length ?? 0) === 0
  );
}

export function isDuplicateTapWithinDebounce(
  uid: string,
  lastTapByUidMs: Record<string, number>,
  nowMs: number,
  windowMs = DUPLICATE_TAP_DEBOUNCE_MS
): boolean {
  const clean = uid.trim().toUpperCase();
  if (!clean) return false;
  const lastMs = lastTapByUidMs[clean];
  if (lastMs === undefined) return false;
  return nowMs - lastMs < windowMs;
}

/**
 * Deterministic sequential allocator:
 * Always selects the available locker key with the smallest keyNumber (1..40).
 * Never assigns randomly and never picks non-available statuses.
 */
export function allocateLowestAvailableLocker(
  lockers: LockerRecord[]
): LockerRecord | null {
  const sorted = [...lockers].sort((a, b) => a.keyNumber - b.keyNumber);
  for (const locker of sorted) {
    if (
      locker.status === 'available' &&
      !locker.holderMemberId &&
      locker.keyNumber >= 1 &&
      locker.keyNumber <= TOTAL_LOCKER_KEYS
    ) {
      return locker;
    }
  }
  return null;
}

export interface GymTapEvaluationResult {
  event: 'tap_in' | 'tap_out';
  status: 'success' | 'already_checked_in' | 'rejected' | 'ignored_duplicate';
  reason:
    | 'card_unknown'
    | 'card_blocked'
    | 'membership_expired'
    | 'membership_pending'
    | 'member_inactive'
    | 'fine_outstanding'
    | 'locker_return_unconfirmed'
    | 'unreturned_key'
    | 'daily_limit_reached'
    | 'no_locker_available'
    | null;
  rejectionLabel?: RejectionReason;
  reasonTitle?: string;
  reasonAction?: string;
  member?: MemberRecord;
  openSession?: CheckInSession;
  assignedLocker?: LockerRecord | null;
  assignedKeyNumber?: number | null;
  durationSeconds?: number;
  elapsedSeconds?: number;
  secondsUntilTapOut?: number;
  todayVisitCheckedInAtLabel?: string;
  flaggedBlockedCard?: boolean;
  hasOpenKey?: boolean;
  openKey?: string | null;
  openKeyNumber?: number | null;
}

export function evaluateGymTap(params: {
  uid: string;
  members: MemberRecord[];
  sessions: CheckInSession[];
  lockers: LockerRecord[];
  fines?: FineRecord[];
  nowMs: number;
  lastTapByUidMs?: Record<string, number>;
}): GymTapEvaluationResult {
  const normalized = params.uid.trim().toUpperCase();

  const matchedMember = params.members.find((m) =>
    m.cards.some((c) => c.uid.trim().toUpperCase() === normalized)
  );
  const matchedCard = matchedMember?.cards.find(
    (c) => c.uid.trim().toUpperCase() === normalized
  );
  const openSession = matchedMember
    ? params.sessions.find(
        (s) => s.member.id === matchedMember.id && isSessionOpen(s.status)
      )
    : undefined;
  const heldLocker = matchedMember
    ? params.lockers.find(
        (l) =>
          l.holderMemberId === matchedMember.id &&
          (l.status === 'assigned' || l.status === 'in_use' || l.status === 'return_pending')
      )
    : undefined;

  // ACTIVE SESSION FOUND:
  // - Under 1 minute since Tap IN -> inform member they are already tapped in (no Tap OUT yet)
  // - 1 minute or more -> record Tap OUT + duration + locker return reminder
  if (matchedMember && openSession) {
    const startMs = Date.parse(openSession.checkedInAt);
    const elapsedMs = Number.isNaN(startMs)
      ? TAP_OUT_MIN_DELAY_MS
      : Math.max(0, params.nowMs - startMs);
    const resolvedKeyNumber =
      heldLocker?.keyNumber ??
      openSession.lockerNumber ??
      (matchedMember.openKey ? Number(matchedMember.openKey.replace('#', '')) : null);
    const resolvedKeyCode =
      heldLocker?.code ??
      (resolvedKeyNumber ? formatLockerCode(resolvedKeyNumber) : matchedMember.openKey ?? null);

    if (elapsedMs < TAP_OUT_MIN_DELAY_MS) {
      const secondsUntilTapOut = Math.max(
        1,
        Math.ceil((TAP_OUT_MIN_DELAY_MS - elapsedMs) / 1000)
      );
      return {
        event: 'tap_in',
        status: 'already_checked_in',
        reason: null,
        member: matchedMember,
        openSession,
        assignedKeyNumber: resolvedKeyNumber,
        hasOpenKey: Boolean(resolvedKeyNumber || resolvedKeyCode),
        openKey: resolvedKeyCode,
        openKeyNumber: resolvedKeyNumber,
        elapsedSeconds: Math.floor(elapsedMs / 1000),
        secondsUntilTapOut,
        reasonTitle: 'Anda sudah melakukan Tap IN sebelumnya.',
        reasonAction: `Tap OUT baru tersedia setelah 1 menit di dalam gym (${secondsUntilTapOut} detik lagi).`,
      };
    }

    if (resolvedKeyNumber) {
      const currentAssignment = params.lockers
        .find((locker) => locker.keyNumber === resolvedKeyNumber)
        ?.history.find(
          (entry) =>
            entry.sessionId === openSession.sessionId &&
            entry.memberId === matchedMember.id
        );
      if (currentAssignment?.status !== 'returned' || !currentAssignment.confirmedAt) {
        return {
          event: 'tap_out',
          status: 'rejected',
          reason: 'locker_return_unconfirmed',
          rejectionLabel: 'Kunci sebelumnya belum dikembalikan',
          member: matchedMember,
          openSession,
          hasOpenKey: true,
          openKey: resolvedKeyCode,
          openKeyNumber: resolvedKeyNumber,
          reasonTitle: `Kunci loker ${resolvedKeyCode} belum dikonfirmasi oleh admin.`,
          reasonAction: 'Serahkan kunci fisik kepada admin dan minta konfirmasi sebelum melakukan Tap OUT.',
        };
      }
    }

    const durationSeconds = Math.floor(elapsedMs / 1000);
    const cardIsBlocked = Boolean(matchedCard && matchedCard.status !== 'Aktif');

    return {
      event: 'tap_out',
      status: 'success',
      reason: null,
      member: matchedMember,
      openSession,
      durationSeconds,
      flaggedBlockedCard: cardIsBlocked,
      hasOpenKey: false,
      openKey: resolvedKeyCode,
      openKeyNumber: resolvedKeyNumber,
    };
  }

  if (
    params.lastTapByUidMs &&
    isDuplicateTapWithinDebounce(normalized, params.lastTapByUidMs, params.nowMs)
  ) {
    return {
      event: 'tap_in',
      status: 'ignored_duplicate',
      reason: null,
      reasonTitle: 'Sudah diproses.',
      reasonAction: 'Kartu Anda baru saja terbaca dalam 10 detik terakhir.',
    };
  }

  if (!matchedMember) {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'card_unknown',
      rejectionLabel: 'Kartu tidak terdaftar',
      reasonTitle: 'Kartu belum terdaftar.',
      reasonAction: 'Silakan hubungi petugas di meja informasi untuk pendaftaran atau aktivasi kartu.',
    };
  }

  // TAP IN validation checks
  if (matchedCard && matchedCard.status !== 'Aktif') {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'card_blocked',
      rejectionLabel: 'Kartu diblokir',
      reasonTitle: 'Kartu RFID ini telah diblokir.',
      reasonAction: 'Silakan hubungi petugas di meja informasi untuk verifikasi kartu.',
      member: matchedMember,
    };
  }

  if (
    matchedMember.accountStatus === 'inactive' ||
    matchedMember.membership.status === 'cancelled'
  ) {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'member_inactive',
      rejectionLabel: 'Anggota nonaktif',
      reasonTitle: 'Akun anggota Anda sedang nonaktif.',
      reasonAction: 'Silakan hubungi petugas di meja informasi.',
      member: matchedMember,
    };
  }

  const todayWibDate = getWibDateKey(new Date(params.nowMs).toISOString());
  const isMembershipDateExpired =
    Boolean(matchedMember.membership.endsAt) &&
    matchedMember.membership.endsAt < todayWibDate;

  if (matchedMember.membership.status === 'expired' || isMembershipDateExpired) {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'membership_expired',
      rejectionLabel: 'Membership berakhir',
      reasonTitle: `Membership Anda berakhir pada ${formatIndoDate(matchedMember.membership.endsAt)}.`,
      reasonAction: 'Silakan perpanjang paket membership di meja layanan front-desk sebelum masuk gym.',
      member: matchedMember,
    };
  }

  if (matchedMember.membership.status === 'pending') {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'membership_pending',
      rejectionLabel: 'Membership belum aktif',
      reasonTitle: 'Membership Anda belum aktif.',
      reasonAction: 'Silakan selesaikan aktivasi dan pembayaran di meja informasi.',
      member: matchedMember,
    };
  }

  const hasUnpaidFine =
    matchedMember.fineStatus === 'unpaid' ||
    Boolean(params.fines?.some((f) => f.memberId === matchedMember.id && f.status === 'unpaid'));

  if (hasUnpaidFine) {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'fine_outstanding',
      rejectionLabel: 'Denda belum lunas',
      reasonTitle: `Terdapat denda kunci hilang sebesar ${formatRupiah(DEFAULT_LOST_KEY_FINE_AMOUNT)}.`,
      reasonAction: 'Silakan selesaikan pembayaran denda di meja front-desk sebelum masuk gym.',
      member: matchedMember,
    };
  }

  // Enforce 1 active locker key per member: block new Tap IN if an earlier key hasn't been confirmed returned
  if (heldLocker) {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'unreturned_key',
      rejectionLabel: 'Kunci sebelumnya belum dikembalikan',
      reasonTitle: `Kunci loker nomor ${heldLocker.keyNumber} belum dikonfirmasi kembali.`,
      reasonAction: 'Kembalikan kunci fisik ke rak/petugas meja admin agar dikonfirmasi terlebih dahulu.',
      member: matchedMember,
      openKey: heldLocker.code,
      openKeyNumber: heldLocker.keyNumber,
    };
  }

  // Enforce max 1 gym visit per calendar day (WIB)
  const todaySession = params.sessions.find(
    (s) =>
      s.member.id === matchedMember.id &&
      getWibDateKey(s.checkedInAt) === todayWibDate
  );

  if (todaySession) {
    const todayInLabel = formatWibTime(todaySession.checkedInAt);
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'daily_limit_reached',
      rejectionLabel: 'Kuota masuk harian sudah digunakan',
      reasonTitle: 'Anda sudah berkunjung ke gym hari ini.',
      reasonAction: `Akses masuk gym hanya berlaku 1 kali dalam sehari (hari ini sudah Tap IN pukul ${todayInLabel}). Sampai jumpa kembali besok!`,
      member: matchedMember,
      todayVisitCheckedInAtLabel: todayInLabel,
    };
  }

  // Sequential lowest-numbered key allocation (1..40)
  const nextLocker = allocateLowestAvailableLocker(params.lockers);
  if (!nextLocker) {
    return {
      event: 'tap_in',
      status: 'rejected',
      reason: 'no_locker_available',
      rejectionLabel: 'Kunci loker sedang habis',
      reasonTitle: 'Kunci loker sedang habis (40/40 tidak tersedia).',
      reasonAction: 'Seluruh kunci loker sedang digunakan atau dalam perawatan. Hubungi petugas.',
      member: matchedMember,
    };
  }

  return {
    event: 'tap_in',
    status: 'success',
    reason: null,
    member: matchedMember,
    assignedLocker: nextLocker,
    assignedKeyNumber: nextLocker.keyNumber,
  };
}

export interface LockerInventorySummary {
  total: number;
  available: number;
  assigned: number;
  inUse: number;
  returnPending: number;
  maintenance: number;
  lostKey: number;
  usedCount: number;
  usedPct: number;
}

export function computeLockerInventorySummary(lockers: LockerRecord[]): LockerInventorySummary {
  const total = lockers.length || TOTAL_LOCKER_KEYS;
  const available = lockers.filter((l) => l.status === 'available').length;
  const assigned = lockers.filter((l) => l.status === 'assigned').length;
  const inUse = lockers.filter((l) => l.status === 'in_use').length;
  const returnPending = lockers.filter((l) => l.status === 'return_pending').length;
  const maintenance = lockers.filter((l) => l.status === 'maintenance').length;
  const lostKey = lockers.filter((l) => l.status === 'lost_key').length;
  const usedCount = assigned + inUse;
  const usedPct = total > 0 ? Math.round(((total - available) / total) * 100) : 0;
  return {
    total,
    available,
    assigned,
    inUse,
    returnPending,
    maintenance,
    lostKey,
    usedCount,
    usedPct,
  };
}

export interface AdminDashboardStats {
  totalRegisteredMembers: number;
  membersInsideGym: number;
  membersExitedGym: number;
  totalLockers: number;
  availableLockers: number;
  inUseLockers: number;
  returnPendingLockers: number;
  maintenanceLockers: number;
}

export function computeAdminDashboardStats(
  members: MemberRecord[],
  sessions: CheckInSession[],
  lockers: LockerRecord[],
  nowMs = Date.now()
): AdminDashboardStats {
  const todayWib = getWibDateKey(nowMs);
  const membersInsideGym = sessions.filter((s) => isSessionOpen(s.status)).length;
  const membersExitedGym = sessions.filter(
    (s) =>
      (s.status === 'completed' || s.status === 'auto_closed') &&
      (!todayWib || getWibDateKey(s.checkOutAt ?? s.checkedInAt) === todayWib)
  ).length;
  const inv = computeLockerInventorySummary(lockers);
  return {
    totalRegisteredMembers: members.length,
    membersInsideGym,
    membersExitedGym,
    totalLockers: inv.total,
    availableLockers: inv.available,
    inUseLockers: inv.inUse + inv.assigned,
    returnPendingLockers: inv.returnPending,
    maintenanceLockers: inv.maintenance,
  };
}

export function computeMemberFineStatus(
  memberId: string,
  fines: FineRecord[]
): 'none' | 'unpaid' {
  return fines.some((f) => f.memberId === memberId && f.status === 'unpaid')
    ? 'unpaid'
    : 'none';
}

export const KIOSK_AUTO_RESET_SECONDS = 8;

export function getGymKioskAutoResetSeconds(
  state: KioskState,
  _direction?: 'tap_in' | 'tap_out'
): number {
  if (state === 'ignored_duplicate') return 4;
  return 8;
}

export function isKioskAutoResetState(state: KioskState): boolean {
  return state !== 'idle' && state !== 'processing';
}
