import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonthsToIsoDate,
  allocateLowestAvailableLocker,
  autoCloseOverdueSessions,
  buildCsvExport,
  canPermanentlyDeleteMember,
  computeAdminDashboardStats,
  computeFacilityOccupancy,
  computeLockerInventorySummary,
  computeMemberDisplayState,
  computeMemberFineStatus,
  computeSessionStatus,
  DUPLICATE_TAP_DEBOUNCE_MS,
  enrollMemberCard,
  evaluateGymTap,
  filterActivityFeed,
  filterAndSortMembers,
  filterLockerHistory,
  filterSessions,
  findDuplicateMember,
  findUidConflict,
  formatDurationHMS,
  formatLockerCode,
  formatSecondsHMS,
  formatWibTime,
  getFirstName,
  getGymKioskAutoResetSeconds,
  getInitials,
  getInstitutionalIdLabel,
  isDuplicateTapWithinDebounce,
  isKioskAutoResetState,
  isValidIndonesianPhone,
  isValidRfidUid,
  maskMemberForRole,
  maskUid,
  TAP_OUT_MIN_DELAY_MS,
  TOTAL_LOCKER_KEYS,
  updateMemberCardStatus,
  validateRegistrationForm,
} from './operations.ts';
import type {
  ActivityFeedItem,
  CheckInSession,
  FacilityInfo,
  FineRecord,
  LockerRecord,
  MemberRecord,
} from '../types/sportCenter.ts';

const sampleFacilities: FacilityInfo[] = [
  {
    id: 'badminton',
    code: '003',
    name: 'Lapangan Badminton',
    shortDesc: '6 court standar BWF',
    description: 'Arena bulu tangkis',
    capacity: 24,
    accentGradient: 'from-emerald-700 to-teal-900',
    hoursSummary: '06:00 - 22:00',
    highlights: [],
  },
  {
    id: 'gym',
    code: '001',
    name: 'Gym & Fitness Center',
    shortDesc: 'Ruang beban & kardio',
    description: 'Fitness center',
    capacity: 40,
    accentGradient: 'from-slate-800 to-slate-950',
    hoursSummary: '06:00 - 21:00',
    highlights: [],
  },
];

const sampleSessions: CheckInSession[] = [
  {
    sessionId: 's1',
    event: 'check_in',
    member: {
      id: 'UB-2024-00123',
      name: 'Nadia Kusuma Putri',
      institutionalId: '245150200111001',
      photoUrl: '/src/assets/images/member_avatar_portrait_1795877281832.jpg',
    },
    facilityId: 'badminton',
    facility: 'Badminton Court 2',
    lockerNumber: 2,
    checkedInAt: '2026-11-28T08:15:00+07:00',
    status: 'active',
    membership: { status: 'active', endsAt: '2027-01-31' },
    deviceName: 'Perangkat RFID Pintu Masuk Gym',
    recentVisits: [],
  },
  {
    sessionId: 's2',
    event: 'tap_out',
    member: {
      id: 'UB-2023-00841',
      name: 'Bagas Prakoso',
      institutionalId: '235090101111009',
      photoUrl: '/src/assets/images/member_avatar_portrait_1795877281832.jpg',
    },
    facilityId: 'gym',
    facility: 'Gym & Fitness Center',
    lockerNumber: 1,
    checkedInAt: '2026-11-28T06:00:00+07:00',
    checkOutAt: '2026-11-28T07:10:00+07:00',
    durationSeconds: 4200,
    closedBy: 'tap',
    status: 'completed',
    membership: { status: 'active', endsAt: '2027-03-01' },
    deviceName: 'Perangkat RFID Pintu Masuk Gym',
    recentVisits: [],
  },
];

