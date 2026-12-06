export type SurfaceMode =
  | 'public'
  | 'admin'
  | 'wizard'
  | 'kiosk'
  | 'devices'
  | 'deliverables';

export type UserRole = 'admin' | 'staff';

export type SessionStatus = 'active' | 'overtime' | 'completed' | 'auto_closed';

export type MembershipStatus = 'active' | 'expired' | 'pending' | 'cancelled';

export type MemberAccountStatus = 'active' | 'inactive';

export type PhotoStatus = 'captured' | 'not_required';

export type MemberCategory = 'Mahasiswa' | 'Dosen / Tendik' | 'Umum';

export type CardStatus = 'Aktif' | 'Diblokir' | 'Hilang' | 'Diganti';

export type PaymentStatus = 'Lunas' | 'Belum dibayar' | 'Dibayar sebagian';

export type RejectionReason =
  | 'Kartu tidak terdaftar'
  | 'Kartu diblokir'
  | 'Membership berakhir'
  | 'Membership belum aktif'
  | 'Membership tidak aktif'
  | 'Anggota nonaktif'
  | 'Denda belum lunas'
  | 'Kunci loker sedang habis'
  | 'Kunci sebelumnya belum dikembalikan'
  | 'Kuota masuk harian sudah digunakan';

export type LockerStatus =
  | 'available'
  | 'assigned'
  | 'in_use'
  | 'return_pending'
  | 'maintenance'
  | 'lost_key';

export type LockerAssignmentStatus =
  | 'assigned'
  | 'in_use'
  | 'return_pending'
  | 'returned'
  | 'lost'
  | 'corrected';

export type FineStatus = 'unpaid' | 'paid' | 'waived' | 'cancelled';

export interface LockerHistoryEntry {
  id: string;
  keyNumber: number; // 1..40
  lockerCode: string; // e.g. "#1"
  memberId: string;
  memberInstitutionalId?: string;
  memberName: string;
  sessionId?: string | null;
  takenAt: string; // ISO
  tapOutAt?: string | null; // ISO or null
  durationSeconds?: number | null;
  returnedAt: string | null; // ISO or null
  confirmedAt?: string | null; // ISO or null
  confirmedBy?: string | null;
  status: LockerAssignmentStatus;
  note?: string;
}

export interface LockerRecord {
  keyNumber: number; // 1..40
  code: string; // "#1" .. "#40"
  status: LockerStatus;
  holderMemberId?: string | null;
  holderInstitutionalId?: string | null;
  holderName?: string | null;
  holderPhotoUrl?: string;
  sessionId?: string | null;
  takenAt?: string | null; // ISO
  tapOutAt?: string | null; // ISO
  maintenanceReason?: string | null;
  history: LockerHistoryEntry[];
}

export interface FineRecord {
  id: string;
  memberId: string;
  memberName: string;
  lockerCode: string;
  type: 'lost_key';
  amount: number;
  status: FineStatus;
  reason?: string | null;
  createdAt: string; // ISO
  updatedAt?: string;
  updatedBy?: string;
}

export interface RfidCardRecord {
  uid: string;
  status: CardStatus;
  issuedDate: string; // YYYY-MM-DD
  revokedDate?: string; // YYYY-MM-DD
  reason?: string;
}

export interface MembershipHistoryRecord {
  id: string;
  planId: string;
  planName: string;
  startsAt: string; // YYYY-MM-DD
  endsAt: string; // YYYY-MM-DD
  state: MembershipStatus;
  paymentStatus: PaymentStatus;
  amountPaid: number;
  paymentMethod: string;
  createdAt: string;
}

export interface MemberAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
}

export interface VisitHistoryItem {
  id: string;
  facility: string;
  checkedInAt: string; // ISO
  checkOutAt?: string | null; // ISO
  durationMinutes: number;
  lockerNumber?: number | null;
  deviceName: string;
  status?: SessionStatus;
}

export interface MemberRecord {
  id: string; // e.g. "UB-2024-00123"
  name: string;
  photoUrl?: string;
  photoConsentAt?: string;
  category: MemberCategory;
  institutionalId: string; // NIM, NIP/NIDN, or NIK
  institutionalIdApproved?: boolean;
  facultyOrUnit: string;
  phone: string;
  email?: string;
  birthDate: string; // YYYY-MM-DD
  gender?: 'Laki-laki' | 'Perempuan' | '';
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  registeredAt: string; // YYYY-MM-DD
  accountStatus: MemberAccountStatus;
  rfidUid: string;
  cards: RfidCardRecord[];
  membership: {
    status: MembershipStatus;
    planId: string;
    planName: string;
    startsAt: string; // YYYY-MM-DD
    endsAt: string; // YYYY-MM-DD
  };
  gymPresence?: 'inside' | 'outside';
  openKey?: string | null; // e.g. "#6"
  fineStatus?: 'none' | 'unpaid';
  membershipHistory: MembershipHistoryRecord[];
  visitHistory: VisitHistoryItem[];
  lockerHistory?: LockerHistoryEntry[];
  auditTrail: MemberAuditEntry[];
  updatedAt?: number;
  updatedBy?: string;
}

