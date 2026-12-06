import { DatabaseSync } from 'node:sqlite';
import { LOST_KEY_FINE_AMOUNT } from '../src/data/mockData.ts';
import type {
  ActivityFeedItem,
  AuditLogEntry,
  CardStatus,
  CheckInSession,
  FineRecord,
  KioskPayload,
  KioskState,
  LockerAssignmentStatus,
  LockerHistoryEntry,
  LockerRecord,
  LockerStatus,
  MemberAccountStatus,
  MemberCategory,
  MemberRecord,
  MembershipHistoryRecord,
  MembershipPackage,
  PaymentStatus,
  RejectionReason,
  RfidCardRecord,
  RfidDevice,
  SessionStatus,
  VisitHistoryItem,
} from '../src/types/sportCenter.ts';
import {
  addMonthsToIsoDate,
  computeAdminDashboardStats,
  evaluateGymTap,
  formatIndoDate,
  formatLockerCode,
  formatRupiah,
  formatSecondsHMS,
  formatWibTime,
  getFirstName,
  getWibDateKey,
  isSessionOpen,
  TOTAL_LOCKER_KEYS,
} from '../src/utils/operations.ts';

export class DomainError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = 'DOMAIN_ERROR') {
    super(message);
    this.name = 'DomainError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const res = fn();
    db.exec('COMMIT;');
    return res;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Ignore rollback failure if already rolled back
    }
    throw err;
  }
}

function makeId(prefix: string, nowMs: number): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${nowMs}-${rand}`;
}

export interface FullAppState {
  members: MemberRecord[];
  sessions: CheckInSession[];
  lockers: LockerRecord[];
  fines: FineRecord[];
  devices: RfidDevice[];
  packages: MembershipPackage[];
  activityFeed: ActivityFeedItem[];
  auditLogs: AuditLogEntry[];
  stats: ReturnType<typeof computeAdminDashboardStats>;
  lastUpdatedMs: number;
}

export function getFullState(db: DatabaseSync, nowMs: number = Date.now()): FullAppState {
  const memberRows = db.prepare('SELECT * FROM members ORDER BY registered_at DESC, name ASC').all() as Array<Record<string, unknown>>;
  const cardRows = db.prepare('SELECT * FROM rfid_cards ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const memHistRows = db.prepare('SELECT * FROM membership_history ORDER BY sort_order DESC, created_at DESC').all() as Array<Record<string, unknown>>;
  const memberAuditRows = db.prepare('SELECT * FROM member_audit_trail ORDER BY created_ms DESC').all() as Array<Record<string, unknown>>;
  const sessionRows = db.prepare('SELECT * FROM attendance_sessions ORDER BY created_ms DESC').all() as Array<Record<string, unknown>>;
  const lockerRows = db.prepare('SELECT * FROM lockers ORDER BY key_number ASC').all() as Array<Record<string, unknown>>;
  const assignmentRows = db.prepare('SELECT * FROM locker_assignments ORDER BY created_ms DESC').all() as Array<Record<string, unknown>>;
  const fineRows = db.prepare('SELECT * FROM fines ORDER BY created_ms DESC').all() as Array<Record<string, unknown>>;
  const deviceRows = db.prepare('SELECT * FROM devices ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  const packageRows = db.prepare('SELECT * FROM packages ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>;
  const activityRows = db.prepare('SELECT * FROM activity_logs ORDER BY created_ms DESC LIMIT 250').all() as Array<Record<string, unknown>>;
  const auditRows = db.prepare('SELECT * FROM audit_logs ORDER BY created_ms DESC LIMIT 250').all() as Array<Record<string, unknown>>;

  const cardsByMember = new Map<string, RfidCardRecord[]>();
  for (const r of cardRows) {
    const memberId = String(r.member_id);
    const list = cardsByMember.get(memberId) ?? [];
    list.push({
      uid: String(r.uid),
      status: r.status as CardStatus,
      issuedDate: String(r.issued_date),
      revokedDate: r.revoked_date ? String(r.revoked_date) : undefined,
      reason: r.reason ? String(r.reason) : undefined,
    });
    cardsByMember.set(memberId, list);
  }

  const memHistByMember = new Map<string, MembershipHistoryRecord[]>();
  for (const r of memHistRows) {
    const memberId = String(r.member_id);
    const list = memHistByMember.get(memberId) ?? [];
    list.push({
      id: String(r.id),
      planId: String(r.plan_id),
      planName: String(r.plan_name),
      startsAt: String(r.starts_at),
      endsAt: String(r.ends_at),
      state: r.state as MemberRecord['membership']['status'],
      paymentStatus: r.payment_status as PaymentStatus,
      amountPaid: Number(r.amount_paid),
      paymentMethod: String(r.payment_method),
      createdAt: String(r.created_at),
    });
    memHistByMember.set(memberId, list);
  }

  const auditByMember = new Map<string, MemberRecord['auditTrail']>();
  for (const r of memberAuditRows) {
    const memberId = String(r.member_id);
    const list = auditByMember.get(memberId) ?? [];
    list.push({
      id: String(r.id),
      timestamp: String(r.timestamp),
      actor: String(r.actor),
      action: String(r.action),
      detail: String(r.detail),
    });
    auditByMember.set(memberId, list);
  }

  const assignmentsByKey = new Map<number, LockerHistoryEntry[]>();
  const assignmentsByMember = new Map<string, LockerHistoryEntry[]>();
  for (const r of assignmentRows) {
    const entry: LockerHistoryEntry = {
      id: String(r.id),
      keyNumber: Number(r.key_number),
      lockerCode: String(r.locker_code),
      memberId: String(r.member_id),
      memberInstitutionalId: r.member_institutional_id ? String(r.member_institutional_id) : undefined,
      memberName: String(r.member_name),
      sessionId: r.session_id ? String(r.session_id) : null,
      takenAt: String(r.taken_at),
      tapOutAt: r.tap_out_at ? String(r.tap_out_at) : null,
      durationSeconds: r.duration_seconds != null ? Number(r.duration_seconds) : null,
      returnedAt: r.returned_at ? String(r.returned_at) : null,
      confirmedAt: r.confirmed_at ? String(r.confirmed_at) : null,
      confirmedBy: r.confirmed_by ? String(r.confirmed_by) : null,
      status: r.status as LockerAssignmentStatus,
      note: r.note ? String(r.note) : undefined,
    };
    const keyList = assignmentsByKey.get(entry.keyNumber) ?? [];
    keyList.push(entry);
    assignmentsByKey.set(entry.keyNumber, keyList);

    const memList = assignmentsByMember.get(entry.memberId) ?? [];
    memList.push(entry);
    assignmentsByMember.set(entry.memberId, memList);
  }

  const visitsByMember = new Map<string, VisitHistoryItem[]>();
  for (const r of sessionRows) {
    const memberId = String(r.member_id);
    const checkedInAt = String(r.checked_in_at);
    const checkOutAt = r.check_out_at ? String(r.check_out_at) : null;
    const durationSec =
      r.duration_seconds != null
        ? Number(r.duration_seconds)
        : Math.max(0, Math.floor((nowMs - Date.parse(checkedInAt)) / 1000));
    const list = visitsByMember.get(memberId) ?? [];
    list.push({
      id: String(r.session_id),
      facility: String(r.facility),
      checkedInAt,
      checkOutAt,
      durationMinutes: Math.max(0, Math.round(durationSec / 60)),
      lockerNumber: r.locker_number != null ? Number(r.locker_number) : null,
      deviceName: String(r.device_name),
      status: r.status as SessionStatus,
    });
    visitsByMember.set(memberId, list);
  }

  const members: MemberRecord[] = memberRows.map((r) => {
    const id = String(r.id);
    return {
      id,
      name: String(r.name),
      photoUrl: r.photo_url ? String(r.photo_url) : undefined,
      photoConsentAt: r.photo_consent_at ? String(r.photo_consent_at) : undefined,
      category: r.category as MemberCategory,
      institutionalId: String(r.institutional_id),
      institutionalIdApproved: Boolean(r.institutional_id_approved),
      facultyOrUnit: String(r.faculty_or_unit),
      phone: String(r.phone),
      email: r.email ? String(r.email) : undefined,
      birthDate: String(r.birth_date),
      gender: (r.gender ? String(r.gender) : '') as MemberRecord['gender'],
      address: r.address ? String(r.address) : undefined,
      emergencyContactName: r.emergency_contact_name ? String(r.emergency_contact_name) : undefined,
      emergencyContactPhone: r.emergency_contact_phone ? String(r.emergency_contact_phone) : undefined,
      registeredAt: String(r.registered_at),
      accountStatus: r.account_status as MemberAccountStatus,
      rfidUid: String(r.rfid_uid ?? ''),
      cards: cardsByMember.get(id) ?? [],
      membership: {
        status: r.membership_status as MemberRecord['membership']['status'],
        planId: String(r.membership_plan_id),
        planName: String(r.membership_plan_name),
        startsAt: String(r.membership_starts_at),
        endsAt: String(r.membership_ends_at),
      },
      gymPresence: (r.gym_presence ? String(r.gym_presence) : 'outside') as 'inside' | 'outside',
      openKey: r.open_key ? String(r.open_key) : null,
      fineStatus: (r.fine_status ? String(r.fine_status) : 'none') as 'none' | 'unpaid',
      membershipHistory: memHistByMember.get(id) ?? [],
      visitHistory: visitsByMember.get(id) ?? [],
      lockerHistory: assignmentsByMember.get(id) ?? [],
      auditTrail: auditByMember.get(id) ?? [],
      updatedAt: r.updated_at != null ? Number(r.updated_at) : undefined,
      updatedBy: r.updated_by ? String(r.updated_by) : undefined,
    };
  });

  const sessions: CheckInSession[] = sessionRows.map((r) => {
    const memberId = String(r.member_id);
    return {
      sessionId: String(r.session_id),
      event: r.event as CheckInSession['event'],
      member: {
        id: memberId,
        name: String(r.member_name),
        institutionalId: r.member_institutional_id ? String(r.member_institutional_id) : undefined,
        photoUrl: r.member_photo_url ? String(r.member_photo_url) : undefined,
      },
      facilityId: String(r.facility_id),
      facility: String(r.facility),
      lockerNumber: r.locker_number != null ? Number(r.locker_number) : null,
      checkedInAt: String(r.checked_in_at),
      checkOutAt: r.check_out_at ? String(r.check_out_at) : null,
      durationSeconds: r.duration_seconds != null ? Number(r.duration_seconds) : undefined,
      status: r.status as SessionStatus,
      closedBy: (r.closed_by ? String(r.closed_by) : null) as CheckInSession['closedBy'],
      closedReason: r.closed_reason ? String(r.closed_reason) : undefined,
      flaggedForReview: Boolean(r.flagged_for_review),
      flagNote: r.flag_note ? String(r.flag_note) : undefined,
      membership: {
        status: r.membership_status as MemberRecord['membership']['status'],
        endsAt: String(r.membership_ends_at),
      },
      deviceName: String(r.device_name),
      recentVisits: (visitsByMember.get(memberId) ?? []).slice(0, 8),
    };
  });

  const lockers: LockerRecord[] = lockerRows.map((r) => {
    const keyNumber = Number(r.key_number);
    return {
      keyNumber,
      code: String(r.code),
      status: r.status as LockerStatus,
      holderMemberId: r.holder_member_id ? String(r.holder_member_id) : null,
      holderInstitutionalId: r.holder_institutional_id ? String(r.holder_institutional_id) : null,
      holderName: r.holder_name ? String(r.holder_name) : null,
      holderPhotoUrl: r.holder_photo_url ? String(r.holder_photo_url) : undefined,
      sessionId: r.session_id ? String(r.session_id) : null,
      takenAt: r.taken_at ? String(r.taken_at) : null,
      tapOutAt: r.tap_out_at ? String(r.tap_out_at) : null,
      maintenanceReason: r.maintenance_reason ? String(r.maintenance_reason) : null,
      history: assignmentsByKey.get(keyNumber) ?? [],
    };
  });

  const fines: FineRecord[] = fineRows.map((r) => ({
    id: String(r.id),
    memberId: String(r.member_id),
    memberName: String(r.member_name),
    lockerCode: String(r.locker_code),
    type: r.type as 'lost_key',
    amount: Number(r.amount),
    status: r.status as FineRecord['status'],
    reason: r.reason ? String(r.reason) : null,
    createdAt: String(r.created_at),
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    updatedBy: r.updated_by ? String(r.updated_by) : undefined,
  }));

  const devices: RfidDevice[] = deviceRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    location: String(r.location),
    type: r.type as RfidDevice['type'],
    status: r.status as RfidDevice['status'],
    lastHeartbeat: String(r.last_heartbeat),
    lastErrorCode: r.last_error_code ? String(r.last_error_code) : undefined,
    scansToday: Number(r.scans_today),
  }));

  const packages: MembershipPackage[] = packageRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    audience: String(r.audience),
    eligibleCategories: JSON.parse(String(r.eligible_categories_json)),
    duration: String(r.duration),
    durationMonths: Number(r.duration_months),
    priceAmount: Number(r.price_amount),
    priceDisplay: String(r.price_display),
    recommended: Boolean(r.recommended),
    active: Boolean(r.active),
    benefits: JSON.parse(String(r.benefits_json)),
    ctaLabel: String(r.cta_label),
  }));

  const activityFeed: ActivityFeedItem[] = activityRows.map((r) => ({
    id: String(r.id),
    type: r.type as ActivityFeedItem['type'],
    eventType: r.event_type as ActivityFeedItem['eventType'],
    eventLabel: String(r.event_label),
    needsAttention: Boolean(r.needs_attention),
    memberName: String(r.member_name),
    memberId: r.member_id ? String(r.member_id) : undefined,
    facility: String(r.facility),
    lockerCode: r.locker_code ? String(r.locker_code) : undefined,
    keyNumber: r.key_number != null ? Number(r.key_number) : null,
    reason: r.reason ? String(r.reason) : undefined,
    actor: r.actor ? String(r.actor) : undefined,
    deviceName: String(r.device_name),
    errorCode: r.error_code ? String(r.error_code) : undefined,
    timestamp: String(r.timestamp),
  }));

  const auditLogs: AuditLogEntry[] = auditRows.map((r) => ({
    id: String(r.id),
    timestamp: String(r.timestamp),
    actor: String(r.actor),
    action: String(r.action),
    target: String(r.target),
    detail: String(r.detail),
  }));

  const stats = computeAdminDashboardStats(members, sessions, lockers, nowMs);

  return {
    members,
    sessions,
    lockers,
    fines,
    devices,
    packages,
    activityFeed,
    auditLogs,
    stats,
    lastUpdatedMs: nowMs,
  };
}

function insertActivityRow(
  db: DatabaseSync,
  item: ActivityFeedItem,
  createdMs: number
): void {
  db.prepare(`
    INSERT INTO activity_logs (
      id, type, event_type, event_label, needs_attention, member_name,
      member_id, facility, locker_code, key_number, reason, actor,
      device_name, error_code, timestamp, created_ms
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    item.id,
    item.type,
    item.eventType,
    item.eventLabel,
    item.needsAttention ? 1 : 0,
    item.memberName,
    item.memberId ?? null,
    item.facility,
    item.lockerCode ?? null,
    item.keyNumber ?? null,
    item.reason ?? null,
    item.actor ?? null,
    item.deviceName,
    item.errorCode ?? null,
    item.timestamp,
    createdMs
  );
}