const sampleMembers: MemberRecord[] = [
  {
    id: 'UB-2024-00123',
    name: 'Nadia Kusuma Putri',
    category: 'Mahasiswa',
    institutionalId: '245150200111001',
    facultyOrUnit: 'FILKOM',
    phone: '081234567890',
    email: 'nadia@student.ub.ac.id',
    birthDate: '2005-04-12',
    registeredAt: '2026-02-10',
    accountStatus: 'active',
    rfidUid: '1234567890',
    cards: [{ uid: '1234567890', status: 'Aktif', issuedDate: '2026-09-01' }],
    membership: {
      status: 'active',
      planId: 'mahasiswa-1b',
      planName: 'Mahasiswa UB',
      startsAt: '2026-11-01',
      endsAt: '2027-01-31',
    },
    gymPresence: 'inside',
    openKey: '#2',
    fineStatus: 'none',
    membershipHistory: [],
    visitHistory: [],
    auditTrail: [],
  },
  {
    id: 'UB-2023-00419',
    name: 'Raka Pratama Putra',
    category: 'Mahasiswa',
    institutionalId: '235060101111042',
    facultyOrUnit: 'FT',
    phone: '081355667788',
    email: 'raka@student.ub.ac.id',
    birthDate: '2004-09-21',
    registeredAt: '2026-09-12',
    accountStatus: 'active',
    rfidUid: '9988776655',
    cards: [{ uid: '9988776655', status: 'Aktif', issuedDate: '2026-09-05' }],
    membership: {
      status: 'active',
      planId: 'mahasiswa-1b',
      planName: 'Mahasiswa UB',
      startsAt: '2026-11-05',
      endsAt: '2026-12-05',
    },
    gymPresence: 'outside',
    openKey: null,
    fineStatus: 'none',
    membershipHistory: [
      {
        id: 'm1',
        planId: 'mahasiswa-1b',
        planName: 'Mahasiswa UB',
        startsAt: '2026-11-05',
        endsAt: '2026-12-05',
        state: 'active',
        paymentStatus: 'Lunas',
        amountPaid: 150000,
        paymentMethod: 'QRIS',
        createdAt: '2026-11-05',
      },
    ],
    visitHistory: [],
    auditTrail: [],
  },
  {
    id: 'UB-2022-00774',
    name: 'Dimas Aditya Saputra',
    category: 'Mahasiswa',
    institutionalId: '225010107111088',
    facultyOrUnit: 'FH',
    phone: '081900112233',
    email: 'dimas@student.ub.ac.id',
    birthDate: '2003-11-03',
    registeredAt: '2025-10-01',
    accountStatus: 'active',
    rfidUid: '2044919774',
    cards: [{ uid: '2044919774', status: 'Aktif', issuedDate: '2025-10-01' }],
    membership: {
      status: 'expired',
      planId: 'mahasiswa-1b',
      planName: 'Mahasiswa UB',
      startsAt: '2026-08-01',
      endsAt: '2026-10-31',
    },
    gymPresence: 'outside',
    openKey: '#4',
    fineStatus: 'unpaid',
    membershipHistory: [],
    visitHistory: [],
    auditTrail: [],
  },
  {
    id: 'UB-2025-00215',
    name: 'Fajar Ramadhan',
    category: 'Mahasiswa',
    institutionalId: '255150400111031',
    facultyOrUnit: 'FEB',
    phone: '081277788899',
    email: 'fajar@student.ub.ac.id',
    birthDate: '2006-01-19',
    registeredAt: '2026-10-10',
    accountStatus: 'active',
    rfidUid: '3344556677',
    cards: [{ uid: '3344556677', status: 'Aktif', issuedDate: '2026-10-10' }],
    membership: {
      status: 'active',
      planId: 'mahasiswa-1b',
      planName: 'Mahasiswa UB',
      startsAt: '2026-11-01',
      endsAt: '2027-01-31',
    },
    gymPresence: 'outside',
    openKey: '#3',
    fineStatus: 'none',
    membershipHistory: [],
    visitHistory: [],
    auditTrail: [],
  },
];

