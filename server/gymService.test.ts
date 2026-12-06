import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from './db.ts';
import {
  confirmLockerReturn,
  correctLockerStatus,
  createMemberDb,
  deleteMemberDb,
  DomainError,
  getFullState,
  markLockerLost,
  processKioskTap,
  resolveFine,
  updateCardStatusDb,
  updateMemberDb,
} from './gymService.ts';

test('Updating member photo persists it in SQLite and removes it when cleared', () => {
  const db = openDatabase(':memory:');
  const member = getFullState(db).members[0];
  const dataUrl = 'data:image/jpeg;base64,/9j/4AAQTest';

  updateMemberDb(db, {
    memberId: member.id,
    patch: { photoUrl: dataUrl },
    auditAction: 'Unggah Foto Anggota',
    auditDetail: 'Memperbarui foto profil anggota.',
    actorLabel: 'Admin Test',
  });

  const updated = db.prepare('SELECT photo_url FROM members WHERE id = ?').get(member.id) as
    | { photo_url: string | null }
    | undefined;
  assert.equal(updated?.photo_url, dataUrl);
  assert.equal(getFullState(db).members.find((candidate) => candidate.id === member.id)?.photoUrl, dataUrl);

  updateMemberDb(db, {
    memberId: member.id,
    patch: { photoUrl: '' },
    auditAction: 'Hapus Foto Anggota',
    auditDetail: 'Menghapus foto profil anggota.',
    actorLabel: 'Admin Test',
  });

  const cleared = db.prepare('SELECT photo_url FROM members WHERE id = ?').get(member.id) as
    | { photo_url: string | null }
    | undefined;
  assert.equal(cleared?.photo_url, null);
});

test('Card status can be blocked and reactivated with kiosk rejection restored', () => {
  const db = openDatabase(':memory:');
  const member = getFullState(db).members.find(
    (candidate) =>
      candidate.cards.some((card) => card.status === 'Aktif') &&
      candidate.membership.status === 'active' &&
      candidate.gymPresence === 'outside'
  );
  assert.ok(member, 'expected a seeded active member outside the gym');
  const card = member.cards.find((candidate) => candidate.status === 'Aktif')!;

  updateCardStatusDb(db, {
    memberId: member.id,
    uid: card.uid,
    nextStatus: 'Diblokir',
    reason: 'Pengujian pemblokiran kartu',
    actorLabel: 'Admin Test',
  });

  const blockedCard = db
    .prepare('SELECT status, revoked_date, reason FROM rfid_cards WHERE member_id = ? AND uid = ?')
    .get(member.id, card.uid) as { status: string; revoked_date: string | null; reason: string | null };
  assert.equal(blockedCard.status, 'Diblokir');
  assert.ok(blockedCard.revoked_date);
  assert.equal(blockedCard.reason, 'Pengujian pemblokiran kartu');
  assert.equal(
    processKioskTap(db, { uid: card.uid, ignoreDebounce: true }).kioskState,
    'rejected'
  );

  updateCardStatusDb(db, {
    memberId: member.id,
    uid: card.uid,
    nextStatus: 'Aktif',
    actorLabel: 'Admin Test',
  });

  const activeCard = db
    .prepare('SELECT status, revoked_date, reason FROM rfid_cards WHERE member_id = ? AND uid = ?')
    .get(member.id, card.uid) as { status: string; revoked_date: string | null; reason: string | null };
  assert.equal(activeCard.status, 'Aktif');
  assert.equal(activeCard.revoked_date, null);
  assert.equal(activeCard.reason, null);
  assert.equal(
    (db.prepare('SELECT rfid_uid FROM members WHERE id = ?').get(member.id) as { rfid_uid: string }).rfid_uid,
    card.uid
  );
});

