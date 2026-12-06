import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { openDatabase } from './server/db.ts';
import { registerAuthRoutes, requireStaffSession } from './server/auth.ts';
import {
  autoCloseOverdueSessionsDb,
  cancelMembershipDb,
  closeSessionManual,
  confirmLockerReturn,
  correctLockerStatus,
  createMemberDb,
  deleteMemberDb,
  DomainError,
  enrollMemberCardDb,
  getFullState,
  markLockerLost,
  processKioskTap,
  recordRejectionDb,
  renewOrChangePlanDb,
  resolveFine,
  savePackageDb,
  toggleDeviceDb,
  togglePackageDb,
  updateCardStatusDb,
  updateMemberDb,
} from './server/gymService.ts';

const PORT = 3000;
const HOST = '0.0.0.0';

async function bootstrap() {
  const db = openDatabase();
  const app = express();

  app.use(express.json({ limit: '4mb' }));

  const getActor = (req: express.Request): string => {
    const raw = req.body?.actorLabel;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }
    return 'Adrian Maulana (Admin)';
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, backend: 'sqlite', timestamp: Date.now() });
  });

  registerAuthRoutes(app, db);

  app.post('/api/kiosk/tap', (req, res) => {
    const uid = typeof req.body?.uid === 'string' ? req.body.uid : '';
    const outcome = processKioskTap(db, {
      uid,
      deviceId: typeof req.body?.deviceId === 'string' ? req.body.deviceId : 'dev-1',
      deviceName: typeof req.body?.deviceName === 'string' ? req.body.deviceName : undefined,
      facilityId: typeof req.body?.facilityId === 'string' ? req.body.facilityId : 'gym',
      facilityName: typeof req.body?.facilityName === 'string' ? req.body.facilityName : 'Gym & Fitness Center',
      ignoreDebounce: Boolean(req.body?.ignoreDebounce),
    });
    res.json(outcome);
  });

  app.use('/api', requireStaffSession(db));

  app.get('/api/state', (_req, res) => {
    res.json(getFullState(db));
  });

  app.post('/api/activity/rejection', (req, res) => {
    const state = recordRejectionDb(db, {
      reason: String(req.body?.reason ?? 'Kartu tidak terdaftar'),
      memberName: String(req.body?.memberName ?? 'Anggota'),
      facilityName: typeof req.body?.facilityName === 'string' ? req.body.facilityName : undefined,
      deviceName: typeof req.body?.deviceName === 'string' ? req.body.deviceName : undefined,
      errorCode: typeof req.body?.errorCode === 'string' ? req.body.errorCode : undefined,
    });
    res.json({ state });
  });

  app.post('/api/lockers/:keyNumber/confirm-return', (req, res) => {
    const keyNumber = Number(req.params.keyNumber);
    const state = confirmLockerReturn(db, {
      keyNumber,
      actorLabel: getActor(req),
      note: typeof req.body?.note === 'string' ? req.body.note : undefined,
    });
    res.json({ state });
  });

  app.post('/api/lockers/:keyNumber/correct-status', (req, res) => {
    const keyNumber = Number(req.params.keyNumber);
    const state = correctLockerStatus(db, {
      keyNumber,
      action: req.body?.action,
      reason: String(req.body?.reason ?? ''),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/lockers/:keyNumber/maintenance', (req, res) => {
    const keyNumber = Number(req.params.keyNumber);
    const state = correctLockerStatus(db, {
      keyNumber,
      action: 'set_maintenance',
      reason: String(req.body?.reason ?? 'Perawatan teknis kunci loker'),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/lockers/:keyNumber/finish-maintenance', (req, res) => {
    const keyNumber = Number(req.params.keyNumber);
    const state = correctLockerStatus(db, {
      keyNumber,
      action: 'finish_maintenance',
      reason: String(req.body?.reason ?? 'Perawatan selesai; kunci loker kembali tersedia.'),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/lockers/:keyNumber/lost', (req, res) => {
    const keyNumber = Number(req.params.keyNumber);
    const state = markLockerLost(db, {
      keyNumber,
      note: String(req.body?.note ?? 'Kunci dilaporkan hilang.'),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/fines/:fineId/resolve', (req, res) => {
    const state = resolveFine(db, {
      fineId: req.params.fineId,
      action: req.body?.action,
      reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/sessions/auto-close', (req, res) => {
    const result = autoCloseOverdueSessionsDb(db, getActor(req));
    res.json(result);
  });

  app.post('/api/sessions/:sessionId/close', (req, res) => {
    const state = closeSessionManual(db, {
      sessionId: req.params.sessionId,
      reason: String(req.body?.reason ?? 'Ditutup manual oleh petugas.'),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/members', (req, res) => {
    const state = createMemberDb(db, req.body?.member, getActor(req));
    res.status(201).json({ state });
  });

  app.patch('/api/members/:memberId', (req, res) => {
    const state = updateMemberDb(db, {
      memberId: req.params.memberId,
      patch: req.body?.patch ?? {},
      auditAction: String(req.body?.auditAction ?? 'Ubah Profil Anggota'),
      auditDetail: String(req.body?.auditDetail ?? 'Profil anggota diperbarui.'),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.delete('/api/members/:memberId', (req, res) => {
    const state = deleteMemberDb(db, req.params.memberId, getActor(req));
    res.json({ state });
  });

  app.post('/api/members/:memberId/cards', (req, res) => {
    const state = enrollMemberCardDb(db, {
      memberId: req.params.memberId,
      newUid: String(req.body?.newUid ?? ''),
      replaceOldUid: req.body?.replaceOldUid ?? null,
      reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.patch('/api/members/:memberId/cards/:uid', (req, res) => {
    const state = updateCardStatusDb(db, {
      memberId: req.params.memberId,
      uid: req.params.uid,
      nextStatus: req.body?.nextStatus,
      reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/members/:memberId/membership', (req, res) => {
    const state = renewOrChangePlanDb(db, {
      memberId: req.params.memberId,
      pkg: req.body?.pkg,
      mode: req.body?.mode,
      paymentStatus: req.body?.paymentStatus,
      paymentMethod: String(req.body?.paymentMethod ?? 'QRIS UB'),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/members/:memberId/cancel-membership', (req, res) => {
    const state = cancelMembershipDb(db, {
      memberId: req.params.memberId,
      reason: String(req.body?.reason ?? 'Dibatalkan admin'),
      actorLabel: getActor(req),
    });
    res.json({ state });
  });

  app.post('/api/packages', (req, res) => {
    const state = savePackageDb(db, req.body?.plan, Boolean(req.body?.isNew), getActor(req));
    res.json({ state });
  });

  app.post('/api/packages/:planId/toggle', (req, res) => {
    const state = togglePackageDb(db, req.params.planId, getActor(req));
    res.json({ state });
  });

  app.patch('/api/devices/:deviceId', (req, res) => {
    const state = toggleDeviceDb(
      db,
      req.params.deviceId,
      typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      getActor(req)
    );
    res.json({ state });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof DomainError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal server.';
    console.error('[server error]', err);
    res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
  });

  app.listen(PORT, HOST, () => {
    console.log(`UB Sport Center server running at http://${HOST}:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