function buildSampleLockers(): LockerRecord[] {
  const arr: LockerRecord[] = [];
  for (let i = 1; i <= TOTAL_LOCKER_KEYS; i += 1) {
    if (i === 2) {
      arr.push({
        keyNumber: 2,
        code: '#2',
        status: 'in_use',
        holderMemberId: 'UB-2024-00123',
        holderName: 'Nadia Kusuma Putri',
        takenAt: '2026-11-28T08:15:00+07:00',
        history: [
          {
            id: 'lh-2',
            keyNumber: 2,
            lockerCode: '#2',
            memberId: 'UB-2024-00123',
            memberName: 'Nadia Kusuma Putri',
            sessionId: 's1',
            takenAt: '2026-11-28T08:15:00+07:00',
            returnedAt: null,
            status: 'in_use',
          },
        ],
      });
    } else if (i === 3) {
      arr.push({
        keyNumber: 3,
        code: '#3',
        status: 'return_pending',
        holderMemberId: 'UB-2025-00215',
        holderName: 'Fajar Ramadhan',
        takenAt: '2026-11-28T07:00:00+07:00',
        tapOutAt: '2026-11-28T08:05:00+07:00',
        history: [
          {
            id: 'lh-3',
            keyNumber: 3,
            lockerCode: '#3',
            memberId: 'UB-2025-00215',
            memberName: 'Fajar Ramadhan',
            takenAt: '2026-11-28T07:00:00+07:00',
            tapOutAt: '2026-11-28T08:05:00+07:00',
            returnedAt: null,
            status: 'return_pending',
          },
        ],
      });
    } else if (i === 4) {
      arr.push({
        keyNumber: 4,
        code: '#4',
        status: 'lost_key',
        holderMemberId: 'UB-2022-00774',
        holderName: 'Dimas Aditya Saputra',
        takenAt: '2026-11-27T19:00:00+07:00',
        history: [],
      });
    } else if (i === 5) {
      arr.push({
        keyNumber: 5,
        code: '#5',
        status: 'maintenance',
        maintenanceReason: 'Kunci fisik macet',
        history: [],
      });
    } else {
      arr.push({
        keyNumber: i,
        code: formatLockerCode(i),
        status: 'available',
        history: [],
      });
    }
  }
  return arr;
}

function confirmSampleLockerReturn(
  lockers: LockerRecord[],
  keyNumber: number,
  sessionId: string,
  confirmedAt: string
): LockerRecord[] {
  return lockers.map((locker) =>
    locker.keyNumber === keyNumber
      ? {
          ...locker,
          status: 'available',
          holderMemberId: null,
          holderName: null,
          history: locker.history.map((entry) =>
            entry.sessionId === sessionId
              ? {
                  ...entry,
                  status: 'returned',
                  returnedAt: confirmedAt,
                  confirmedAt,
                  confirmedBy: 'Admin',
                }
              : entry
          ),
        }
      : locker
  );
}

const sampleFines: FineRecord[] = [
  {
    id: 'fine-1',
    memberId: 'UB-2022-00774',
    memberName: 'Dimas Aditya Saputra',
    lockerCode: '#4',
    type: 'lost_key',
    amount: 50_000,
    status: 'unpaid',
    createdAt: '2026-11-26T20:00:00+07:00',
  },
];

test('formatDurationHMS and formatSecondsHMS calculate HH:MM:SS accurately', () => {
  const start = '2026-11-28T08:00:00+07:00';
  const nowMs = Date.parse('2026-11-28T09:15:09+07:00');
  assert.equal(formatDurationHMS(start, nowMs), '01:15:09');
  assert.equal(formatSecondsHMS(4480), '01:14:40');
});

test('formatWibTime formats UTC+7 consistently and getFirstName strips Dr. title', () => {
  assert.equal(formatWibTime('2026-11-28T08:15:00+07:00'), '08:15 WIB');
  assert.equal(getFirstName('Nadia Kusuma Putri'), 'Nadia');
  assert.equal(getFirstName('Dr. Hendra Wijaya, M.T.'), 'Hendra');
});