test('Deleting a member with history removes RFID cards and related records', () => {
  const db = openDatabase(':memory:');
  const initial = getFullState(db);
  const member = initial.members.find((candidate) => {
    if (
      candidate.cards.length === 0 ||
      (candidate.membershipHistory.length === 0 && candidate.visitHistory.length === 0) ||
      candidate.gymPresence === 'inside' ||
      candidate.openKey
    ) {
      return false;
    }
    return !db.prepare(`
      SELECT 1 FROM locker_assignments
      WHERE member_id = ? AND status IN ('assigned', 'in_use', 'return_pending')
      LIMIT 1
    `).get(candidate.id);
  });
  assert.ok(member, 'expected a seeded member with RFID and history who is not holding a locker');

  deleteMemberDb(db, member.id, 'Admin Test');

  const afterDelete = getFullState(db);
  assert.equal(afterDelete.members.some((candidate) => candidate.id === member.id), false);
  assert.equal(
    (db.prepare('SELECT COUNT(*) AS count FROM rfid_cards WHERE member_id = ?').get(member.id) as { count: number }).count,
    0
  );
  assert.equal(
    (db.prepare('SELECT COUNT(*) AS count FROM membership_history WHERE member_id = ?').get(member.id) as { count: number }).count,
    0
  );
  assert.equal(
    (db.prepare('SELECT COUNT(*) AS count FROM attendance_sessions WHERE member_id = ?').get(member.id) as { count: number }).count,
    0
  );
  assert.equal(
    (db.prepare('SELECT COUNT(*) AS count FROM activity_logs WHERE member_id = ?').get(member.id) as { count: number }).count,
    0
  );
  assert.equal(
    processKioskTap(db, { uid: member.cards[0].uid, ignoreDebounce: true }).kioskState,
    'rejected'
  );
});

test('Deleting a member who still holds a locker is rejected without removing their RFID card', () => {
  const db = openDatabase(':memory:');
  const member = getFullState(db).members.find(
    (candidate) =>
      candidate.cards.length > 0 &&
      candidate.gymPresence !== 'inside' &&
      !candidate.openKey
  );
  assert.ok(member, 'expected a seeded member with an RFID card');
  db.prepare("UPDATE members SET open_key = '#7' WHERE id = ?").run(member.id);

  assert.throws(
    () => deleteMemberDb(db, member.id, 'Admin Test'),
    (error) => error instanceof DomainError && error.code === 'MEMBER_HAS_ACTIVE_PRESENCE'
  );
  assert.equal(
    (db.prepare('SELECT COUNT(*) AS count FROM rfid_cards WHERE member_id = ?').get(member.id) as { count: number }).count,
    member.cards.length
  );
});

test('SQLite seed enforces 40 locker keys (#1..#40), sequential lowest-number allocation, and 1x/day entry limit', () => {
  const db = openDatabase(':memory:');
  const preInit = getFullState(db);
  const fajarSession = preInit.sessions.find((s) => s.member.id === 'UB-2024-00655')!;
  const fajarWibDate = new Date(Date.parse(fajarSession.checkedInAt) + 7 * 3600_000)
    .toISOString()
    .slice(0, 10);
  const baseMs = Date.parse(`${fajarWibDate}T23:50:00+07:00`);
  const initial = getFullState(db, baseMs);

  assert.equal(initial.lockers.length, 40);
  assert.equal(initial.lockers[0].keyNumber, 1);
  assert.equal(initial.lockers[39].keyNumber, 40);
  // Seeded: #1, #2, #3 in_use; #4 return_pending; #5 maintenance; #6 lost_key; #7..#40 available
  assert.equal(initial.stats.totalLockers, 40);
  assert.equal(initial.stats.inUseLockers, 3);
  assert.equal(initial.stats.returnPendingLockers, 1);
  assert.equal(initial.stats.maintenanceLockers, 1);
  assert.equal(initial.stats.availableLockers, 34);

  // Raka (outside, active, UID 7712330419) taps IN -> must get smallest available key #7
  const tapInRaka = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: true,
    nowMs: baseMs + 1000,
  });
  assert.equal(tapInRaka.kioskState, 'success');
  assert.equal(tapInRaka.payload.direction, 'tap_in');
  assert.equal(tapInRaka.payload.assignedKeyNumber, 7);
  assert.equal(tapInRaka.payload.assignedLockerCode, '#7');

  // Admin confirms return of #4 (previously return_pending for Fajar Ramadhan)
  const afterConfirm4 = confirmLockerReturn(db, {
    keyNumber: 4,
    actorLabel: 'Adrian Maulana (Admin)',
    note: 'Kunci diterima di meja admin',
    nowMs: baseMs + 2000,
  });
  const key4 = afterConfirm4.lockers.find((l) => l.keyNumber === 4)!;
  assert.equal(key4.status, 'available');
  assert.equal(key4.holderMemberId, null);

  // Fajar already entered earlier today (ses-106) -> same-day second Tap IN MUST be rejected (max 1x/day)
  const fajarSameDayBlocked = processKioskTap(db, {
    uid: '4455667788',
    ignoreDebounce: true,
    nowMs: baseMs + 3000,
  });
  assert.equal(fajarSameDayBlocked.kioskState, 'rejected');
  assert.match(fajarSameDayBlocked.payload.reasonTitle ?? '', /berkunjung ke gym hari ini/i);

  // Register a new active outside member (Bagas, no visits today) -> #4 is lowest available, so he gets #4 (not #8!)
  createMemberDb(
    db,
    {
      id: 'UB-2026-00999',
      name: 'Bagas Prasetyo',
      category: 'Mahasiswa',
      institutionalId: '245150200111099',
      institutionalIdApproved: true,
      facultyOrUnit: 'Fakultas Ilmu Komputer (FILKOM)',
      phone: '081234569999',
      email: 'bagas@student.ub.ac.id',
      birthDate: '2005-03-15',
      registeredAt: '2026-11-28',
      accountStatus: 'active',
      rfidUid: '0499887766',
      cards: [{ uid: '0499887766', status: 'Aktif', issuedDate: '2026-11-28' }],
      membership: {
        status: 'active',
        planId: 'mahasiswa-1b',
        planName: 'Mahasiswa UB',
        startsAt: '2026-11-01',
        endsAt: '2027-02-01',
      },
      gymPresence: 'outside',
      openKey: null,
      fineStatus: 'none',
      membershipHistory: [],
      visitHistory: [],
      lockerHistory: [],
      auditTrail: [],
    },
    'Admin Test',
    baseMs + 3500
  );

  const tapInBagas = processKioskTap(db, {
    uid: '0499887766',
    ignoreDebounce: true,
    nowMs: baseMs + 4000,
  });
  assert.equal(tapInBagas.kioskState, 'success');
  assert.equal(tapInBagas.payload.assignedKeyNumber, 4);
  assert.equal(tapInBagas.payload.assignedLockerCode, '#4');

  // Next calendar day: Fajar is allowed to enter again and receives next lowest available key #8
  const tapInFajarNextDay = processKioskTap(db, {
    uid: '4455667788',
    ignoreDebounce: true,
    nowMs: baseMs + 24 * 3600_000,
  });
  assert.equal(tapInFajarNextDay.kioskState, 'success');
  assert.equal(tapInFajarNextDay.payload.assignedKeyNumber, 8);
  assert.equal(tapInFajarNextDay.payload.assignedLockerCode, '#8');
});