function insertAuditRow(
  db: DatabaseSync,
  actor: string,
  action: string,
  target: string,
  detail: string,
  nowMs: number
): void {
  db.prepare(`
    INSERT INTO audit_logs (id, timestamp, actor, action, target, detail, created_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(makeId('aud', nowMs), formatWibTime(nowMs), actor, action, target, detail, nowMs);
}

function insertMemberAuditRow(
  db: DatabaseSync,
  memberId: string,
  actor: string,
  action: string,
  detail: string,
  nowMs: number
): void {
  db.prepare(`
    INSERT INTO member_audit_trail (id, member_id, timestamp, actor, action, detail, created_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(makeId('ma', nowMs), memberId, formatWibTime(nowMs), actor, action, detail, nowMs);
}

export interface KioskTapOutcome {
  kioskState: KioskState;
  payload: KioskPayload;
  state: FullAppState;
}

export function processKioskTap(
  db: DatabaseSync,
  input: {
    uid: string;
    deviceId?: string;
    deviceName?: string;
    facilityId?: string;
    facilityName?: string;
    ignoreDebounce?: boolean;
    nowMs?: number;
  }
): KioskTapOutcome {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const normalizedUid = input.uid.trim().toUpperCase();
  const facilityId = input.facilityId ?? 'gym';
  const facilityName = input.facilityName ?? 'Gym & Fitness Center';
  const deviceName = input.deviceName ?? 'Perangkat RFID Pintu Masuk Gym';

  return withTransaction(db, () => {
    const device = db
      .prepare("SELECT * FROM devices WHERE id = ? OR type = 'Gym Entrance' LIMIT 1")
      .get(input.deviceId ?? 'dev-1') as Record<string, unknown> | undefined;

    if (device && device.status !== 'online') {
      return {
        kioskState: 'offline' as KioskState,
        payload: {
          reasonTitle: 'Perangkat RFID Pintu Masuk sedang offline atau dinonaktifkan.',
          reasonAction: 'Hubungi admin untuk mengaktifkan reader atau periksa koneksi.',
        },
        state: getFullState(db, nowMs),
      };
    }

    const debRow =
      !input.ignoreDebounce && normalizedUid
        ? (db
            .prepare('SELECT last_tap_ms FROM tap_debounce WHERE uid = ?')
            .get(normalizedUid) as { last_tap_ms: number } | undefined)
        : undefined;

    const currentState = getFullState(db, nowMs);
    const evaluation = evaluateGymTap({
      uid: normalizedUid,
      members: currentState.members,
      sessions: currentState.sessions,
      lockers: currentState.lockers,
      fines: currentState.fines,
      nowMs,
      lastTapByUidMs:
        !input.ignoreDebounce && debRow && normalizedUid
          ? { [normalizedUid]: debRow.last_tap_ms }
          : undefined,
    });

    if (evaluation.status === 'ignored_duplicate') {
      return {
        kioskState: 'ignored_duplicate' as KioskState,
        payload: {
          reasonTitle: evaluation.reasonTitle ?? 'Sudah diproses.',
          reasonAction:
            evaluation.reasonAction ??
            'Kartu Anda baru saja terbaca dalam 10 detik terakhir.',
        },
        state: currentState,
      };
    }

    if (evaluation.status === 'already_checked_in' && evaluation.member && evaluation.openSession) {
      const member = evaluation.member;
      const keyNum = evaluation.openKeyNumber ?? null;
      const keyCode = evaluation.openKey ?? (keyNum ? formatLockerCode(keyNum) : null);
      return {
        kioskState: 'already_checked_in' as KioskState,
        payload: {
          direction: 'tap_in',
          memberName: member.name,
          memberFirstName: getFirstName(member.name),
          memberId: member.id,
          memberInstitutionalId: member.institutionalId,
          memberCategory: member.category,
          photoUrl: member.photoUrl,
          checkedInAtLabel: formatWibTime(evaluation.openSession.checkedInAt),
          assignedKeyNumber: keyNum,
          assignedLockerCode: keyCode,
          openKey: keyCode,
          openKeyNumber: keyNum,
          elapsedSeconds: evaluation.elapsedSeconds,
          secondsUntilTapOut: evaluation.secondsUntilTapOut,
          membershipStatusLabel:
            member.membership.status === 'active'
              ? `Aktif s/d ${formatIndoDate(member.membership.endsAt)}`
              : member.membership.status,
          membershipEndsAtLabel: formatIndoDate(member.membership.endsAt),
          facility: evaluation.openSession.facility,
          reasonTitle: evaluation.reasonTitle,
          reasonAction: evaluation.reasonAction,
        },
        state: currentState,
      };
    }

    if (normalizedUid) {
      db.prepare(`
        INSERT INTO tap_debounce (uid, last_tap_ms) VALUES (?, ?)
        ON CONFLICT(uid) DO UPDATE SET last_tap_ms = excluded.last_tap_ms
      `).run(normalizedUid, nowMs);
    }

    if (device) {
      db.prepare('UPDATE devices SET scans_today = scans_today + 1, last_heartbeat = ? WHERE id = ?').run(
        'Baru saja',
        String(device.id)
      );
    }

    if (evaluation.status === 'rejected') {
      const rejReason = evaluation.rejectionLabel ?? 'Kartu tidak terdaftar';
      const memberName = evaluation.member?.name ?? `Kartu ${normalizedUid || 'Tidak Dikenal'}`;
      insertActivityRow(
        db,
        {
          id: makeId('act-rej', nowMs),
          type: 'rejected',
          eventType: 'rejection',
          eventLabel: rejReason,
          needsAttention: true,
          memberName,
          memberId: evaluation.member?.id,
          facility: facilityName,
          lockerCode: evaluation.openKey ?? undefined,
          keyNumber: evaluation.openKeyNumber ?? null,
          reason: rejReason,
          deviceName,
          timestamp: nowIso,
        },
        nowMs
      );

      return {
        kioskState: 'rejected' as KioskState,
        payload: {
          direction: evaluation.event === 'tap_out' ? 'tap_out' : undefined,
          memberName: evaluation.member?.name,
          memberFirstName: evaluation.member ? getFirstName(evaluation.member.name) : undefined,
          memberId: evaluation.member?.id,
          memberInstitutionalId: evaluation.member?.institutionalId,
          memberCategory: evaluation.member?.category,
          photoUrl: evaluation.member?.photoUrl,
          openKey: evaluation.openKey ?? null,
          openKeyNumber: evaluation.openKeyNumber ?? null,
          todayVisitCheckedInAtLabel: evaluation.todayVisitCheckedInAtLabel,
          membershipStatusLabel: evaluation.member
            ? evaluation.member.membership.status === 'active'
              ? `Aktif s/d ${formatIndoDate(evaluation.member.membership.endsAt)}`
              : evaluation.member.membership.status
            : undefined,
          membershipEndsAtLabel: evaluation.member
            ? formatIndoDate(evaluation.member.membership.endsAt)
            : undefined,
          reasonTitle: evaluation.reasonTitle,
          reasonAction: evaluation.reasonAction,
        },
        state: getFullState(db, nowMs),
      };
    }

    if (evaluation.event === 'tap_out' && evaluation.openSession && evaluation.member) {
      const member = evaluation.member;
      const openSession = evaluation.openSession;
      const durationSeconds = evaluation.durationSeconds ?? 0;
      const flagged = Boolean(evaluation.flaggedBlockedCard);
      const keyNum = evaluation.openKeyNumber ?? null;
      const keyCode = evaluation.openKey ?? (keyNum ? formatLockerCode(keyNum) : null);

      db.prepare(`
        UPDATE attendance_sessions
        SET event = 'tap_out',
            status = 'completed',
            check_out_at = ?,
            duration_seconds = ?,
            closed_by = 'tap',
            flagged_for_review = ?,
            flag_note = ?
        WHERE session_id = ?
      `).run(
        nowIso,
        durationSeconds,
            flagged ? 1 : 0,
        flagged
          ? 'Kartu berstatus diblokir saat Tap OUT — perlu tinjauan petugas.'
              : null,
        openSession.sessionId
      );

      db.prepare("UPDATE members SET gym_presence = 'outside', updated_at = ? WHERE id = ?").run(
        nowMs,
        member.id
      );

      insertActivityRow(
        db,
        {
          id: makeId('act-out', nowMs),
          type: flagged ? 'warning' : 'success',
          eventType: 'gym_out',
          eventLabel: keyCode
            ? `Tap OUT (${formatSecondsHMS(durationSeconds)}) · Kunci ${keyCode} Terkonfirmasi`
            : `Tap OUT (${formatSecondsHMS(durationSeconds)})`,
          needsAttention: flagged,
          memberName: member.name,
          memberId: member.id,
          facility: openSession.facility,
          lockerCode: keyCode ?? undefined,
          keyNumber: keyNum,
          deviceName,
          timestamp: nowIso,
        },
        nowMs
      );

      return {
        kioskState: 'success' as KioskState,
        payload: {
          direction: 'tap_out',
          memberName: member.name,
          memberFirstName: getFirstName(member.name),
          memberId: member.id,
          memberInstitutionalId: member.institutionalId,
          memberCategory: member.category,
          photoUrl: member.photoUrl,
          checkedInAtLabel: formatWibTime(openSession.checkedInAt),
          checkedOutAtLabel: formatWibTime(nowIso),
          durationHms: formatSecondsHMS(durationSeconds),
          hasOpenKey: false,
          openKey: keyCode,
          openKeyNumber: keyNum,
          flaggedBlockedCard: flagged,
          facility: openSession.facility,
        },
        state: getFullState(db, nowMs),
      };
    }

    // TAP IN SUCCESS -> sequential lowest available locker allocation (#1..#40)
    const member = evaluation.member!;
    const assigned = evaluation.assignedLocker!;
    const sessionId = makeId('ses', nowMs);
    const assignmentId = makeId('lh', nowMs);

    db.prepare(`
      INSERT INTO attendance_sessions (
        session_id, event, member_id, member_name, member_institutional_id,
        member_photo_url, facility_id, facility, locker_number, checked_in_at,
        check_out_at, duration_seconds, status, closed_by, closed_reason,
        flagged_for_review, flag_note, membership_status, membership_ends_at,
        device_name, created_ms
      ) VALUES (?, 'check_in', ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 'active', NULL, NULL, 0, NULL, ?, ?, ?, ?)
    `).run(
      sessionId,
      member.id,
      member.name,
      member.institutionalId,
      member.photoUrl ?? null,
      facilityId,
      facilityName,
      assigned.keyNumber,
      nowIso,
      member.membership.status,
      member.membership.endsAt,
      deviceName,
      nowMs
    );

    db.prepare(`
      UPDATE lockers
      SET status = 'in_use',
          holder_member_id = ?,
          holder_institutional_id = ?,
          holder_name = ?,
          holder_photo_url = ?,
          session_id = ?,
          taken_at = ?,
          tap_out_at = NULL
      WHERE key_number = ? AND status = 'available' AND holder_member_id IS NULL
    `).run(
      member.id,
      member.institutionalId,
      member.name,
      member.photoUrl ?? null,
      sessionId,
      nowIso,
      assigned.keyNumber
    );

    db.prepare(`
      INSERT INTO locker_assignments (
        id, key_number, locker_code, member_id, member_institutional_id,
        member_name, session_id, taken_at, tap_out_at, duration_seconds,
        returned_at, confirmed_at, confirmed_by, status, note, created_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, 'in_use', ?, ?)
    `).run(
      assignmentId,
      assigned.keyNumber,
      assigned.code,
      member.id,
      member.institutionalId,
      member.name,
      sessionId,
      nowIso,
      `Dialokasikan otomatis berurutan saat Tap IN di pintu masuk gym.`,
      nowMs
    );

    db.prepare(`
      UPDATE members
      SET gym_presence = 'inside',
          open_key = ?,
          updated_at = ?
      WHERE id = ?
    `).run(assigned.code, nowMs, member.id);

    insertActivityRow(
      db,
      {
        id: makeId('act-in', nowMs),
        type: 'success',
        eventType: 'gym_in',
        eventLabel: `Tap IN · Kunci Loker ${assigned.code}`,
        memberName: member.name,
        memberId: member.id,
        facility: facilityName,
        lockerCode: assigned.code,
        keyNumber: assigned.keyNumber,
        deviceName,
        timestamp: nowIso,
      },
      nowMs
    );

    return {
      kioskState: 'success' as KioskState,
      payload: {
        direction: 'tap_in',
        memberName: member.name,
        memberFirstName: getFirstName(member.name),
        memberId: member.id,
        memberInstitutionalId: member.institutionalId,
        memberCategory: member.category,
        photoUrl: member.photoUrl,
        checkedInAtLabel: formatWibTime(nowIso),
        assignedKeyNumber: assigned.keyNumber,
        assignedLockerCode: assigned.code,
        membershipStatusLabel:
          member.membership.status === 'active'
            ? `Aktif s/d ${formatIndoDate(member.membership.endsAt)}`
            : member.membership.status,
        membershipEndsAtLabel: formatIndoDate(member.membership.endsAt),
        facility: facilityName,
      },
      state: getFullState(db, nowMs),
    };
  });
}

export function confirmLockerReturn(
  db: DatabaseSync,
  input: {
    keyNumber: number;
    actorLabel: string;
    note?: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  return withTransaction(db, () => {
    const locker = db
      .prepare('SELECT * FROM lockers WHERE key_number = ?')
      .get(input.keyNumber) as Record<string, unknown> | undefined;

    if (!locker) {
      throw new DomainError(`Kunci loker #${input.keyNumber} tidak ditemukan.`, 404, 'LOCKER_NOT_FOUND');
    }

    const status = String(locker.status) as LockerStatus;
    if (status === 'available' || status === 'maintenance') {
      throw new DomainError(
        `Kunci loker #${input.keyNumber} sedang berstatus ${status}, tidak ada pengembalian yang menunggu konfirmasi.`,
        409,
        'LOCKER_NOT_HELD'
      );
    }

    const holderId = locker.holder_member_id ? String(locker.holder_member_id) : null;
    const holderName = locker.holder_name ? String(locker.holder_name) : 'Anggota';
    const lockerCode = String(locker.code);
    const noteText = input.note?.trim()
      ? `Pengembalian dikonfirmasi: ${input.note.trim()}`
      : 'Kunci fisik diterima dan dikonfirmasi oleh admin.';

    db.prepare(`
      UPDATE locker_assignments
      SET status = 'returned',
          returned_at = ?,
          confirmed_at = ?,
          confirmed_by = ?,
          note = ?
      WHERE key_number = ? AND status IN ('assigned', 'in_use', 'return_pending', 'lost')
    `).run(nowIso, nowIso, input.actorLabel, noteText, input.keyNumber);

    db.prepare(`
      UPDATE lockers
      SET status = 'available',
          holder_member_id = NULL,
          holder_institutional_id = NULL,
          holder_name = NULL,
          holder_photo_url = NULL,
          session_id = NULL,
          taken_at = NULL,
          tap_out_at = NULL,
          maintenance_reason = NULL
      WHERE key_number = ?
    `).run(input.keyNumber);

    if (holderId) {
      db.prepare(`
        UPDATE members
        SET open_key = NULL,
            updated_at = ?,
            updated_by = ?
        WHERE id = ?
      `).run(nowMs, input.actorLabel, holderId);

      insertMemberAuditRow(
        db,
        holderId,
        input.actorLabel,
        'Konfirmasi Pengembalian Kunci',
        `Kunci loker ${lockerCode} dikonfirmasi kembali.${input.note?.trim() ? ` Catatan: ${input.note.trim()}` : ''}`,
        nowMs
      );
    }

    if (locker.session_id) {
      db.prepare(`
        UPDATE attendance_sessions
        SET flagged_for_review = CASE WHEN closed_by = 'tap' THEN 0 ELSE flagged_for_review END,
            flag_note = CASE WHEN closed_by = 'tap' THEN NULL ELSE flag_note END
        WHERE session_id = ?
      `).run(String(locker.session_id));
    }

    insertActivityRow(
      db,
      {
        id: makeId('act-ret', nowMs),
        type: 'success',
        eventType: 'locker_return_confirmed',
        eventLabel: `Pengembalian Kunci ${lockerCode} Dikonfirmasi`,
        memberName: holderName,
        memberId: holderId ?? undefined,
        facility: 'Gym & Fitness Center',
        lockerCode,
        keyNumber: input.keyNumber,
        actor: input.actorLabel,
        deviceName: 'Dashboard Admin',
        timestamp: nowIso,
      },
      nowMs
    );

    insertAuditRow(
      db,
      input.actorLabel,
      'Konfirmasi Pengembalian Kunci',
      `Kunci ${lockerCode} · ${holderName}`,
      `Pengembalian kunci ${lockerCode} dikonfirmasi (${noteText}). Status kembali Tersedia.`,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function correctLockerStatus(
  db: DatabaseSync,
  input: {
    keyNumber: number;
    action: 'revert_return' | 'set_maintenance' | 'finish_maintenance' | 'restore_lost_to_available';
    reason: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const cleanReason = input.reason.trim();

  if (cleanReason.length < 3) {
    throw new DomainError('Alasan koreksi wajib diisi minimal 3 karakter untuk jejak audit.', 400, 'REASON_REQUIRED');
  }

  return withTransaction(db, () => {
    const locker = db
      .prepare('SELECT * FROM lockers WHERE key_number = ?')
      .get(input.keyNumber) as Record<string, unknown> | undefined;

    if (!locker) {
      throw new DomainError(`Kunci loker #${input.keyNumber} tidak ditemukan.`, 404, 'LOCKER_NOT_FOUND');
    }

    const lockerCode = String(locker.code);
    const currentStatus = String(locker.status) as LockerStatus;

    if (input.action === 'revert_return') {
      if (currentStatus !== 'available') {
        throw new DomainError(
          `Koreksi batal kembali hanya dapat dilakukan pada kunci berstatus Tersedia (saat ini: ${currentStatus}).`,
          409,
          'INVALID_CORRECTION_STATE'
        );
      }

      const lastAssignment = db
        .prepare(`
          SELECT * FROM locker_assignments
          WHERE key_number = ? AND status = 'returned'
          ORDER BY created_ms DESC
          LIMIT 1
        `)
        .get(input.keyNumber) as Record<string, unknown> | undefined;

      if (!lastAssignment) {
        throw new DomainError(
          `Tidak ditemukan riwayat pengembalian sebelumnya untuk kunci ${lockerCode}.`,
          404,
          'NO_RETURN_HISTORY'
        );
      }

      const memberId = String(lastAssignment.member_id);
      const memberName = String(lastAssignment.member_name);
      const memberInst = lastAssignment.member_institutional_id
        ? String(lastAssignment.member_institutional_id)
        : null;

      // Ensure member doesn't already hold a different active key
      const existingMemberActiveKey = db
        .prepare(`
          SELECT key_number FROM locker_assignments
          WHERE member_id = ? AND status IN ('assigned', 'in_use', 'return_pending')
          LIMIT 1
        `)
        .get(memberId) as { key_number: number } | undefined;

      if (existingMemberActiveKey) {
        throw new DomainError(
          `${memberName} saat ini sudah menggunakan kunci #${existingMemberActiveKey.key_number}. Tidak dapat mengembalikan status kunci ${lockerCode} ke anggota yang sama.`,
          409,
          'MEMBER_ALREADY_HOLDS_KEY'
        );
      }

      const memberRow = db.prepare('SELECT photo_url FROM members WHERE id = ?').get(memberId) as
        | { photo_url: string | null }
        | undefined;

      db.prepare(`
        UPDATE locker_assignments
        SET status = 'return_pending',
            returned_at = NULL,
            confirmed_at = NULL,
            confirmed_by = NULL,
            note = ?
        WHERE id = ?
      `).run(`Koreksi Admin (${input.actorLabel}): ${cleanReason}`, String(lastAssignment.id));

      db.prepare(`
        UPDATE lockers
        SET status = 'return_pending',
            holder_member_id = ?,
            holder_institutional_id = ?,
            holder_name = ?,
            holder_photo_url = ?,
            session_id = ?,
            taken_at = ?,
            tap_out_at = ?,
            maintenance_reason = NULL
        WHERE key_number = ?
      `).run(
        memberId,
        memberInst,
        memberName,
        memberRow?.photo_url ?? null,
        lastAssignment.session_id ? String(lastAssignment.session_id) : null,
        String(lastAssignment.taken_at),
        lastAssignment.tap_out_at ? String(lastAssignment.tap_out_at) : nowIso,
        input.keyNumber
      );

      db.prepare('UPDATE members SET open_key = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(
        lockerCode,
        nowMs,
        input.actorLabel,
        memberId
      );

      insertMemberAuditRow(
        db,
        memberId,
        input.actorLabel,
        'Koreksi Status Kunci Loker',
        `Pengembalian kunci ${lockerCode} dibatalkan ke Menunggu Pengembalian. Alasan: ${cleanReason}`,
        nowMs
      );

      insertActivityRow(
        db,
        {
          id: makeId('act-corr', nowMs),
          type: 'warning',
          eventType: 'locker_correction',
          eventLabel: `Koreksi Status Kunci ${lockerCode} -> Menunggu Pengembalian`,
          needsAttention: true,
          memberName,
          memberId,
          facility: 'Gym & Fitness Center',
          lockerCode,
          keyNumber: input.keyNumber,
          actor: input.actorLabel,
          reason: cleanReason,
          deviceName: 'Dashboard Admin',
          timestamp: nowIso,
        },
        nowMs
      );

      insertAuditRow(
        db,
        input.actorLabel,
        'Koreksi Pengembalian Kunci',
        `Kunci ${lockerCode} · ${memberName}`,
        `Mengembalikan status kunci ${lockerCode} dari Tersedia ke Menunggu Pengembalian. Alasan: ${cleanReason}`,
        nowMs
      );

      return getFullState(db, nowMs);
    }

    if (input.action === 'set_maintenance') {
      if (currentStatus === 'in_use' || currentStatus === 'assigned' || currentStatus === 'return_pending') {
        throw new DomainError(
          `Kunci ${lockerCode} masih dipegang anggota (${locker.holder_name}). Konfirmasi pengembalian terlebih dahulu sebelum perawatan.`,
          409,
          'LOCKER_IN_USE'
        );
      }
      db.prepare(`
        UPDATE lockers
        SET status = 'maintenance',
            maintenance_reason = ?,
            holder_member_id = NULL,
            holder_institutional_id = NULL,
            holder_name = NULL,
            holder_photo_url = NULL,
            session_id = NULL,
            taken_at = NULL,
            tap_out_at = NULL
        WHERE key_number = ?
      `).run(cleanReason, input.keyNumber);

      insertActivityRow(
        db,
        {
          id: makeId('act-mnt', nowMs),
          type: 'warning',
          eventType: 'admin_action',
          eventLabel: `Kunci ${lockerCode} Masuk Perawatan`,
          memberName: 'Sistem Inventaris Kunci',
          facility: 'Gym & Fitness Center',
          lockerCode,
          keyNumber: input.keyNumber,
          actor: input.actorLabel,
          reason: cleanReason,
          deviceName: 'Dashboard Admin',
          timestamp: nowIso,
        },
        nowMs
      );

      insertAuditRow(
        db,
        input.actorLabel,
        'Perawatan Kunci Loker',
        `Kunci ${lockerCode}`,
        `Kunci ${lockerCode} dinonaktifkan untuk perawatan. Alasan: ${cleanReason}`,
        nowMs
      );

      return getFullState(db, nowMs);
    }

    if (input.action === 'finish_maintenance' || input.action === 'restore_lost_to_available') {
      db.prepare(`
        UPDATE lockers
        SET status = 'available',
            maintenance_reason = NULL,
            holder_member_id = NULL,
            holder_institutional_id = NULL,
            holder_name = NULL,
            holder_photo_url = NULL,
            session_id = NULL,
            taken_at = NULL,
            tap_out_at = NULL
        WHERE key_number = ?
      `).run(input.keyNumber);

      insertActivityRow(
        db,
        {
          id: makeId('act-avail', nowMs),
          type: 'success',
          eventType: 'locker_correction',
          eventLabel: `Kunci ${lockerCode} Diaktifkan Kembali (Tersedia)`,
          memberName: 'Sistem Inventaris Kunci',
          facility: 'Gym & Fitness Center',
          lockerCode,
          keyNumber: input.keyNumber,
          actor: input.actorLabel,
          reason: cleanReason,
          deviceName: 'Dashboard Admin',
          timestamp: nowIso,
        },
        nowMs
      );

      insertAuditRow(
        db,
        input.actorLabel,
        'Aktifkan Kunci Loker Kembali',
        `Kunci ${lockerCode}`,
        `Kunci ${lockerCode} kembali ke status Tersedia. Catatan: ${cleanReason}`,
        nowMs
      );

      return getFullState(db, nowMs);
    }

    throw new DomainError('Aksi koreksi tidak dikenali.', 400, 'UNKNOWN_ACTION');
  });
}

export function markLockerLost(
  db: DatabaseSync,
  input: {
    keyNumber: number;
    note: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  return withTransaction(db, () => {
    const locker = db
      .prepare('SELECT * FROM lockers WHERE key_number = ?')
      .get(input.keyNumber) as Record<string, unknown> | undefined;

    if (!locker || !locker.holder_member_id) {
      throw new DomainError(
        `Kunci #${input.keyNumber} tidak sedang dipegang oleh anggota mana pun.`,
        409,
        'LOCKER_NO_HOLDER'
      );
    }

    const holderId = String(locker.holder_member_id);
    const holderName = String(locker.holder_name ?? 'Anggota');
    const lockerCode = String(locker.code);

    db.prepare("UPDATE lockers SET status = 'lost_key' WHERE key_number = ?").run(input.keyNumber);

    db.prepare(`
      UPDATE locker_assignments
      SET status = 'lost',
          note = ?
      WHERE key_number = ? AND status IN ('assigned', 'in_use', 'return_pending')
    `).run(`Hilang: ${input.note}`, input.keyNumber);

    db.prepare(`
      INSERT INTO fines (
        id, member_id, member_name, locker_code, type, amount, status, reason, created_at, created_ms
      ) VALUES (?, ?, ?, ?, 'lost_key', ?, 'unpaid', ?, ?, ?)
    `).run(makeId('fine', nowMs), holderId, holderName, lockerCode, LOST_KEY_FINE_AMOUNT, input.note, nowIso, nowMs);

    db.prepare(`
      UPDATE members
      SET open_key = NULL,
          fine_status = 'unpaid',
          updated_at = ?,
          updated_by = ?
      WHERE id = ?
    `).run(nowMs, input.actorLabel, holderId);

    insertMemberAuditRow(
      db,
      holderId,
      input.actorLabel,
      'Tandai Kunci Loker Hilang',
      `Kunci ${lockerCode} hilang. Denda ${formatRupiah(LOST_KEY_FINE_AMOUNT)} diterbitkan. Catatan: ${input.note}`,
      nowMs
    );

    insertActivityRow(
      db,
      {
        id: makeId('act-lost', nowMs),
        type: 'warning',
        eventType: 'admin_action',
        eventLabel: `Kunci ${lockerCode} Ditandai Hilang · Denda ${formatRupiah(LOST_KEY_FINE_AMOUNT)}`,
        needsAttention: true,
        memberName: holderName,
        memberId: holderId,
        facility: 'Gym & Fitness Center',
        lockerCode,
        keyNumber: input.keyNumber,
        actor: input.actorLabel,
        reason: input.note,
        deviceName: 'Dashboard Admin',
        timestamp: nowIso,
      },
      nowMs
    );

    insertAuditRow(
      db,
      input.actorLabel,
      'Tandai Kunci Loker Hilang',
      `${holderId} · Kunci ${lockerCode}`,
      `Denda ${formatRupiah(LOST_KEY_FINE_AMOUNT)} diterbitkan untuk ${holderName}. Catatan: ${input.note}`,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function resolveFine(
  db: DatabaseSync,
  input: {
    fineId: string;
    action: 'paid' | 'waived' | 'cancelled';
    reason?: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  return withTransaction(db, () => {
    const fine = db.prepare('SELECT * FROM fines WHERE id = ?').get(input.fineId) as
      | Record<string, unknown>
      | undefined;

    if (!fine) {
      throw new DomainError('Data denda tidak ditemukan.', 404, 'FINE_NOT_FOUND');
    }

    const memberId = String(fine.member_id);
    const memberName = String(fine.member_name);
    const lockerCode = String(fine.locker_code);
    const amount = Number(fine.amount);
    const nextReason = input.reason?.trim() || (fine.reason ? String(fine.reason) : null);

    db.prepare(`
      UPDATE fines
      SET status = ?, reason = ?, updated_at = ?, updated_by = ?
      WHERE id = ?
    `).run(input.action, nextReason, nowIso, input.actorLabel, input.fineId);

    const unpaidRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM fines WHERE member_id = ? AND status = 'unpaid'")
      .get(memberId) as { cnt: number };

    db.prepare('UPDATE members SET fine_status = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(
      unpaidRow.cnt > 0 ? 'unpaid' : 'none',
      nowMs,
      input.actorLabel,
      memberId
    );

    if (input.action === 'paid' || input.action === 'cancelled') {
      db.prepare(`
        UPDATE lockers
        SET status = 'available',
            holder_member_id = NULL,
            holder_institutional_id = NULL,
            holder_name = NULL,
            holder_photo_url = NULL,
            session_id = NULL,
            taken_at = NULL,
            tap_out_at = NULL
        WHERE code = ? AND status = 'lost_key'
      `).run(lockerCode);
    }

    const actionText =
      input.action === 'paid'
        ? 'Pelunasan Denda Kunci Loker'
        : input.action === 'waived'
        ? 'Bebaskan Denda (Admin)'
        : 'Batalkan Denda (Admin)';

    insertMemberAuditRow(
      db,
      memberId,
      input.actorLabel,
      actionText,
      `Denda kunci ${lockerCode} (${formatRupiah(amount)}) status: ${input.action}.${nextReason ? ` Catatan: ${nextReason}` : ''}`,
      nowMs
    );

    insertAuditRow(
      db,
      input.actorLabel,
      actionText,
      `${memberId} · Kunci ${lockerCode}`,
      `${memberName} · ${formatRupiah(amount)} (${input.action}).${nextReason ? ` Alasan: ${nextReason}` : ''}`,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function closeSessionManual(
  db: DatabaseSync,
  input: {
    sessionId: string;
    reason: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  return withTransaction(db, () => {
    const sess = db
      .prepare('SELECT * FROM attendance_sessions WHERE session_id = ?')
      .get(input.sessionId) as Record<string, unknown> | undefined;

    if (!sess) {
      throw new DomainError('Sesi kehadiran tidak ditemukan.', 404, 'SESSION_NOT_FOUND');
    }

    const startMs = Date.parse(String(sess.checked_in_at));
    const durationSeconds = Number.isNaN(startMs) ? 0 : Math.max(0, Math.floor((nowMs - startMs) / 1000));
    const memberId = String(sess.member_id);
    const memberName = String(sess.member_name);
    const lockerNum = sess.locker_number != null ? Number(sess.locker_number) : null;

    db.prepare(`
      UPDATE attendance_sessions
      SET event = 'tap_out',
          status = 'completed',
          check_out_at = ?,
          duration_seconds = ?,
          closed_by = 'staff',
          closed_reason = ?
      WHERE session_id = ?
    `).run(nowIso, durationSeconds, input.reason, input.sessionId);

    db.prepare("UPDATE members SET gym_presence = 'outside', updated_at = ? WHERE id = ?").run(
      nowMs,
      memberId
    );

    // Note: Closing session manually does NOT auto-return the locker key; it transitions to return_pending!
    if (lockerNum) {
      db.prepare(`
        UPDATE lockers
        SET status = 'return_pending',
            tap_out_at = ?
        WHERE key_number = ? AND holder_member_id = ? AND status IN ('assigned', 'in_use')
      `).run(nowIso, lockerNum, memberId);

      db.prepare(`
        UPDATE locker_assignments
        SET status = 'return_pending',
            tap_out_at = ?,
            duration_seconds = ?
        WHERE key_number = ? AND member_id = ? AND status IN ('assigned', 'in_use')
      `).run(nowIso, durationSeconds, lockerNum, memberId);
    }

    insertAuditRow(
      db,
      input.actorLabel,
      'Tutup Sesi Manual',
      `${memberId} · ${memberName}`,
      `Sesi di ${String(sess.facility)} ditutup manual. Alasan: ${input.reason}`,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function autoCloseOverdueSessionsDb(
  db: DatabaseSync,
  actorLabel: string,
  nowMs: number = Date.now()
): { closedCount: number; state: FullAppState } {
  const nowIso = new Date(nowMs).toISOString();

  return withTransaction(db, () => {
    const openRows = db
      .prepare("SELECT * FROM attendance_sessions WHERE status IN ('active', 'overtime')")
      .all() as Array<Record<string, unknown>>;

    if (openRows.length === 0) {
      return { closedCount: 0, state: getFullState(db, nowMs) };
    }

    for (const s of openRows) {
      const startMs = Date.parse(String(s.checked_in_at));
      const durationSeconds = Number.isNaN(startMs) ? 0 : Math.max(0, Math.floor((nowMs - startMs) / 1000));
      const memberId = String(s.member_id);
      const lockerNum = s.locker_number != null ? Number(s.locker_number) : null;

      db.prepare(`
        UPDATE attendance_sessions
        SET event = 'tap_out',
            status = 'auto_closed',
            check_out_at = ?,
            duration_seconds = ?,
            closed_by = 'system',
            closed_reason = 'Ditutup otomatis sistem pada jam tutup operasional tanpa tap keluar.',
            flagged_for_review = 1,
            flag_note = 'Perlu tinjauan petugas (tidak tap keluar)'
        WHERE session_id = ?
      `).run(nowIso, durationSeconds, String(s.session_id));

      db.prepare("UPDATE members SET gym_presence = 'outside' WHERE id = ?").run(memberId);

      if (lockerNum) {
        db.prepare(`
          UPDATE lockers
          SET status = 'return_pending',
              tap_out_at = ?
          WHERE key_number = ? AND holder_member_id = ? AND status IN ('assigned', 'in_use')
        `).run(nowIso, lockerNum, memberId);

        db.prepare(`
          UPDATE locker_assignments
          SET status = 'return_pending',
              tap_out_at = ?,
              duration_seconds = ?,
              note = 'Sesi ditutup otomatis pada jam tutup · kunci loker menunggu pengembalian.'
          WHERE key_number = ? AND member_id = ? AND status IN ('assigned', 'in_use')
        `).run(nowIso, durationSeconds, lockerNum, memberId);
      }
    }

    insertAuditRow(
      db,
      actorLabel,
      'Auto-Tutup Jam Tutup',
      `${openRows.length} Sesi Gym`,
      'Sesi terbuka tanpa tap keluar ditutup otomatis sistem dan kunci loker ditandai Menunggu Pengembalian.',
      nowMs
    );

    return { closedCount: openRows.length, state: getFullState(db, nowMs) };
  });
}

export function createMemberDb(
  db: DatabaseSync,
  newMember: MemberRecord,
  actorLabel: string,
  nowMs: number = Date.now()
): FullAppState {
  return withTransaction(db, () => {
    db.prepare(`
      INSERT INTO members (
        id, name, photo_url, photo_consent_at, category, institutional_id,
        institutional_id_approved, faculty_or_unit, phone, email, birth_date, gender,
        address, emergency_contact_name, emergency_contact_phone, registered_at,
        account_status, rfid_uid, membership_status, membership_plan_id,
        membership_plan_name, membership_starts_at, membership_ends_at,
        gym_presence, open_key, fine_status, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newMember.id,
      newMember.name,
      newMember.photoUrl ?? null,
      newMember.photoConsentAt ?? null,
      newMember.category,
      newMember.institutionalId,
      newMember.institutionalIdApproved === false ? 0 : 1,
      newMember.facultyOrUnit,
      newMember.phone,
      newMember.email ?? null,
      newMember.birthDate,
      newMember.gender ?? null,
      newMember.address ?? null,
      newMember.emergencyContactName ?? null,
      newMember.emergencyContactPhone ?? null,
      newMember.registeredAt,
      newMember.accountStatus,
      newMember.rfidUid,
      newMember.membership.status,
      newMember.membership.planId,
      newMember.membership.planName,
      newMember.membership.startsAt,
      newMember.membership.endsAt,
      newMember.gymPresence ?? 'outside',
      newMember.openKey ?? null,
      newMember.fineStatus ?? 'none',
      nowMs,
      actorLabel
    );

    for (const c of newMember.cards) {
      db.prepare(`
        INSERT INTO rfid_cards (member_id, uid, status, issued_date, revoked_date, reason)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(newMember.id, c.uid, c.status, c.issuedDate, c.revokedDate ?? null, c.reason ?? null);
    }

    newMember.membershipHistory.forEach((mh, idx) => {
      db.prepare(`
        INSERT INTO membership_history (
          id, member_id, plan_id, plan_name, starts_at, ends_at, state,
          payment_status, amount_paid, payment_method, created_at, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        mh.id,
        newMember.id,
        mh.planId,
        mh.planName,
        mh.startsAt,
        mh.endsAt,
        mh.state,
        mh.paymentStatus,
        mh.amountPaid,
        mh.paymentMethod,
        mh.createdAt,
        newMember.membershipHistory.length - idx
      );
    });

    for (const ma of newMember.auditTrail) {
      insertMemberAuditRow(db, newMember.id, ma.actor, ma.action, ma.detail, nowMs);
    }

    insertAuditRow(
      db,
      actorLabel,
      'Registrasi Anggota Baru',
      `${newMember.id} · ${newMember.name}`,
      `Kategori ${newMember.category}, Paket ${newMember.membership.planName}${newMember.rfidUid ? `, RFID ${newMember.rfidUid}` : ', tanpa kartu RFID'}`,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function updateMemberDb(
  db: DatabaseSync,
  input: {
    memberId: string;
    patch: Partial<MemberRecord>;
    auditAction: string;
    auditDetail: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  return withTransaction(db, () => {
    const row = db.prepare('SELECT * FROM members WHERE id = ?').get(input.memberId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      throw new DomainError('Anggota tidak ditemukan.', 404, 'MEMBER_NOT_FOUND');
    }

    const p = input.patch;
    db.prepare(`
      UPDATE members
      SET name = COALESCE(?, name),
          category = COALESCE(?, category),
          institutional_id = COALESCE(?, institutional_id),
          photo_url = CASE WHEN ? IS NULL THEN photo_url WHEN ? = '' THEN NULL ELSE ? END,
          photo_consent_at = COALESCE(?, photo_consent_at),
          faculty_or_unit = COALESCE(?, faculty_or_unit),
          phone = COALESCE(?, phone),
          email = COALESCE(?, email),
          birth_date = COALESCE(?, birth_date),
          gender = COALESCE(?, gender),
          address = COALESCE(?, address),
          emergency_contact_name = COALESCE(?, emergency_contact_name),
          emergency_contact_phone = COALESCE(?, emergency_contact_phone),
          account_status = COALESCE(?, account_status),
          updated_at = ?,
          updated_by = ?
      WHERE id = ?
    `).run(
      p.name ?? null,
      p.category ?? null,
      p.institutionalId ?? null,
      p.photoUrl ?? null,
      p.photoUrl ?? null,
      p.photoUrl ?? null,
      p.photoConsentAt ?? null,
      p.facultyOrUnit ?? null,
      p.phone ?? null,
      p.email ?? null,
      p.birthDate ?? null,
      p.gender ?? null,
      p.address ?? null,
      p.emergencyContactName ?? null,
      p.emergencyContactPhone ?? null,
      p.accountStatus ?? null,
      nowMs,
      input.actorLabel,
      input.memberId
    );

    insertMemberAuditRow(db, input.memberId, input.actorLabel, input.auditAction, input.auditDetail, nowMs);
    insertAuditRow(
      db,
      input.actorLabel,
      input.auditAction,
      `${input.memberId} · ${p.name ?? String(row.name)}`,
      input.auditDetail,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function deleteMemberDb(
  db: DatabaseSync,
  memberId: string,
  actorLabel: string,
  nowMs: number = Date.now()
): FullAppState {
  return withTransaction(db, () => {
    const row = db.prepare(
      'SELECT id, name, gym_presence, open_key FROM members WHERE id = ?'
    ).get(memberId) as
      | { id: string; name: string; gym_presence: string; open_key: string | null }
      | undefined;
    if (!row) {
      throw new DomainError('Anggota tidak ditemukan.', 404, 'MEMBER_NOT_FOUND');
    }
    const activeLockerAssignment = db.prepare(`
      SELECT 1 FROM locker_assignments
      WHERE member_id = ? AND status IN ('assigned', 'in_use', 'return_pending')
      LIMIT 1
    `).get(memberId);
    if (row.gym_presence === 'inside' || row.open_key || activeLockerAssignment) {
      throw new DomainError(
        'Anggota masih berada di dalam gym atau memegang kunci loker. Selesaikan kunjungan dan pengembalian kunci sebelum menghapus.',
        409,
        'MEMBER_HAS_ACTIVE_PRESENCE'
      );
    }

    db.prepare('DELETE FROM activity_logs WHERE member_id = ?').run(memberId);
    db.prepare(`
      UPDATE lockers
      SET holder_member_id = NULL,
          holder_institutional_id = NULL,
          holder_name = NULL,
          holder_photo_url = NULL,
          session_id = NULL,
          taken_at = NULL,
          tap_out_at = NULL
      WHERE holder_member_id = ?
    `).run(memberId);
    db.prepare('DELETE FROM members WHERE id = ?').run(memberId);
    insertAuditRow(
      db,
      actorLabel,
      'Hapus Anggota Permanen',
      `${row.id} · ${row.name}`,
      'Data anggota, kartu RFID, dan seluruh riwayat terkait dihapus permanen oleh Admin.',
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function enrollMemberCardDb(
  db: DatabaseSync,
  input: {
    memberId: string;
    newUid: string;
    replaceOldUid?: string | null;
    reason?: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const cleanUid = input.newUid.trim().toUpperCase();
  const todayIso = getWibDateKey(nowMs) || '2026-11-28';

  return withTransaction(db, () => {
    const member = db.prepare('SELECT id, name FROM members WHERE id = ?').get(input.memberId) as
      | { id: string; name: string }
      | undefined;
    if (!member) {
      throw new DomainError('Anggota tidak ditemukan.', 404, 'MEMBER_NOT_FOUND');
    }

    if (input.replaceOldUid) {
      db.prepare(`
        UPDATE rfid_cards
        SET status = 'Diganti', revoked_date = ?, reason = ?
        WHERE member_id = ? AND uid = ?
      `).run(todayIso, input.reason ?? 'Diganti kartu baru', input.memberId, input.replaceOldUid);
    } else {
      db.prepare(`
        UPDATE rfid_cards
        SET status = 'Diganti', revoked_date = ?, reason = ?
        WHERE member_id = ? AND status = 'Aktif'
      `).run(todayIso, input.reason ?? 'Diganti kartu baru', input.memberId);
    }

    db.prepare(`
      INSERT INTO rfid_cards (member_id, uid, status, issued_date)
      VALUES (?, ?, 'Aktif', ?)
    `).run(input.memberId, cleanUid, todayIso);

    db.prepare('UPDATE members SET rfid_uid = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(
      cleanUid,
      nowMs,
      input.actorLabel,
      input.memberId
    );

    const action = input.replaceOldUid ? 'Ganti Kartu RFID' : 'Daftarkan Kartu RFID';
    const detail = input.replaceOldUid
      ? `UID baru ${cleanUid} menggantikan UID ${input.replaceOldUid}${input.reason ? ` (${input.reason})` : ''}.`
      : `UID baru ${cleanUid} ditautkan ke profil anggota.`;

    insertMemberAuditRow(db, input.memberId, input.actorLabel, action, detail, nowMs);
    insertAuditRow(db, input.actorLabel, action, `${member.id} · ${member.name}`, detail, nowMs);

    return getFullState(db, nowMs);
  });
}

export function updateCardStatusDb(
  db: DatabaseSync,
  input: {
    memberId: string;
    uid: string;
    nextStatus: CardStatus;
    reason?: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const todayIso = getWibDateKey(nowMs) || '2026-11-28';

  return withTransaction(db, () => {
    if (!['Aktif', 'Diblokir', 'Hilang', 'Diganti'].includes(input.nextStatus)) {
      throw new DomainError('Status kartu tidak valid.', 400, 'INVALID_CARD_STATUS');
    }

    const member = db.prepare('SELECT id, name FROM members WHERE id = ?').get(input.memberId) as
      | { id: string; name: string }
      | undefined;
    if (!member) {
      throw new DomainError('Anggota tidak ditemukan.', 404, 'MEMBER_NOT_FOUND');
    }

    const card = db
      .prepare('SELECT uid FROM rfid_cards WHERE member_id = ? AND uid = ?')
      .get(input.memberId, input.uid) as { uid: string } | undefined;
    if (!card) {
      throw new DomainError('Kartu RFID tidak ditemukan.', 404, 'CARD_NOT_FOUND');
    }

    const updateResult = db.prepare(`
      UPDATE rfid_cards
      SET status = ?,
          revoked_date = ?,
          reason = ?
      WHERE member_id = ? AND uid = ?
    `).run(
      input.nextStatus,
      input.nextStatus === 'Aktif' ? null : todayIso,
      input.nextStatus === 'Aktif' ? null : input.reason?.trim() || null,
      input.memberId,
      input.uid
    );
    if (updateResult.changes !== 1) {
      throw new DomainError('Kartu RFID tidak ditemukan.', 404, 'CARD_NOT_FOUND');
    }

    const activeCard = db
      .prepare("SELECT uid FROM rfid_cards WHERE member_id = ? AND status = 'Aktif' ORDER BY id DESC LIMIT 1")
      .get(input.memberId) as { uid: string } | undefined;

    db.prepare('UPDATE members SET rfid_uid = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(
      activeCard?.uid ?? '',
      nowMs,
      input.actorLabel,
      input.memberId
    );

    const action =
      input.nextStatus === 'Aktif'
        ? 'Buka Blokir Kartu'
        : input.nextStatus === 'Diblokir'
          ? 'Blokir Kartu'
          : input.nextStatus === 'Hilang'
            ? 'Tandai Kartu Hilang'
            : 'Tandai Kartu Diganti';
    const detail = `Kartu UID ${input.uid} diubah menjadi ${input.nextStatus}${input.reason ? ` (${input.reason})` : ''}.`;

    insertMemberAuditRow(db, input.memberId, input.actorLabel, action, detail, nowMs);
    insertAuditRow(db, input.actorLabel, action, `${member.id} · ${member.name}`, detail, nowMs);

    return getFullState(db, nowMs);
  });
}

export function renewOrChangePlanDb(
  db: DatabaseSync,
  input: {
    memberId: string;
    pkg: MembershipPackage;
    mode: 'renew' | 'change';
    paymentStatus: PaymentStatus;
    paymentMethod: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const todayIso = getWibDateKey(nowMs) || '2026-11-28';

  return withTransaction(db, () => {
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(input.memberId) as
      | Record<string, unknown>
      | undefined;
    if (!member) {
      throw new DomainError('Anggota tidak ditemukan.', 404, 'MEMBER_NOT_FOUND');
    }

    const startsAt =
      input.mode === 'renew' &&
      String(member.membership_status) === 'active' &&
      String(member.membership_ends_at) >= todayIso
        ? String(member.membership_ends_at)
        : todayIso;
    const endsAt = addMonthsToIsoDate(startsAt, input.pkg.durationMonths);
    const amountPaid = input.paymentStatus === 'Belum dibayar' ? 0 : input.pkg.priceAmount;

    db.prepare(`
      UPDATE members
      SET membership_status = 'active',
          membership_plan_id = ?,
          membership_plan_name = ?,
          membership_starts_at = ?,
          membership_ends_at = ?,
          updated_at = ?,
          updated_by = ?
      WHERE id = ?
    `).run(input.pkg.id, input.pkg.name, startsAt, endsAt, nowMs, input.actorLabel, input.memberId);

    const maxSort = db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM membership_history WHERE member_id = ?')
      .get(input.memberId) as { m: number };

    db.prepare(`
      INSERT INTO membership_history (
        id, member_id, plan_id, plan_name, starts_at, ends_at, state,
        payment_status, amount_paid, payment_method, created_at, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)
    `).run(
      makeId('mh', nowMs),
      input.memberId,
      input.pkg.id,
      input.pkg.name,
      startsAt,
      endsAt,
      input.paymentStatus,
      amountPaid,
      input.paymentMethod,
      todayIso,
      (maxSort?.m ?? 0) + 1
    );

    const action = input.mode === 'renew' ? 'Perpanjang Membership' : 'Ubah Paket Membership';
    const detail = `${input.pkg.name} (${startsAt} s/d ${endsAt}) · ${input.paymentStatus} via ${input.paymentMethod}`;

    insertMemberAuditRow(db, input.memberId, input.actorLabel, action, detail, nowMs);
    insertAuditRow(db, input.actorLabel, action, `${String(member.id)} · ${String(member.name)}`, detail, nowMs);

    return getFullState(db, nowMs);
  });
}

export function cancelMembershipDb(
  db: DatabaseSync,
  input: {
    memberId: string;
    reason: string;
    actorLabel: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  return withTransaction(db, () => {
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(input.memberId) as
      | Record<string, unknown>
      | undefined;
    if (!member) {
      throw new DomainError('Anggota tidak ditemukan.', 404, 'MEMBER_NOT_FOUND');
    }

    db.prepare(`
      UPDATE members
      SET membership_status = 'cancelled',
          updated_at = ?,
          updated_by = ?
      WHERE id = ?
    `).run(nowMs, input.actorLabel, input.memberId);

    db.prepare(`
      UPDATE membership_history
      SET state = 'cancelled'
      WHERE id = (
        SELECT id FROM membership_history
        WHERE member_id = ?
        ORDER BY sort_order DESC, created_at DESC
        LIMIT 1
      )
    `).run(input.memberId);

    const detail = `Paket ${String(member.membership_plan_name)} dibatalkan. Alasan: ${input.reason}`;
    insertMemberAuditRow(db, input.memberId, input.actorLabel, 'Batalkan Membership', detail, nowMs);
    insertAuditRow(db, input.actorLabel, 'Batalkan Membership', `${String(member.id)} · ${String(member.name)}`, detail, nowMs);

    return getFullState(db, nowMs);
  });
}

export function savePackageDb(
  db: DatabaseSync,
  plan: MembershipPackage,
  isNew: boolean,
  actorLabel: string,
  nowMs: number = Date.now()
): FullAppState {
  return withTransaction(db, () => {
    if (isNew) {
      const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM packages').get() as { m: number };
      db.prepare(`
        INSERT INTO packages (
          id, name, audience, eligible_categories_json, duration, duration_months,
          price_amount, price_display, recommended, active, benefits_json, cta_label, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        plan.id,
        plan.name,
        plan.audience,
        JSON.stringify(plan.eligibleCategories),
        plan.duration,
        plan.durationMonths,
        plan.priceAmount,
        plan.priceDisplay,
        plan.recommended ? 1 : 0,
        plan.active ? 1 : 0,
        JSON.stringify(plan.benefits),
        plan.ctaLabel,
        (maxSort?.m ?? 0) + 1
      );
    } else {
      db.prepare(`
        UPDATE packages
        SET name = ?, audience = ?, eligible_categories_json = ?, duration = ?,
            duration_months = ?, price_amount = ?, price_display = ?, recommended = ?,
            active = ?, benefits_json = ?, cta_label = ?
        WHERE id = ?
      `).run(
        plan.name,
        plan.audience,
        JSON.stringify(plan.eligibleCategories),
        plan.duration,
        plan.durationMonths,
        plan.priceAmount,
        plan.priceDisplay,
        plan.recommended ? 1 : 0,
        plan.active ? 1 : 0,
        JSON.stringify(plan.benefits),
        plan.ctaLabel,
        plan.id
      );
    }

    insertAuditRow(
      db,
      actorLabel,
      isNew ? 'Buat Paket Membership' : 'Ubah Paket Membership',
      plan.name,
      `${plan.priceDisplay} · ${plan.duration} · Kategori: ${plan.eligibleCategories.join(', ')}`,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function togglePackageDb(
  db: DatabaseSync,
  planId: string,
  actorLabel: string,
  nowMs: number = Date.now()
): FullAppState {
  return withTransaction(db, () => {
    const pkg = db.prepare('SELECT id, name, active FROM packages WHERE id = ?').get(planId) as
      | { id: string; name: string; active: number }
      | undefined;
    if (!pkg) {
      throw new DomainError('Paket membership tidak ditemukan.', 404, 'PACKAGE_NOT_FOUND');
    }

    const nextActive = pkg.active ? 0 : 1;
    db.prepare('UPDATE packages SET active = ? WHERE id = ?').run(nextActive, planId);

    insertAuditRow(
      db,
      actorLabel,
      nextActive ? 'Aktifkan Paket Membership' : 'Nonaktifkan Paket Membership',
      pkg.name,
      nextActive
        ? 'Paket kembali tersedia untuk pendaftaran baru.'
        : 'Paket disembunyikan dari pendaftaran baru; keanggotaan lama tetap berjalan.',
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function toggleDeviceDb(
  db: DatabaseSync,
  deviceId: string,
  reason: string | undefined,
  actorLabel: string,
  nowMs: number = Date.now()
): FullAppState {
  return withTransaction(db, () => {
    const dev = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId) as
      | Record<string, unknown>
      | undefined;
    if (!dev) {
      throw new DomainError('Perangkat tidak ditemukan.', 404, 'DEVICE_NOT_FOUND');
    }

    const restoring = dev.status === 'disabled' || dev.status === 'offline';
    db.prepare('UPDATE devices SET status = ?, last_heartbeat = ?, last_error_code = ? WHERE id = ?').run(
      restoring ? 'online' : 'disabled',
      restoring ? 'Baru saja' : 'Dinonaktifkan Admin',
      null,
      deviceId
    );

    insertAuditRow(
      db,
      actorLabel,
      restoring ? 'Aktifkan Perangkat' : 'Nonaktifkan Perangkat',
      String(dev.name),
      restoring
        ? `${String(dev.name)} kembali aktif (Online).`
        : `${String(dev.name)} dinonaktifkan. Alasan: ${reason ?? '-'}`,
      nowMs
    );

    return getFullState(db, nowMs);
  });
}

export function recordRejectionDb(
  db: DatabaseSync,
  input: {
    reason: RejectionReason | string;
    memberName: string;
    facilityName?: string;
    deviceName?: string;
    errorCode?: string;
    nowMs?: number;
  }
): FullAppState {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  return withTransaction(db, () => {
    insertActivityRow(
      db,
      {
        id: makeId('act-rej', nowMs),
        type: 'rejected',
        eventType: 'rejection',
        eventLabel: input.reason,
        needsAttention: true,
        memberName: input.memberName,
        facility: input.facilityName ?? 'Gym & Fitness Center',
        reason: input.reason,
        deviceName: input.deviceName ?? 'Perangkat RFID Pintu Masuk Gym',
        errorCode: input.errorCode,
        timestamp: nowIso,
      },
      nowMs
    );
    return getFullState(db, nowMs);
  });
}

export { TOTAL_LOCKER_KEYS };