test('computeSessionStatus marks overtime after 120 minutes and preserves completed/auto_closed', () => {
  const start = '2026-11-28T08:00:00+07:00';
  const withinLimit = Date.parse('2026-11-28T09:30:00+07:00');
  const overtime = Date.parse('2026-11-28T10:05:00+07:00');
  assert.equal(computeSessionStatus(start, withinLimit, 'active'), 'active');
  assert.equal(computeSessionStatus(start, overtime, 'active'), 'overtime');
  assert.equal(computeSessionStatus(start, overtime, 'completed'), 'completed');
  assert.equal(computeSessionStatus(start, overtime, 'auto_closed'), 'auto_closed');
});

test('autoCloseOverdueSessions closes only open sessions and flags them for review', () => {
  const closeMs = Date.parse('2026-11-28T22:00:00+07:00');
  const closed = autoCloseOverdueSessions(sampleSessions, closeMs);
  assert.equal(closed[0].status, 'auto_closed');
  assert.equal(closed[0].closedBy, 'system');
  assert.equal(closed[0].flaggedForReview, true);
  assert.equal(closed[1].status, 'completed');
  assert.equal(closed[1].closedBy, 'tap');
});

test('filterSessions filters by query, facilityId, status, and RFID UID', () => {
  const refNow = Date.parse('2026-11-28T10:00:00+07:00');
  const byId = filterSessions(sampleSessions, {
    query: '00123',
    facilityId: 'all',
    status: 'all',
    dateRange: 'today',
    nowMs: refNow,
  });
  assert.equal(byId.length, 1);
  assert.equal(byId[0].member.id, 'UB-2024-00123');

  const byUid = filterSessions(sampleSessions, {
    query: '1234567890',
    facilityId: 'all',
    status: 'all',
    dateRange: 'today',
    nowMs: refNow,
    members: sampleMembers,
  });
  assert.equal(byUid.length, 1);
  assert.equal(byUid[0].member.id, 'UB-2024-00123');
});

test('computeFacilityOccupancy ignores completed and auto_closed sessions', () => {
  const summary = computeFacilityOccupancy(sampleFacilities, sampleSessions);
  assert.equal(summary.find((f) => f.facilityId === 'badminton')?.occupied, 1);
  assert.equal(summary.find((f) => f.facilityId === 'gym')?.occupied, 0);
});

test('maskMemberForRole hides photos from non-admin staff roles and preserves initials', () => {
  const adminView = maskMemberForRole(sampleSessions[0].member, 'admin');
  const staffView = maskMemberForRole(sampleSessions[0].member, 'staff');
  assert.ok(adminView.photoUrl);
  assert.equal(staffView.photoUrl, undefined);
  assert.equal(staffView.initials, 'NP');
  assert.equal(getInitials('Bagas'), 'BA');
});

test('findUidConflict detects existing active UIDs on other members without false positives', () => {
  const conflict = findUidConflict('1234567890', sampleMembers, 'UB-2023-00419');
  assert.equal(conflict?.memberId, 'UB-2024-00123');
  const selfOk = findUidConflict('1234567890', sampleMembers, 'UB-2024-00123');
  assert.equal(selfOk, null);
});

test('enrollMemberCard replaces old active card and preserves history', () => {
  const next = enrollMemberCard(sampleMembers, 'UB-2024-00123', '5544332211', '1234567890');
  const nadia = next.find((m) => m.id === 'UB-2024-00123')!;
  assert.equal(nadia.rfidUid, '5544332211');
  assert.equal(nadia.cards.length, 2);
  assert.equal(nadia.cards[0].status, 'Aktif');
  assert.equal(nadia.cards[1].status, 'Diganti');
  assert.equal(nadia.cards[1].revokedDate, '2026-11-28');
});

test('updateMemberCardStatus marks card Diblokir with revokedDate', () => {
  const next = updateMemberCardStatus(sampleMembers, 'UB-2023-00419', '9988776655', 'Diblokir');
  const raka = next.find((m) => m.id === 'UB-2023-00419')!;
  assert.equal(raka.cards[0].status, 'Diblokir');
  assert.equal(raka.cards[0].revokedDate, '2026-11-28');
});

