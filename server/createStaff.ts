import { openDatabase } from './db.ts';
import { createStaffAccount } from './auth.ts';

const name = process.env.STAFF_NAME ?? '';
const email = process.env.STAFF_EMAIL ?? '';
const password = process.env.STAFF_PASSWORD ?? '';
const role = process.env.STAFF_ROLE ?? 'staff';

if (role !== 'admin' && role !== 'staff') {
  console.error('STAFF_ROLE harus admin atau staff.');
  process.exitCode = 2;
} else {
  const db = openDatabase();
  try {
    const user = createStaffAccount(db, {
      name,
      email,
      password,
      role,
    });
    console.log(`Akun ${user.role} berhasil dibuat untuk ${user.email}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Gagal membuat akun staff.');
    process.exitCode = 1;
  } finally {
    db.close();
  }
}