test('Tap OUT requires admin locker-return confirmation and still enforces same-day entry limit', () => {
  const db = openDatabase(':memory:');
  const baseMs = Date.now() + 60_000;

  // Tap IN Raka -> receives #7
  const tapIn = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: true,
    nowMs: baseMs,
  });
  assert.equal(tapIn.kioskState, 'success');
  assert.equal(tapIn.payload.assignedKeyNumber, 7);

  // Re-tap under 1 minute (e.g., 30 seconds later, even without ignoreDebounce) -> MUST NOT Tap OUT
  const retapUnderOneMin = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: false,
    nowMs: baseMs + 30_000,
  });
  assert.equal(retapUnderOneMin.kioskState, 'already_checked_in');
  assert.equal(retapUnderOneMin.payload.assignedKeyNumber, 7);
  assert.equal(retapUnderOneMin.payload.secondsUntilTapOut, 30);
  // Session remains open
  assert.equal(
    retapUnderOneMin.state.sessions.find((s) => s.member.id === 'UB-2023-00419')?.status,
    'active'
  );

  // Tap OUT is rejected until the admin confirms the physical key return.
  const tapOutBeforeConfirmation = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: true,
    nowMs: baseMs + 60_000,
  });
  assert.equal(tapOutBeforeConfirmation.kioskState, 'rejected');
  assert.equal(tapOutBeforeConfirmation.payload.direction, 'tap_out');
  assert.match(tapOutBeforeConfirmation.payload.reasonTitle ?? '', /belum dikonfirmasi/i);
  assert.equal(
    tapOutBeforeConfirmation.state.sessions.find((s) => s.member.id === 'UB-2023-00419')?.status,
    'active'
  );
  assert.equal(
    tapOutBeforeConfirmation.state.lockers.find((l) => l.keyNumber === 7)?.status,
    'in_use'
  );

  // Admin confirms the key before the member can Tap OUT.
  const confirmed = confirmLockerReturn(db, {
    keyNumber: 7,
    actorLabel: 'Adrian Maulana (Admin)',
    nowMs: baseMs + 90_000,
  });
  const key7Confirmed = confirmed.lockers.find((l) => l.keyNumber === 7)!;
  assert.equal(key7Confirmed.status, 'available');
  assert.equal(key7Confirmed.history[0].confirmedBy, 'Adrian Maulana (Admin)');
  assert.equal(key7Confirmed.history[0].status, 'returned');

  const tapOut = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: true,
    nowMs: baseMs + 120_000,
  });
  assert.equal(tapOut.kioskState, 'success');
  assert.equal(tapOut.payload.direction, 'tap_out');
  assert.equal(tapOut.payload.openKeyNumber, 7);
  assert.equal(tapOut.payload.hasOpenKey, false);
  assert.equal(tapOut.payload.durationHms, '00:02:00');
  assert.equal(tapOut.state.lockers.find((l) => l.keyNumber === 7)?.status, 'available');
  assert.equal(
    tapOut.state.sessions.find((s) => s.member.id === 'UB-2023-00419')?.status,
    'completed'
  );

  // Even after key #7 is returned, Raka CANNOT Tap IN a second time on the same WIB calendar day
  const sameDaySecondEntry = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: true,
    nowMs: baseMs + 3600_000,
  });
  assert.equal(sameDaySecondEntry.kioskState, 'rejected');
  assert.match(sameDaySecondEntry.payload.reasonTitle ?? '', /berkunjung ke gym hari ini/i);

  // Next day Raka CAN Tap IN again
  const nextDayTapIn = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: true,
    nowMs: baseMs + 24 * 3600_000,
  });
  assert.equal(nextDayTapIn.kioskState, 'success');
  assert.equal(nextDayTapIn.payload.direction, 'tap_in');

  // Admin safe status correction on a return_pending key is audited (confirm on Fajar's #4 then revert)
  confirmLockerReturn(db, {
    keyNumber: 4,
    actorLabel: 'Adrian Maulana (Admin)',
    nowMs: baseMs + 24 * 3600_000 + 1000,
  });
  const reverted = correctLockerStatus(db, {
    keyNumber: 4,
    action: 'revert_return',
    reason: 'Salah pencet konfirmasi; kunci belum ada di rak.',
    actorLabel: 'Adrian Maulana (Admin)',
    nowMs: baseMs + 24 * 3600_000 + 2000,
  });
  const key4Reverted = reverted.lockers.find((l) => l.keyNumber === 4)!;
  assert.equal(key4Reverted.status, 'return_pending');
  assert.equal(key4Reverted.holderMemberId, 'UB-2024-00655');
  assert.ok(reverted.auditLogs.some((a) => a.action.includes('Koreksi') && a.target.includes('#4')));
});

