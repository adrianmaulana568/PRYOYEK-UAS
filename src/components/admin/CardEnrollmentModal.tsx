import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import type { EnrollmentSession, MemberRecord, RfidDevice } from '../../types/sportCenter';
import { findUidConflict, isValidRfidUid } from '../../utils/operations';
import { Badge, Button, Countdown, Modal, Select } from '../ui/DesignSystemPrimitives';

interface CardEnrollmentModalProps {
  open: boolean;
  member: Pick<MemberRecord, 'id' | 'name' | 'category' | 'cards'> | null;
  members: MemberRecord[];
  devices?: RfidDevice[];
  replaceCardUid?: string | null;
  onClose: () => void;
  onCompleteEnrollment: (
    memberId: string,
    uid: string,
    replaceOldUid?: string | null,
    reason?: string
  ) => void;
  onJumpToMember?: (memberId: string) => void;
}

export function CardEnrollmentModal({
  open,
  member,
  members,
  devices = [],
  replaceCardUid = null,
  onClose,
  onCompleteEnrollment,
  onJumpToMember,
}: CardEnrollmentModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uidInput, setUidInput] = useState('');
  const [session, setSession] = useState<EnrollmentSession | null>(null);
  const [manualFallbackMode, setManualFallbackMode] = useState(false);

  // Replacement confirmation when member already has an active card
  const [confirmReplaceChecked, setConfirmReplaceChecked] = useState(false);
  const [replaceReason, setReplaceReason] = useState<'Hilang' | 'Rusak' | 'Lainnya'>('Hilang');
  const [replaceWarningError, setReplaceWarningError] = useState('');

  const deskReader =
    devices.find((d) => d.type === 'Enrollment Reader') ??
    devices.find((d) => d.name.toLowerCase().includes('reader'));
  const isReaderOffline = Boolean(deskReader && deskReader.status !== 'online');

  const existingActiveCard = member?.cards.find((c) => c.status === 'Aktif') ?? null;
  const requiresActiveCardConfirmation = Boolean(existingActiveCard || replaceCardUid);

  // Initialize session whenever modal opens for a member
  useEffect(() => {
    if (!open || !member) return;
    setUidInput('');
    setManualFallbackMode(false);
    setConfirmReplaceChecked(false);
    setReplaceReason('Hilang');
    setReplaceWarningError('');
    setSession({
      sessionId: `enr-${Date.now()}`,
      memberId: member.id,
      status: 'waiting',
      expiresInSeconds: 30,
      capturedUid: null,
      conflictWith: null,
      replaceCardUid,
    });
  }, [open, member, replaceCardUid]);

  // Auto-focus reader input when waiting
  useEffect(() => {
    if (open && session?.status === 'waiting' && (!isReaderOffline || manualFallbackMode)) {
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(t);
    }
  }, [open, session?.status, isReaderOffline, manualFallbackMode]);

  // 30s countdown during waiting state (disabled if reader offline and not waiting)
  useEffect(() => {
    if (!open || !session || session.status !== 'waiting') return;
    if (isReaderOffline && !manualFallbackMode) return;
    if (session.expiresInSeconds <= 0) {
      setSession((prev) => (prev ? { ...prev, status: 'expired' } : prev));
      return;
    }
    const timer = window.setTimeout(() => {
      setSession((prev) =>
        prev && prev.status === 'waiting'
          ? { ...prev, expiresInSeconds: Math.max(0, prev.expiresInSeconds - 1) }
          : prev
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, session, isReaderOffline, manualFallbackMode]);

  if (!member || !session) return null;

  const processUid = (rawUid: string) => {
    const cleanUid = rawUid.trim().toUpperCase();
    if (!isValidRfidUid(cleanUid)) {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: 'invalid_format',
              capturedUid: cleanUid,
            }
          : prev
      );
      return;
    }

    const conflict = findUidConflict(cleanUid, members, member.id);
    if (conflict) {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: 'conflict',
              capturedUid: cleanUid,
              conflictWith: conflict,
            }
          : prev
      );
      return;
    }

    setConfirmReplaceChecked(false);
    setReplaceWarningError('');
    setSession((prev) =>
      prev
        ? {
            ...prev,
            status: 'captured',
            capturedUid: cleanUid,
            conflictWith: null,
          }
        : prev
    );
  };

  const resetWaiting = () => {
    setUidInput('');
    setConfirmReplaceChecked(false);
    setReplaceWarningError('');
    setSession({
      sessionId: `enr-${Date.now()}`,
      memberId: member.id,
      status: 'waiting',
      expiresInSeconds: 30,
      capturedUid: null,
      conflictWith: null,
      replaceCardUid,
    });
  };

  const handleConfirmUseUid = () => {
    if (!session.capturedUid) return;
    if (requiresActiveCardConfirmation && !confirmReplaceChecked) {
      setReplaceWarningError('Centang konfirmasi pemblokiran kartu lama sebelum menyimpan.');
      return;
    }
    onCompleteEnrollment(
      member.id,
      session.capturedUid,
      replaceCardUid ?? existingActiveCard?.uid ?? null,
      requiresActiveCardConfirmation ? replaceReason : undefined
    );
    setSession((prev) => (prev ? { ...prev, status: 'saved' } : prev));
  };

  const anotherMemberWithCard = members.find(
    (m) =>
      m.id !== member.id &&
      m.cards.some((c) => c.status === 'Aktif' || c.status === 'Diblokir')
  );
  const sampleConflictUid =
    anotherMemberWithCard?.cards.find((c) => c.status === 'Aktif' || c.status === 'Diblokir')
      ?.uid ?? '7712330419';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={replaceCardUid ? 'Ganti Kartu RFID' : 'Daftarkan Kartu RFID Baru'}
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        {/* Member Header + Reader Health Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-[#333336]">
          <div>
            <div className="text-sm font-bold text-zinc-950 dark:text-white">{member.name}</div>
            <div className="text-xs font-mono-tabular text-zinc-500">
              {member.id} · {member.category}
            </div>
            {(replaceCardUid || existingActiveCard) && (
              <div className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                Kartu aktif saat ini:{' '}
                <span className="font-mono-tabular font-semibold">
                  {replaceCardUid ?? existingActiveCard?.uid}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {deskReader && (
              <Badge tone={isReaderOffline ? 'danger' : 'active'}>
                {deskReader.name}: {isReaderOffline ? 'Offline' : 'Online'}
              </Badge>
            )}
            {session.status === 'waiting' && (!isReaderOffline || manualFallbackMode) && (
              <Countdown
                seconds={session.expiresInSeconds}
                label="dtk"
                size="sm"
                urgentThreshold={10}
              />
            )}
          </div>
        </div>

        {/* Screen-reader live region */}
        <div className="sr-only" aria-live="polite">
          {session.status === 'captured' &&
            `UID kartu berhasil terbaca: ${session.capturedUid}`}
          {session.status === 'invalid_format' &&
            'Format UID tidak valid. Tempelkan ulang kartu.'}
          {session.status === 'conflict' &&
            `UID ini sudah terdaftar pada ${session.conflictWith?.memberName}`}
          {session.status === 'saved' && `Kartu RFID ${session.capturedUid} berhasil disimpan.`}
        </div>

        {/* READER OFFLINE CHECK GATE */}
        {session.status === 'waiting' && isReaderOffline && !manualFallbackMode && (
          <div className="space-y-4">
            <div
              role="alert"
              className="p-5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-red-800 dark:text-red-300 font-bold text-sm">
                <WifiOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Reader tidak terdeteksi. Periksa koneksi USB.</span>
              </div>
              <p className="text-xs text-red-700 dark:text-red-300">
                Pembacaan tap otomatis dinonaktifkan sementara karena perangkat{' '}
                <strong>{deskReader?.name}</strong> berstatus {deskReader?.status}. Anda tetap
                dapat memasukkan UID secara manual dengan validasi format.
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={onClose}>
                Batal
              </Button>
              <Button variant="primary" onClick={() => setManualFallbackMode(true)}>
                Input manual UID
              </Button>
            </div>
          </div>
        )}

        {/* STATE 1: WAITING (or Manual UID Fallback) */}
        {session.status === 'waiting' && (!isReaderOffline || manualFallbackMode) && (
          <div className="space-y-4">
            {!manualFallbackMode && (
              <div className="p-5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-[#0071e3]/30 dark:border-blue-700/50 text-center space-y-3">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#0071e3] text-white flex items-center justify-center">
                  <CreditCard className="w-7 h-7" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                    Tempelkan kartu pada reader
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                    Reader USB bekerja seperti keyboard dan mengetik UID kartu langsung ke kotak di
                    bawah ini.
                  </p>
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                processUid(uidInput);
              }}
              className="space-y-2"
            >
              <label
                htmlFor="rfid-enrollment-input"
                className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Menunggu pembacaan kartu
              </label>
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  id="rfid-enrollment-input"
                  type="text"
                  value={uidInput}
                  onChange={(e) => setUidInput(e.target.value)}
                  placeholder="Tempelkan kartu atau ketik UID (8–14 karakter)..."
                  autoComplete="off"
                  className="flex-1 h-11 rounded-lg border-2 border-[#0071e3] dark:border-blue-500 bg-white dark:bg-zinc-900 px-3.5 text-sm font-mono-tabular font-semibold text-zinc-950 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                />
                <Button type="submit" variant="primary" size="md">
                  Baca UID
                </Button>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Pastikan kursor berada di kotak ini. Tempelkan kartu pada reader.
              </p>
            </form>

            {/* Quick Reader Simulation Triggers */}
            <div className="pt-3 border-t border-zinc-200 dark:border-[#333336] space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span className="font-medium">Simulasi Pembacaan Reader USB:</span>
                <span>1 UID hanya untuk 1 kartu aktif</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => processUid(`88${String(Date.now()).slice(-8)}`)}
                >
                  Tap Kartu Baru
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => processUid(sampleConflictUid)}
                >
                  Tap Kartu Konflik
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => processUid('12-INVALID')}
                >
                  Uji Format Tidak Valid
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setSession((prev) => (prev ? { ...prev, status: 'expired' } : prev))
                  }
                >
                  Uji Timeout (30 dtk)
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STATE 2: CAPTURED */}
        {session.status === 'captured' && (
          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Kartu Terbaca</span>
              </div>
              <div className="text-xs text-zinc-600 dark:text-zinc-400">UID Kartu RFID:</div>
              <div className="font-mono-tabular text-2xl font-bold tracking-wider text-zinc-950 dark:text-white">
                {session.capturedUid}
              </div>
            </div>

            {requiresActiveCardConfirmation && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-3">
                <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200 text-xs font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Anggota ini sudah memiliki kartu aktif. Kartu lama akan diblokir jika Anda
                    melanjutkan.
                  </span>
                </div>

                <Select
                  label="Alasan penggantian kartu"
                  value={replaceReason}
                  onChange={(e) =>
                    setReplaceReason(e.target.value as 'Hilang' | 'Rusak' | 'Lainnya')
                  }
                  options={[
                    { value: 'Hilang', label: 'Hilang' },
                    { value: 'Rusak', label: 'Rusak' },
                    { value: 'Lainnya', label: 'Lainnya' },
                  ]}
                />

                <label className="flex items-start gap-2.5 text-xs text-zinc-800 dark:text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmReplaceChecked}
                    onChange={(e) => {
                      setConfirmReplaceChecked(e.target.checked);
                      if (e.target.checked) setReplaceWarningError('');
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-[#0071e3]"
                  />
                  <span>
                    Saya mengerti kartu lama (
                    <span className="font-mono-tabular font-semibold">
                      {replaceCardUid ?? existingActiveCard?.uid}
                    </span>
                    ) akan langsung dinonaktifkan dan ditolak di kiosk.
                  </span>
                </label>

                {replaceWarningError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                    {replaceWarningError}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="secondary" onClick={resetWaiting}>
                Ulangi
              </Button>
              <Button variant="primary" onClick={handleConfirmUseUid}>
                Gunakan UID ini
              </Button>
            </div>
          </div>
        )}

        {/* STATE 3: INVALID FORMAT */}
        {session.status === 'invalid_format' && (
          <div className="space-y-5">
            <div
              role="alert"
              className="p-5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2"
            >
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Format UID tidak valid. Tempelkan ulang kartu.</span>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-300">
                Reader membaca nilai{' '}
                <span className="font-mono-tabular font-semibold">
                  "{session.capturedUid || 'kosong'}"
                </span>
                . UID yang sah harus terdiri dari 8 hingga 14 karakter alfanumerik tanpa spasi atau
                tanda baca. Data tidak disimpan.
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={onClose}>
                Batal
              </Button>
              <Button variant="primary" onClick={resetWaiting}>
                <RefreshCw className="w-4 h-4" />
                <span>Tempelkan Ulang</span>
              </Button>
            </div>
          </div>
        )}

        {/* STATE 4: CONFLICT */}
        {session.status === 'conflict' && session.conflictWith && (
          <div className="space-y-5">
            <div
              role="alert"
              className="p-5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 space-y-3"
            >
              <div className="flex items-center gap-2 text-red-800 dark:text-red-300 font-bold text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>UID Terdeteksi Konflik</span>
              </div>
              <p className="text-sm text-zinc-800 dark:text-zinc-200">
                UID ini sudah terdaftar pada{' '}
                <strong>{session.conflictWith.memberName}</strong> (
                <span className="font-mono-tabular">{session.conflictWith.memberId}</span>).
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Satu UID hanya dapat dimiliki oleh satu kartu aktif. Tidak tersedia opsi timpa
                paksa (override) pada layar ini.
              </p>
              {onJumpToMember && (
                <button
                  type="button"
                  onClick={() => {
                    const targetId = session.conflictWith!.memberId;
                    onClose();
                    onJumpToMember(targetId);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>Buka profil {session.conflictWith.memberName}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={onClose}>
                Tutup
              </Button>
              <Button variant="primary" onClick={resetWaiting}>
                Scan Kartu Lain
              </Button>
            </div>
          </div>
        )}

        {/* STATE 5: EXPIRED */}
        {session.status === 'expired' && (
          <div className="space-y-5 text-center py-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Clock className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold">Waktu habis. Coba lagi.</h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Sesi pembacaan RFID selama 30 detik berakhir tanpa adanya tap kartu.
              </p>
            </div>
            <div className="flex justify-center gap-3">
              <Button variant="secondary" onClick={onClose}>
                Batal
              </Button>
              <Button variant="primary" onClick={resetWaiting}>
                <RefreshCw className="w-4 h-4" />
                <span>Coba lagi</span>
              </Button>
            </div>
          </div>
        )}

        {/* STATE 6: SAVED */}
        {session.status === 'saved' && (
          <div className="space-y-5 text-center py-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold">Kartu berhasil didaftarkan</h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                UID{' '}
                <span className="font-mono-tabular font-semibold text-zinc-950 dark:text-white">
                  {session.capturedUid}
                </span>{' '}
                kini aktif untuk {member.name}.
              </p>
            </div>
            <div className="flex justify-center">
              <Button variant="primary" onClick={onClose}>
                Selesai
              </Button>
            </div>
          </div>
        )}

        {/* STATE 7: ERROR */}
        {session.status === 'error' && (
          <div className="space-y-5">
            <div
              role="alert"
              className="p-5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 space-y-2"
            >
              <div className="flex items-center gap-2 text-red-800 dark:text-red-300 font-bold text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Gagal Membaca Kartu</span>
              </div>
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                {session.errorMessage ??
                  'Pembaca RFID gagal memproses kartu. Silakan periksa koneksi reader dan coba lagi.'}
              </p>
              <div className="text-xs font-mono-tabular text-red-700 dark:text-red-400">
                Kode: ENR-302
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={onClose}>
                Batal
              </Button>
              <Button variant="primary" onClick={resetWaiting}>
                <RefreshCw className="w-4 h-4" />
                <span>Coba lagi</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
