import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { openDatabase } from './db.ts';
import { createStaffAccount, registerAuthRoutes, requireStaffSession } from './auth.ts';

const db = openDatabase(':memory:');
const app = express();
app.use(express.json());
registerAuthRoutes(app, db);
app.use('/api', requireStaffSession(db));
app.get('/api/state', (_req, res) => res.json({ ok: true }));

let server: ReturnType<typeof app.listen>;
let baseUrl: string;

before(async () => {
  createStaffAccount(db, {
    name: 'Admin Tes',
    email: 'admin@example.com',
    password: 'password-yang-aman',
    role: 'admin',
  });
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  assert(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  db.close();
});

test('requires a valid login before dashboard API access and revokes access at logout', async () => {
  const unauthorized = await fetch(`${baseUrl}/api/state`);
  assert.equal(unauthorized.status, 401);

  const invalidLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com', password: 'wrong-password' }),
  });
  assert.equal(invalidLogin.status, 401);

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com', password: 'password-yang-aman' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie')?.split(';', 1)[0];
  assert(cookie);

  const authorized = await fetch(`${baseUrl}/api/state`, {
    headers: { Cookie: cookie },
  });
  assert.equal(authorized.status, 200);

  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookie },
  });
  assert.equal(logout.status, 200);

  const revoked = await fetch(`${baseUrl}/api/state`, {
    headers: { Cookie: cookie },
  });
  assert.equal(revoked.status, 401);
});