export interface CheckInSession {
  sessionId: string;
  event: 'check_in' | 'tap_out';
  member: {
    id: string;
    name: string;
    institutionalId?: string;
    photoUrl?: string;
  };
  facilityId: string;
  facility: string;
  lockerNumber?: number | null;
  checkedInAt: string; // ISO string
  checkOutAt?: string | null;
  durationSeconds?: number;
  status: SessionStatus;
  closedBy?: 'tap' | 'staff' | 'system' | null;
  closedReason?: string;
  flaggedForReview?: boolean;
  flagNote?: string;
  membership: {
    status: MembershipStatus;
    endsAt: string;
  };
  deviceName: string;
  recentVisits: VisitHistoryItem[];
  isNewArrival?: boolean;
}

export type ActivityEventType =
  | 'gym_in'
  | 'gym_out'
  | 'locker_return_confirmed'
  | 'locker_correction'
  | 'admin_action'
  | 'rejection';

export interface ActivityFeedItem {
  id: string;
  type: 'success' | 'rejected' | 'warning';
  eventType: ActivityEventType;
  eventLabel: string;
  needsAttention?: boolean;
  memberName: string;
  memberId?: string;
  facility: string;
  lockerCode?: string;
  keyNumber?: number | null;
  reason?: RejectionReason | string;
  actor?: string;
  deviceName: string;
  errorCode?: string;
  timestamp: string; // ISO string
}

export interface FacilityInfo {
  id: string;
  code: string; // e.g. "001"
  name: string;
  shortDesc: string;
  description: string;
  capacity: number;
  imageUrl?: string;
  accentGradient: string;
  hoursSummary: string;
  highlights: string[];
}

export interface OperatingHour {
  dayIndex: number; // 0 = Minggu, 1 = Senin ... 6 = Sabtu
  dayName: string;
  openTime: string;
  closeTime: string;
  notes: string;
}

export interface MembershipPackage {
  id: string;
  name: string;
  audience: string;
  eligibleCategories: MemberCategory[];
  duration: string;
  durationMonths: number;
  priceAmount: number;
  priceDisplay: string;
  recommended?: boolean;
  active: boolean;
  benefits: string[];
  ctaLabel: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Fasilitas' | 'Event' | 'Komunitas';
  caption: string;
  date: string;
  imageUrl?: string;
  aspect: 'tall' | 'wide' | 'square';
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export type RfidDeviceType = 'Gym Entrance' | 'Enrollment Reader';

export interface RfidDevice {
  id: string;
  name: string;
  location: string;
  type: RfidDeviceType;
  status: 'online' | 'offline' | 'disabled';
  lastHeartbeat: string;
  lastErrorCode?: string;
  scansToday: number;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'Aktif' | 'Nonaktif';
  lastActive: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export type DashboardConnectionState = 'live' | 'reconnecting' | 'offline';

export type DashboardViewState = 'populated' | 'loading' | 'empty' | 'error' | 'partial';

export type AdminNavSection =
  | 'dashboard'
  | 'anggota'
  | 'registrasi'
  | 'membership'
  | 'kartu-rfid'
  | 'loker'
  | 'denda'
  | 'absensi'
  | 'laporan'
  | 'perangkat'
  | 'pengaturan'
  | 'pengguna'
  | 'audit-log';

export type EnrollmentStatus =
  | 'waiting'
  | 'captured'
  | 'invalid_format'
  | 'conflict'
  | 'expired'
  | 'saved'
  | 'error';

export interface EnrollmentSession {
  sessionId: string;
  memberId: string;
  status: EnrollmentStatus;
  expiresInSeconds: number;
  capturedUid: string | null;
  conflictWith: { memberId: string; memberName: string } | null;
  replaceCardUid?: string | null;
  errorMessage?: string;
}

export type KioskState =
  | 'idle'
  | 'processing'
  | 'success'
  | 'already_checked_in'
  | 'rejected'
  | 'ignored_duplicate'
  | 'error'
  | 'offline';

export interface KioskPayload {
  direction?: 'tap_in' | 'tap_out';
  memberName?: string;
  memberFirstName?: string;
  memberId?: string;
  memberInstitutionalId?: string;
  memberCategory?: MemberCategory;
  photoUrl?: string;
  checkedInAtLabel?: string;
  checkedOutAtLabel?: string;
  durationHms?: string;
  secondsUntilTapOut?: number;
  elapsedSeconds?: number;
  todayVisitCheckedInAtLabel?: string;
  assignedKeyNumber?: number | null;
  assignedLockerCode?: string | null;
  hasOpenKey?: boolean;
  openKey?: string | null;
  openKeyNumber?: number | null;
  flaggedBlockedCard?: boolean;
  membershipStatusLabel?: string;
  membershipEndsAtLabel?: string;
  facility?: string;
  reasonTitle?: string;
  reasonAction?: string;
  errorCode?: string;
}

export interface RegistrationWizardDraft {
  step: number;
  category: MemberCategory | '';
  fullName: string;
  institutionalId: string;
  facultyOrUnit: string;
  phone: string;
  email: string;
  birthDate: string;
  gender: 'Laki-laki' | 'Perempuan' | '';
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  photoUrl: string;
  photoConsent: boolean;
  planId: string;
  startsAt: string;
  paymentStatus: PaymentStatus;
  amountPaid: string;
  paymentMethod: string;
  enrolledCardUid: string | null;
  cardSkipped: boolean;
  duplicateConfirmedDifferent: boolean;
  savedAt: string;
}