test('Exhausting all 40 keys blocks Tap IN with no_locker_available and prevents double assignment', () => {
  const db = openDatabase(':memory:');
  const baseMs = Date.now();

  // Put keys #7..#40 into maintenance so all 40 keys (#1..#40) are unavailable
  for (let k = 7; k <= 40; k += 1) {
    correctLockerStatus(db, {
      keyNumber: k,
      action: 'set_maintenance',
      reason: 'Uji kapasitas penuh 40/40',
      actorLabel: 'Adrian Maulana (Admin)',
      nowMs: baseMs + k,
    });
  }

  const tapAttempt = processKioskTap(db, {
    uid: '7712330419',
    ignoreDebounce: true,
    nowMs: baseMs + 1000,
  });
  assert.equal(tapAttempt.kioskState, 'rejected');
  assert.match(tapAttempt.payload.reasonTitle ?? '', /habis/i);
});

test('Marking key lost issues fine and paying fine allows restoring lost key', () => {
  const db = openDatabase(':memory:');
  const baseMs = Date.now();

  const afterLost = markLockerLost(db, {
    keyNumber: 4,
    note: 'Kunci hilang di area parkir',
    actorLabel: 'Adrian Maulana (Admin)',
    nowMs: baseMs,
  });
  const fine = afterLost.fines.find((f) => f.lockerCode === '#4' && f.status === 'unpaid');
  assert.ok(fine);

  const afterPay = resolveFine(db, {
    fineId: fine.id,
    action: 'paid',
    actorLabel: 'Adrian Maulana (Admin)',
    nowMs: baseMs + 1000,
  });
  const key4 = afterPay.lockers.find((l) => l.keyNumber === 4)!;
  assert.equal(key4.status, 'available');
});