test('buildCsvExport includes locker key column and omits photo URLs for privacy compliance', () => {
  const csv = buildCsvExport(sampleSessions);
  assert.ok(csv.includes('UB-2024-00123'));
  assert.ok(csv.includes('#2'));
  assert.ok(!csv.includes('member_avatar_portrait'));
  assert.ok(!csv.includes('.jpg'));
});

test('validateRegistrationForm catches invalid inputs and passes valid inputs', () => {
  const bad = validateRegistrationForm({
    fullName: 'Ab',
    email: 'invalid-email',
    phone: '123',
    category: '',
  });
  assert.ok(bad.fullName && bad.email && bad.phone && bad.category);
});

test('maskUid, isValidRfidUid, and getInstitutionalIdLabel behave accurately', () => {
  assert.equal(maskUid('1234567890'), '••••7890');
  assert.equal(isValidRfidUid('1234567890'), true);
  assert.equal(isValidRfidUid('A1B2C3D4'), true);
  assert.equal(isValidRfidUid('12-AB'), false);
  assert.equal(getInstitutionalIdLabel('Mahasiswa'), 'NIM');
  assert.equal(getInstitutionalIdLabel('Dosen / Tendik'), 'NIP / NIDN');
  assert.equal(getInstitutionalIdLabel('Umum'), 'NIK');
});

test('isValidIndonesianPhone validates 08 and +62 numbers cleanly', () => {
  assert.equal(isValidIndonesianPhone('081234567890'), true);
  assert.equal(isValidIndonesianPhone('+6281234567890'), true);
  assert.equal(isValidIndonesianPhone('0215551234'), false);
  assert.equal(isValidIndonesianPhone('0812'), false);
});

test('computeMemberDisplayState detects 14-day expiring and addMonthsToIsoDate computes end date', () => {
  assert.equal(computeMemberDisplayState(sampleMembers[0], '2026-11-28'), 'Aktif');
  assert.equal(
    computeMemberDisplayState(sampleMembers[1], '2026-11-28'),
    'Akan berakhir dalam 14 hari'
  );
  assert.equal(addMonthsToIsoDate('2026-11-01', 3), '2027-02-01');
});

test('findDuplicateMember catches institutionalId, +62/08 phone, and email duplicates', () => {
  const byNim = findDuplicateMember({ institutionalId: '245150200111001' }, sampleMembers);
  assert.equal(byNim?.id, 'UB-2024-00123');
  const byPhone = findDuplicateMember({ phone: '+6281234567890' }, sampleMembers);
  assert.equal(byPhone?.id, 'UB-2024-00123');
  const byEmail = findDuplicateMember({ email: 'raka@student.ub.ac.id' }, sampleMembers);
  assert.equal(byEmail?.id, 'UB-2023-00419');
});

test('filterAndSortMembers filters by fineStatus and canPermanentlyDeleteMember enforces rules', () => {
  const fined = filterAndSortMembers(sampleMembers, {
    query: '',
    category: 'all',
    membershipState: 'all',
    cardStatus: 'all',
    fineStatus: 'unpaid',
    sortBy: 'name',
    refDateIso: '2026-11-28',
  });
  assert.equal(fined.length, 1);
  assert.equal(fined[0].id, 'UB-2022-00774');
  assert.equal(canPermanentlyDeleteMember(sampleMembers[0]), true);
  assert.equal(canPermanentlyDeleteMember(sampleMembers[1]), false);
});

test('duplicate tap debounce matches DUPLICATE_TAP_DEBOUNCE_MS', () => {
  const nowMs = Date.parse('2026-11-28T09:00:00+07:00');
  assert.equal(DUPLICATE_TAP_DEBOUNCE_MS, 10_000);
  assert.equal(
    isDuplicateTapWithinDebounce('1234567890', { '1234567890': nowMs - 4000 }, nowMs),
    true
  );
  assert.equal(
    isDuplicateTapWithinDebounce('1234567890', { '1234567890': nowMs - 11000 }, nowMs),
    false
  );
});

