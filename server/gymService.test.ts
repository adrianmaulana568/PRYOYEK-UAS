import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  createTestInitialActivityFeed,
  createTestInitialFines,
  createTestInitialLockers,
  createTestInitialSessions,
  TEST_AUDIT_LOGS,
  INITIAL_DEVICES,
  INITIAL_MEMBERSHIP_PACKAGES,
  TEST_MEMBERS,
} from '../src/data/mockData.ts';

export const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'ub_sport_center.db');

export function openDatabase(dbPath: string = DEFAULT_DB_PATH): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA busy_timeout = 5000;');

  initializeSchema(db);
  if (dbPath === ':memory:') {
    seedIfEmpty(db);
  } else {
    seedCleanDefaults(db);
  }

  return db;
}

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      photo_url TEXT,
      photo_consent_at TEXT,
      category TEXT NOT NULL,
      institutional_id TEXT NOT NULL,
      institutional_id_approved INTEGER NOT NULL DEFAULT 1,
      faculty_or_unit TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      birth_date TEXT NOT NULL,
      gender TEXT,
      address TEXT,
      emergency_contact_name TEXT,
      emergency_contact_phone TEXT,
      registered_at TEXT NOT NULL,
      account_status TEXT NOT NULL,
      rfid_uid TEXT NOT NULL DEFAULT '',
      membership_status TEXT NOT NULL,
      membership_plan_id TEXT NOT NULL,
      membership_plan_name TEXT NOT NULL,
      membership_starts_at TEXT NOT NULL,
      membership_ends_at TEXT NOT NULL,
      gym_presence TEXT NOT NULL DEFAULT 'outside',
      open_key TEXT,
      fine_status TEXT NOT NULL DEFAULT 'none',
      updated_at INTEGER,
      updated_by TEXT
    );

    CREATE TABLE IF NOT EXISTS rfid_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      uid TEXT NOT NULL,
      status TEXT NOT NULL,
      issued_date TEXT NOT NULL,
      revoked_date TEXT,
      reason TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_rfid_cards_uid ON rfid_cards(uid);
    CREATE INDEX IF NOT EXISTS idx_rfid_cards_member ON rfid_cards(member_id);

    CREATE TABLE IF NOT EXISTS membership_history (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      state TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      amount_paid INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      created_at TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS member_audit_trail (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      timestamp TEXT NOT NULL,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lockers (
      key_number INTEGER PRIMARY KEY CHECK (key_number BETWEEN 1 AND 40),
      code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL,
      holder_member_id TEXT REFERENCES members(id) ON DELETE SET NULL,
      holder_institutional_id TEXT,
      holder_name TEXT,
      holder_photo_url TEXT,
      session_id TEXT,
      taken_at TEXT,
      tap_out_at TEXT,
      maintenance_reason TEXT
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      session_id TEXT PRIMARY KEY,
      event TEXT NOT NULL,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      member_name TEXT NOT NULL,
      member_institutional_id TEXT,
      member_photo_url TEXT,
      facility_id TEXT NOT NULL,
      facility TEXT NOT NULL,
      locker_number INTEGER,
      checked_in_at TEXT NOT NULL,
      check_out_at TEXT,
      duration_seconds INTEGER,
      status TEXT NOT NULL,
      closed_by TEXT,
      closed_reason TEXT,
      flagged_for_review INTEGER NOT NULL DEFAULT 0,
      flag_note TEXT,
      membership_status TEXT NOT NULL,
      membership_ends_at TEXT NOT NULL,
      device_name TEXT NOT NULL,
      created_ms INTEGER NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_one_open_session_per_member
      ON attendance_sessions(member_id)
      WHERE status IN ('active', 'overtime');

    CREATE TABLE IF NOT EXISTS locker_assignments (
      id TEXT PRIMARY KEY,
      key_number INTEGER NOT NULL REFERENCES lockers(key_number),
      locker_code TEXT NOT NULL,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      member_institutional_id TEXT,
      member_name TEXT NOT NULL,
      session_id TEXT,
      taken_at TEXT NOT NULL,
      tap_out_at TEXT,
      duration_seconds INTEGER,
      returned_at TEXT,
      confirmed_at TEXT,
      confirmed_by TEXT,
      status TEXT NOT NULL,
      note TEXT,
      created_ms INTEGER NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_assignment_per_locker
      ON locker_assignments(key_number)
      WHERE status IN ('assigned', 'in_use', 'return_pending');

    CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_assignment_per_member
      ON locker_assignments(member_id)
      WHERE status IN ('assigned', 'in_use', 'return_pending');

    CREATE TABLE IF NOT EXISTS fines (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      member_name TEXT NOT NULL,
      locker_code TEXT NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      status TEXT NOT NULL,
      reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT,
      updated_by TEXT,
      created_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      last_heartbeat TEXT NOT NULL,
      last_error_code TEXT,
      scans_today INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      audience TEXT NOT NULL,
      eligible_categories_json TEXT NOT NULL,
      duration TEXT NOT NULL,
      duration_months INTEGER NOT NULL,
      price_amount INTEGER NOT NULL,
      price_display TEXT NOT NULL,
      recommended INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      benefits_json TEXT NOT NULL,
      cta_label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      event_type TEXT NOT NULL,
      event_label TEXT NOT NULL,
      needs_attention INTEGER NOT NULL DEFAULT 0,
      member_name TEXT NOT NULL,
      member_id TEXT,
      facility TEXT NOT NULL,
      locker_code TEXT,
      key_number INTEGER,
      reason TEXT,
      actor TEXT,
      device_name TEXT NOT NULL,
      error_code TEXT,
      timestamp TEXT NOT NULL,
      created_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tap_debounce (
      uid TEXT PRIMARY KEY,
      last_tap_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'staff',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY,
      staff_user_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiry ON auth_sessions(expires_at);
  `);
}

function seedCleanDefaults(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM lockers').get() as { cnt: number };
  if (row && row.cnt > 0) return;

  db.exec('BEGIN IMMEDIATE;');
  try {
    const insertLocker = db.prepare(
      "INSERT INTO lockers (key_number, code, status) VALUES (?, ?, 'available')"
    );
    for (let keyNumber = 1; keyNumber <= 40; keyNumber += 1) {
      insertLocker.run(keyNumber, `#${keyNumber}`);
    }

    const insertDevice = db.prepare(`
      INSERT INTO devices (id, name, location, type, status, last_heartbeat, last_error_code, scans_today)
      VALUES (?, ?, ?, ?, ?, ?, NULL, 0)
    `);
    for (const device of INITIAL_DEVICES) {
      insertDevice.run(
        device.id,
        device.name,
        device.location,
        device.type,
        'online',
        'Belum ada heartbeat'
      );
    }

    const insertPackage = db.prepare(`
      INSERT INTO packages (
        id, name, audience, eligible_categories_json, duration, duration_months,
        price_amount, price_display, recommended, active, benefits_json, cta_label, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    INITIAL_MEMBERSHIP_PACKAGES.forEach((pkg, index) => {
      insertPackage.run(
        pkg.id,
        pkg.name,
        pkg.audience,
        JSON.stringify(pkg.eligibleCategories),
        pkg.duration,
        pkg.durationMonths,
        pkg.priceAmount,
        pkg.priceDisplay,
        pkg.recommended ? 1 : 0,
        pkg.active ? 1 : 0,
        JSON.stringify(pkg.benefits),
        pkg.ctaLabel,
        index
      );
    });

    db.exec('COMMIT;');
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export function seedIfEmpty(db: DatabaseSync, nowMs: number = Date.now()): void {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM lockers').get() as { cnt: number };
  if (row && row.cnt > 0) {
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const insertMember = db.prepare(`
      INSERT INTO members (
        id, name, photo_url, photo_consent_at, category, institutional_id,
        institutional_id_approved, faculty_or_unit, phone, email, birth_date, gender,
        address, emergency_contact_name, emergency_contact_phone, registered_at,
        account_status, rfid_uid, membership_status, membership_plan_id,
        membership_plan_name, membership_starts_at, membership_ends_at,
        gym_presence, open_key, fine_status, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertCard = db.prepare(`
      INSERT INTO rfid_cards (member_id, uid, status, issued_date, revoked_date, reason)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const insertMembershipHist = db.prepare(`
      INSERT INTO membership_history (
        id, member_id, plan_id, plan_name, starts_at, ends_at, state,
        payment_status, amount_paid, payment_method, created_at, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMemberAudit = db.prepare(`
      INSERT INTO member_audit_trail (id, member_id, timestamp, actor, action, detail, created_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const m of TEST_MEMBERS) {
      insertMember.run(
        m.id,
        m.name,
        m.photoUrl ?? null,
        m.photoConsentAt ?? null,
        m.category,
        m.institutionalId,
        m.institutionalIdApproved === false ? 0 : 1,
        m.facultyOrUnit,
        m.phone,
        m.email ?? null,
        m.birthDate,
        m.gender ?? null,
        m.address ?? null,
        m.emergencyContactName ?? null,
        m.emergencyContactPhone ?? null,
        m.registeredAt,
        m.accountStatus,
        m.rfidUid,
        m.membership.status,
        m.membership.planId,
        m.membership.planName,
        m.membership.startsAt,
        m.membership.endsAt,
        m.gymPresence ?? 'outside',
        m.openKey ?? null,
        m.fineStatus ?? 'none',
        m.updatedAt ?? null,
        m.updatedBy ?? null
      );

      for (const c of m.cards) {
        insertCard.run(m.id, c.uid, c.status, c.issuedDate, c.revokedDate ?? null, c.reason ?? null);
      }

      m.membershipHistory.forEach((mh, idx) => {
        insertMembershipHist.run(
          mh.id,
          m.id,
          mh.planId,
          mh.planName,
          mh.startsAt,
          mh.endsAt,
          mh.state,
          mh.paymentStatus,
          mh.amountPaid,
          mh.paymentMethod,
          mh.createdAt,
          m.membershipHistory.length - idx
        );
      });

      m.auditTrail.forEach((ma, idx) => {
        insertMemberAudit.run(
          ma.id,
          m.id,
          ma.timestamp,
          ma.actor,
          ma.action,
          ma.detail,
          nowMs - (idx + 1) * 60_000
        );
      });
    }

    const insertLocker = db.prepare(`
      INSERT INTO lockers (
        key_number, code, status, holder_member_id, holder_institutional_id,
        holder_name, holder_photo_url, session_id, taken_at, tap_out_at, maintenance_reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAssignment = db.prepare(`
      INSERT INTO locker_assignments (
        id, key_number, locker_code, member_id, member_institutional_id,
        member_name, session_id, taken_at, tap_out_at, duration_seconds,
        returned_at, confirmed_at, confirmed_by, status, note, created_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const initialLockers = createTestInitialLockers(nowMs);
    for (const l of initialLockers) {
      insertLocker.run(
        l.keyNumber,
        l.code,
        l.status,
        l.holderMemberId ?? null,
        l.holderInstitutionalId ?? null,
        l.holderName ?? null,
        l.holderPhotoUrl ?? null,
        l.sessionId ?? null,
        l.takenAt ?? null,
        l.tapOutAt ?? null,
        l.maintenanceReason ?? null
      );

      for (const h of l.history) {
        const parsedMs = Date.parse(h.takenAt);
        insertAssignment.run(
          h.id,
          h.keyNumber,
          h.lockerCode,
          h.memberId,
          h.memberInstitutionalId ?? null,
          h.memberName,
          h.sessionId ?? null,
          h.takenAt,
          h.tapOutAt ?? null,
          h.durationSeconds ?? null,
          h.returnedAt ?? null,
          h.confirmedAt ?? null,
          h.confirmedBy ?? null,
          h.status,
          h.note ?? null,
          Number.isNaN(parsedMs) ? nowMs : parsedMs
        );
      }
    }

    // Seed completed historical locker usage from member mock records (without colliding active keys)
    const historicalAssignments = [
      {
        id: 'lh-100',
        keyNumber: 2,
        lockerCode: '#2',
        memberId: 'UB-2024-00123',
        memberInstitutionalId: '245150200111001',
        memberName: 'Nadia Kusuma Putri',
        takenAt: new Date(nowMs - 2 * 86_400_000).toISOString(),
        tapOutAt: new Date(nowMs - 2 * 86_400_000 + 4500_000).toISOString(),
        durationSeconds: 4500,
        returnedAt: new Date(nowMs - 2 * 86_400_000 + 4620_000).toISOString(),
        confirmedAt: new Date(nowMs - 2 * 86_400_000 + 4620_000).toISOString(),
        confirmedBy: 'Adrian Maulana (Admin)',
        status: 'returned',
        note: 'Pengembalian kunci loker #2 dikonfirmasi.',
      },
      {
        id: 'lh-200',
        keyNumber: 8,
        lockerCode: '#8',
        memberId: 'UB-2023-00419',
        memberInstitutionalId: '235060101111042',
        memberName: 'Raka Pratama Putra',
        takenAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
        tapOutAt: new Date(nowMs - 3 * 86_400_000 + 5700_000).toISOString(),
        durationSeconds: 5700,
        returnedAt: new Date(nowMs - 3 * 86_400_000 + 5820_000).toISOString(),
        confirmedAt: new Date(nowMs - 3 * 86_400_000 + 5820_000).toISOString(),
        confirmedBy: 'Dewi Anggraini (Staf Front-Desk)',
        status: 'returned',
        note: 'Pengembalian kunci loker #8 dikonfirmasi.',
      },
    ];

    for (const ha of historicalAssignments) {
      insertAssignment.run(
        ha.id,
        ha.keyNumber,
        ha.lockerCode,
        ha.memberId,
        ha.memberInstitutionalId,
        ha.memberName,
        null,
        ha.takenAt,
        ha.tapOutAt,
        ha.durationSeconds,
        ha.returnedAt,
        ha.confirmedAt,
        ha.confirmedBy,
        ha.status,
        ha.note,
        Date.parse(ha.takenAt)
      );
    }

    const insertSession = db.prepare(`
      INSERT INTO attendance_sessions (
        session_id, event, member_id, member_name, member_institutional_id,
        member_photo_url, facility_id, facility, locker_number, checked_in_at,
        check_out_at, duration_seconds, status, closed_by, closed_reason,
        flagged_for_review, flag_note, membership_status, membership_ends_at,
        device_name, created_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const initialSessions = createTestInitialSessions(nowMs);
    for (const s of initialSessions) {
      const parsedMs = Date.parse(s.checkedInAt);
      insertSession.run(
        s.sessionId,
        s.event,
        s.member.id,
        s.member.name,
        s.member.institutionalId ?? null,
        s.member.photoUrl ?? null,
        s.facilityId,
        s.facility,
        s.lockerNumber ?? null,
        s.checkedInAt,
        s.checkOutAt ?? null,
        s.durationSeconds ?? null,
        s.status,
        s.closedBy ?? null,
        s.closedReason ?? null,
        s.flaggedForReview ? 1 : 0,
        s.flagNote ?? null,
        s.membership.status,
        s.membership.endsAt,
        s.deviceName,
        Number.isNaN(parsedMs) ? nowMs : parsedMs
      );
    }

    // Also seed historical completed sessions (2–3 days ago) so past visit history is accurate
    const pastSessions = [
      {
        sessionId: 'ses-hist-01',
        memberId: 'UB-2024-00123',
        memberName: 'Nadia Kusuma Putri',
        memberInst: '245150200111001',
        lockerNumber: 2,
        checkedInAt: new Date(nowMs - 2 * 86_400_000).toISOString(),
        checkOutAt: new Date(nowMs - 2 * 86_400_000 + 4500_000).toISOString(),
        durationSeconds: 4500,
        endsAt: '2027-01-31',
      },
      {
        sessionId: 'ses-hist-02',
        memberId: 'UB-2023-00419',
        memberName: 'Raka Pratama Putra',
        memberInst: '235060101111042',
        lockerNumber: 8,
        checkedInAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
        checkOutAt: new Date(nowMs - 3 * 86_400_000 + 5700_000).toISOString(),
        durationSeconds: 5700,
        endsAt: '2027-02-15',
      },
    ];

    for (const ps of pastSessions) {
      insertSession.run(
        ps.sessionId,
        'tap_out',
        ps.memberId,
        ps.memberName,
        ps.memberInst,
        null,
        'gym',
        'Gym & Fitness Center',
        ps.lockerNumber,
        ps.checkedInAt,
        ps.checkOutAt,
        ps.durationSeconds,
        'completed',
        'tap',
        null,
        0,
        null,
        'active',
        ps.endsAt,
        'Perangkat RFID Pintu Masuk Gym',
        Date.parse(ps.checkedInAt)
      );
    }

    const insertFine = db.prepare(`
      INSERT INTO fines (
        id, member_id, member_name, locker_code, type, amount, status,
        reason, created_at, updated_at, updated_by, created_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of createTestInitialFines(nowMs)) {
      const ms = Date.parse(f.createdAt);
      insertFine.run(
        f.id,
        f.memberId,
        f.memberName,
        f.lockerCode,
        f.type,
        f.amount,
        f.status,
        f.reason ?? null,
        f.createdAt,
        f.updatedAt ?? null,
        f.updatedBy ?? null,
        Number.isNaN(ms) ? nowMs : ms
      );
    }

    const insertDevice = db.prepare(`
      INSERT INTO devices (id, name, location, type, status, last_heartbeat, last_error_code, scans_today)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of INITIAL_DEVICES) {
      insertDevice.run(
        d.id,
        d.name,
        d.location,
        d.type,
        d.status,
        d.lastHeartbeat,
        d.lastErrorCode ?? null,
        d.scansToday
      );
    }

    const insertPkg = db.prepare(`
      INSERT INTO packages (
        id, name, audience, eligible_categories_json, duration, duration_months,
        price_amount, price_display, recommended, active, benefits_json, cta_label, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    INITIAL_MEMBERSHIP_PACKAGES.forEach((p, idx) => {
      insertPkg.run(
        p.id,
        p.name,
        p.audience,
        JSON.stringify(p.eligibleCategories),
        p.duration,
        p.durationMonths,
        p.priceAmount,
        p.priceDisplay,
        p.recommended ? 1 : 0,
        p.active ? 1 : 0,
        JSON.stringify(p.benefits),
        p.ctaLabel,
        idx
      );
    });

    const insertActivity = db.prepare(`
      INSERT INTO activity_logs (
        id, type, event_type, event_label, needs_attention, member_name,
        member_id, facility, locker_code, key_number, reason, actor,
        device_name, error_code, timestamp, created_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const act of createTestInitialActivityFeed(nowMs)) {
      const ms = Date.parse(act.timestamp);
      insertActivity.run(
        act.id,
        act.type,
        act.eventType,
        act.eventLabel,
        act.needsAttention ? 1 : 0,
        act.memberName,
        act.memberId ?? null,
        act.facility,
        act.lockerCode ?? null,
        act.keyNumber ?? null,
        act.reason ?? null,
        act.actor ?? null,
        act.deviceName,
        act.errorCode ?? null,
        act.timestamp,
        Number.isNaN(ms) ? nowMs : ms
      );
    }

    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (id, timestamp, actor, action, target, detail, created_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    TEST_AUDIT_LOGS.forEach((aud, idx) => {
      insertAudit.run(
        aud.id,
        aud.timestamp,
        aud.actor,
        aud.action,
        aud.target,
        aud.detail,
        nowMs - (idx + 1) * 300_000
      );
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
