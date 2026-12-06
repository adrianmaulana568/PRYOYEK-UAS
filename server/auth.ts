import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Express } from 'express';

const SESSION_COOKIE = 'ubsc_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const SCRYPT_BYTES = 64;

export type StaffRole = 'admin' | 'staff';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
}

declare global {
  namespace Express {
    interface Request {
      staffUser?: StaffUser;
    }
  }
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const digest = scryptSync(password, salt, SCRYPT_BYTES).toString('hex');
  return `scrypt$${salt}$${digest}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [algorithm, salt, encodedDigest] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !salt || !encodedDigest) return false;

  const expected = Buffer.from(encodedDigest, 'hex');
  const actual = scryptSync(password, salt, SCRYPT_BYTES);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function createStaffAccount(
  db: DatabaseSync,
  input: { name: string; email: string; password: string; role: StaffRole }
): StaffUser {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Nama dan alamat email yang valid wajib diisi.');
  }
  if (input.password.length < 10) {
    throw new Error('Password akun staff minimal 10 karakter.');
  }
  if (input.role !== 'admin' && input.role !== 'staff') {
    throw new Error('Role akun harus admin atau staff.');
  }

  const staffUser: StaffUser = {
    id: `usr-${randomUUID()}`,
    name,
    email,
    role: input.role,
  };
  db.prepare(`
    INSERT INTO staff_users (id, name, email, password_hash, role, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'active', ?)
  `).run(staffUser.id, name, email, hashPassword(input.password), input.role, new Date().toISOString());
  return staffUser;
}

function getCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  const prefix = `${name}=`;
  const part = header.split(';').map((item) => item.trim()).find((item) => item.startsWith(prefix));
  if (!part) return null;
  try {
    return decodeURIComponent(part.slice(prefix.length));
  } catch {
    return null;
  }
}

function writeSessionCookie(res: Response, token: string, maxAgeSeconds: number): void {
  const secure = res.req.secure ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secure}`
  );
}

function publicUser(row: Record<string, unknown>): StaffUser {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: row.role === 'admin' ? 'admin' : 'staff',
  };
}

function tokenDigest(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function registerAuthRoutes(app: Express, db: DatabaseSync): void {
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) {
      res.status(422).json({ error: 'Email dan password wajib diisi.', code: 'CREDENTIALS_REQUIRED' });
      return;
    }

    const row = db.prepare(`
      SELECT id, name, email, password_hash, role, status
      FROM staff_users WHERE email = ? LIMIT 1
    `).get(email) as Record<string, unknown> | undefined;
    if (
      !row ||
      row.status !== 'active' ||
      !verifyPassword(password, String(row.password_hash ?? ''))
    ) {
      res.status(401).json({ error: 'Email atau password salah.', code: 'INVALID_CREDENTIALS' });
      return;
    }

    const user = publicUser(row);
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(now);
    db.prepare(`
      INSERT INTO auth_sessions (token_hash, staff_user_id, expires_at, created_at)
      VALUES (?, ?, ?, ?)
    `).run(tokenDigest(token), user.id, now + SESSION_TTL_MS, now);
    db.prepare('UPDATE staff_users SET last_login_at = ? WHERE id = ?').run(
      new Date(now).toISOString(),
      user.id
    );

    writeSessionCookie(res, token, SESSION_TTL_MS / 1000);
    res.json({ user });
  });

  app.get('/api/auth/me', (req, res) => {
    const token = getCookie(req, SESSION_COOKIE);
    if (!token) {
      res.status(401).json({ error: 'Sesi login tidak ditemukan.', code: 'AUTH_REQUIRED' });
      return;
    }
    const row = db.prepare(`
      SELECT u.id, u.name, u.email, u.role
      FROM auth_sessions s
      JOIN staff_users u ON u.id = s.staff_user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'active'
      LIMIT 1
    `).get(tokenDigest(token), Date.now()) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(401).json({ error: 'Sesi login tidak berlaku.', code: 'AUTH_REQUIRED' });
      return;
    }
    res.json({ user: publicUser(row) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = getCookie(req, SESSION_COOKIE);
    if (token) {
      db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenDigest(token));
    }
    writeSessionCookie(res, '', 0);
    res.json({ ok: true });
  });
}

export function requireStaffSession(db: DatabaseSync): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = getCookie(req, SESSION_COOKIE);
    if (!token) {
      res.status(401).json({ error: 'Silakan masuk untuk membuka dashboard admin.', code: 'AUTH_REQUIRED' });
      return;
    }

    const row = db.prepare(`
      SELECT u.id, u.name, u.email, u.role
      FROM auth_sessions s
      JOIN staff_users u ON u.id = s.staff_user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'active'
      LIMIT 1
    `).get(tokenDigest(token), Date.now()) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(401).json({ error: 'Sesi login tidak berlaku.', code: 'AUTH_REQUIRED' });
      return;
    }

    req.staffUser = publicUser(row);
    next();
  };
}