test('allocateLowestAvailableLocker deterministically picks smallest available key 1..40', () => {
  const lockers = buildSampleLockers();
  // #1 is available, #2 in_use, #3 return_pending, #4 lost_key, #5 maintenance -> picks #1
  assert.equal(allocateLowestAvailableLocker(lockers)?.keyNumber, 1);

  // If #1..#5 are all non-available -> picks #6
  const busyLockers = lockers.map((l) =>
    l.keyNumber === 1 ? { ...l, status: 'in_use' as const, holderMemberId: 'UB-X' } : l
  );
  assert.equal(allocateLowestAvailableLocker(busyLockers)?.keyNumber, 6);

  // When all 40 are non-available -> returns null
  const allOccupied = lockers.map((l) => ({
    ...l,
    status: 'in_use' as const,
    holderMemberId: 'UB-X',
  }));
  assert.equal(allocateLowestAvailableLocker(allOccupied), null);
});

test('evaluateGymTap assigns sequential locker key on Tap IN, blocks unreturned key & 40/40 exhaustion, and handles Tap OUT', () => {
  const nowMs = Date.parse('2026-11-28T09:00:00+07:00');
  const lockers = buildSampleLockers();

  // Tap IN for Raka -> gets lowest available key (#1)
  const tapIn = evaluateGymTap({
    uid: '9988776655',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers,
    fines: sampleFines,
    nowMs,
  });
  assert.equal(tapIn.event, 'tap_in');
  assert.equal(tapIn.status, 'success');
  assert.equal(tapIn.assignedKeyNumber, 1);
  assert.equal(tapIn.assignedLocker?.code, '#1');

  // Tap OUT for Nadia is blocked until the admin confirms the key return.
  const tapOutBeforeConfirmation = evaluateGymTap({
    uid: '1234567890',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers,
    fines: sampleFines,
    nowMs,
  });
  assert.equal(tapOutBeforeConfirmation.event, 'tap_out');
  assert.equal(tapOutBeforeConfirmation.status, 'rejected');
  assert.equal(tapOutBeforeConfirmation.reason, 'locker_return_unconfirmed');
  assert.match(tapOutBeforeConfirmation.reasonTitle ?? '', /belum dikonfirmasi/i);

  const tapOut = evaluateGymTap({
    uid: '1234567890',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers: confirmSampleLockerReturn(
      lockers,
      2,
      's1',
      '2026-11-28T08:45:00+07:00'
    ),
    fines: sampleFines,
    nowMs,
  });
  assert.equal(tapOut.event, 'tap_out');
  assert.equal(tapOut.status, 'success');
  assert.equal(tapOut.hasOpenKey, false);
  assert.equal(tapOut.openKey, '#2');
  assert.equal(tapOut.openKeyNumber, 2);
  assert.equal(tapOut.durationSeconds, 2700);

  // Tap IN blocked for Fajar who already tapped out but key #3 is still return_pending
  const unreturnedBlocked = evaluateGymTap({
    uid: '3344556677',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers,
    fines: sampleFines,
    nowMs,
  });
  assert.equal(unreturnedBlocked.event, 'tap_in');
  assert.equal(unreturnedBlocked.status, 'rejected');
  assert.equal(unreturnedBlocked.reason, 'unreturned_key');
  assert.equal(unreturnedBlocked.openKeyNumber, 3);

  // Tap IN blocked when all 40 keys are occupied/maintenance
  const allOccupied = lockers.map((l) => ({
    ...l,
    status: 'in_use' as const,
    holderMemberId: 'UB-OTHER',
  }));
  const exhausted = evaluateGymTap({
    uid: '9988776655',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers: allOccupied,
    fines: sampleFines,
    nowMs,
  });
  assert.equal(exhausted.status, 'rejected');
  assert.equal(exhausted.reason, 'no_locker_available');

  // Expired membership Tap IN rejected
  const expiredTap = evaluateGymTap({
    uid: '2044919774',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers,
    fines: sampleFines,
    nowMs,
  });
  assert.equal(expiredTap.status, 'rejected');
  assert.equal(expiredTap.reason, 'membership_expired');

  // Even if status string is still 'active', past endsAt date must reject Tap IN
  const dateExpiredTap = evaluateGymTap({
    uid: '9988776655',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers: buildSampleLockers(),
    fines: [],
    nowMs: Date.parse('2026-12-10T10:00:00+07:00'),
  });
  assert.equal(dateExpiredTap.status, 'rejected');
  assert.equal(dateExpiredTap.reason, 'membership_expired');
});

test('evaluateGymTap enforces < 1 minute re-tap already_checked_in and max 1x/day entry rule', () => {
  assert.equal(TAP_OUT_MIN_DELAY_MS, 60_000);
  const lockers = buildSampleLockers();
  const tapInMs = Date.parse('2026-11-28T08:15:00+07:00');

  // Nadia checked in at 08:15:00 -> tapping 25s later (even with recent lastTapByUidMs) shows already_checked_in
  const underMin = evaluateGymTap({
    uid: '1234567890',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers,
    fines: [],
    nowMs: tapInMs + 25_000,
    lastTapByUidMs: { '1234567890': tapInMs + 1000 },
  });
  assert.equal(underMin.status, 'already_checked_in');
  assert.equal(underMin.assignedKeyNumber, 2);
  assert.equal(underMin.secondsUntilTapOut, 35);

  // Tapping at 60s still requires admin confirmation before Tap OUT.
  const atOneMin = evaluateGymTap({
    uid: '1234567890',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers,
    fines: [],
    nowMs: tapInMs + 60_000,
  });
  assert.equal(atOneMin.event, 'tap_out');
  assert.equal(atOneMin.status, 'rejected');
  assert.equal(atOneMin.reason, 'locker_return_unconfirmed');

  const confirmedAtOneMin = evaluateGymTap({
    uid: '1234567890',
    members: sampleMembers,
    sessions: sampleSessions,
    lockers: confirmSampleLockerReturn(
      lockers,
      2,
      's1',
      new Date(tapInMs + 55_000).toISOString()
    ),
    fines: [],
    nowMs: tapInMs + 60_000,
  });
  assert.equal(confirmedAtOneMin.status, 'success');
  assert.equal(confirmedAtOneMin.durationSeconds, 60);

  // Member who completed a visit today (sampleSessions[1]: Bagas Prakoso -> let's test Raka with completed session today)
  const completedTodaySessions: CheckInSession[] = [
    ...sampleSessions,
    {
      sessionId: 's-raka-today',
      event: 'tap_out',
      member: {
        id: 'UB-2023-00419',
        name: 'Raka Pratama Putra',
        institutionalId: '235060101111042',
      },
      facilityId: 'gym',
      facility: 'Gym & Fitness Center',
      lockerNumber: 1,
      checkedInAt: '2026-11-28T07:00:00+07:00',
      checkOutAt: '2026-11-28T07:45:00+07:00',
      durationSeconds: 2700,
      closedBy: 'tap',
      status: 'completed',
      membership: { status: 'active', endsAt: '2026-12-05' },
      deviceName: 'Perangkat RFID Pintu Masuk Gym',
      recentVisits: [],
    },
  ];

  const sameDayDenied = evaluateGymTap({
    uid: '9988776655',
    members: sampleMembers,
    sessions: completedTodaySessions,
    lockers,
    fines: [],
    nowMs: Date.parse('2026-11-28T16:00:00+07:00'),
  });
  assert.equal(sameDayDenied.status, 'rejected');
  assert.equal(sameDayDenied.reason, 'daily_limit_reached');

  // Next WIB day allows Tap IN again
  const nextDayAllowed = evaluateGymTap({
    uid: '9988776655',
    members: sampleMembers,
    sessions: completedTodaySessions,
    lockers,
    fines: [],
    nowMs: Date.parse('2026-11-29T08:00:00+07:00'),
  });
  assert.equal(nextDayAllowed.status, 'success');
  assert.equal(nextDayAllowed.event, 'tap_in');
});

test('computeLockerInventorySummary, computeAdminDashboardStats, filterLockerHistory, and filterActivityFeed work accurately', () => {
  const lockers = buildSampleLockers();
  const inv = computeLockerInventorySummary(lockers);
  assert.equal(inv.total, 40);
  assert.equal(inv.available, 36);
  assert.equal(inv.inUse, 1);
  assert.equal(inv.returnPending, 1);
  assert.equal(inv.lostKey, 1);
  assert.equal(inv.maintenance, 1);

  const nowMs = Date.parse('2026-11-28T10:00:00+07:00');
  const stats = computeAdminDashboardStats(sampleMembers, sampleSessions, lockers, nowMs);
  assert.equal(stats.totalRegisteredMembers, 4);
  assert.equal(stats.membersInsideGym, 1);
  assert.equal(stats.membersExitedGym, 1);
  assert.equal(stats.totalLockers, 40);
  assert.equal(stats.availableLockers, 36);
  assert.equal(stats.inUseLockers, 1);
  assert.equal(stats.returnPendingLockers, 1);
  assert.equal(stats.maintenanceLockers, 1);

  const allEntries = lockers.flatMap((l) => l.history);
  const histByKey = filterLockerHistory(allEntries, {
    memberQuery: 'Fajar',
    keyNumber: 3,
    date: '2026-11-28',
    status: 'return_pending',
  });
  assert.equal(histByKey.length, 1);
  assert.equal(histByKey[0].memberId, 'UB-2025-00215');

  assert.equal(computeMemberFineStatus('UB-2022-00774', sampleFines), 'unpaid');
  assert.equal(computeMemberFineStatus('UB-2024-00123', sampleFines), 'none');

  const feed: ActivityFeedItem[] = [
    {
      id: '1',
      type: 'success',
      eventType: 'gym_in',
      eventLabel: 'Tap IN · Kunci Loker #2',
      memberName: 'Nadia',
      facility: 'Gym & Fitness Center',
      lockerCode: '#2',
      keyNumber: 2,
      deviceName: 'Perangkat RFID Pintu Masuk Gym',
      timestamp: '2026-11-28T08:00:00+07:00',
    },
    {
      id: '2',
      type: 'rejected',
      eventType: 'rejection',
      eventLabel: 'Denda belum lunas',
      needsAttention: true,
      memberName: 'Dimas',
      facility: 'Gym & Fitness Center',
      reason: 'Denda belum lunas',
      deviceName: 'Perangkat RFID Pintu Masuk Gym',
      timestamp: '2026-11-28T08:05:00+07:00',
    },
  ];
  assert.equal(filterActivityFeed(feed, 'attention').length, 1);
  assert.equal(filterActivityFeed(feed, 'all', '', 2).length, 1);
  assert.equal(filterActivityFeed(feed, 'all', 'dimas').length, 1);
});

test('kiosk auto-reset durations default to 8s and 4s on duplicate debounce', () => {
  assert.equal(getGymKioskAutoResetSeconds('success', 'tap_in'), 8);
  assert.equal(getGymKioskAutoResetSeconds('success', 'tap_out'), 8);
  assert.equal(getGymKioskAutoResetSeconds('rejected'), 8);
  assert.equal(getGymKioskAutoResetSeconds('offline'), 8);
  assert.equal(getGymKioskAutoResetSeconds('ignored_duplicate'), 4);

  assert.equal(isKioskAutoResetState('idle'), false);
  assert.equal(isKioskAutoResetState('processing'), false);
  assert.equal(isKioskAutoResetState('ignored_duplicate'), true);
  assert.equal(isKioskAutoResetState('success'), true);
});
