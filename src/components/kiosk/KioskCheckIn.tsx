import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type {
  KioskPayload,
  KioskState,
  RfidDevice,
} from '../../types/sportCenter';
import {
  formatWibClock,
  getFirstName,
  getGymKioskAutoResetSeconds,
  getInitials,
  isKioskAutoResetState,
} from '../../utils/operations';

interface KioskCheckInProps {
  devices?: RfidDevice[];
  onExitKiosk: () => void;
  onProcessTap: (
    uid: string,
    options?: {
      deviceId?: string;
      deviceName?: string;
      ignoreDebounce?: boolean;
    }
  ) => Promise<{ kioskState: KioskState; payload: KioskPayload }>;
}

function KioskMemberPortrait({
  name,
  photoUrl,
  sizeClass = 'w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64',
}: {
  name: string;
  photoUrl?: string;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl, name]);

  if (photoUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-[28px] overflow-hidden bg-[#000000] border border-[#333336]`}
      >
        <img
          src={photoUrl}
          alt={`Foto profil ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`Inisial ${name}`}
      className={`${sizeClass} shrink-0 rounded-[28px] bg-[#0071e3]/20 border border-[#0071e3]/45 text-[#f5f5f7] flex items-center justify-center font-display text-5xl sm:text-6xl md:text-7xl font-semibold tracking-tight`}
    >
      {getInitials(name)}
    </div>
  );
}

function AutoReturnFooterBar({
  remainingSeconds,
  progressPct,
  accentClass,
}: {
  remainingSeconds: number;
  progressPct: number;
  accentClass: string;
}) {
  return (
    <div className="px-6 sm:px-10 py-4 bg-[#000000] border-t border-[#333336] space-y-2.5">
      <div className="flex items-center justify-between text-sm sm:text-base text-[#86868b]">
        <span>Layar akan kembali siaga otomatis</span>
        <span className="font-mono-tabular font-semibold text-[#f5f5f7]">
          {remainingSeconds} detik
        </span>
      </div>
      <div className="h-1.5 w-full rounded-[980px] bg-[#333336] overflow-hidden">
        <div
          className={`h-full rounded-[980px] transition-[width] duration-200 ease-linear ${accentClass}`}
          style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
        />
      </div>
    </div>
  );
}

export function KioskCheckIn({
  devices = [],
  onExitKiosk,
  onProcessTap,
}: KioskCheckInProps) {
  const [state, setState] = useState<KioskState>('idle');
  const [scanSeq, setScanSeq] = useState(0);
  const [payload, setPayload] = useState<KioskPayload>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [stillProcessing, setStillProcessing] = useState(false);
  const [resetDurationSec, setResetDurationSec] = useState(8);
  const [remainingSeconds, setRemainingSeconds] = useState(8);
  const [progressPct, setProgressPct] = useState(100);
  const rfidBufferRef = useRef('');
  const rfidLastKeyMsRef = useRef(0);
  const processingTimersRef = useRef<number[]>([]);

  const entranceDevice =
    devices.find((d) => d.type === 'Gym Entrance') ?? {
      id: 'dev-1',
      name: 'Perangkat RFID Pintu Masuk Gym',
      status: 'online' as const,
    };

  const clearProcessingTimers = useCallback(() => {
    processingTimersRef.current.forEach((id) => window.clearTimeout(id));
    processingTimersRef.current = [];
  }, []);

  useEffect(() => clearProcessingTimers, [clearProcessingTimers]);

  const transitionToResultState = useCallback(
    (nextState: Exclude<KioskState, 'idle' | 'processing'>, nextPayload: KioskPayload) => {
      const duration = getGymKioskAutoResetSeconds(nextState, nextPayload.direction);
      setPayload(nextPayload);
      setResetDurationSec(duration);
      setRemainingSeconds(duration);
      setProgressPct(100);
      setScanSeq((n) => n + 1);
      setState(nextState);
    },
    []
  );

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (state !== 'processing') {
      setStillProcessing(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStillProcessing(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (!isKioskAutoResetState(state)) return;

    const totalMs = resetDurationSec * 1000;
    const startedAt = Date.now();
    setRemainingSeconds(resetDurationSec);
    setProgressPct(100);

    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const leftMs = Math.max(0, totalMs - elapsed);
      setRemainingSeconds(Math.max(1, Math.ceil(leftMs / 1000)));
      setProgressPct((leftMs / totalMs) * 100);
      if (leftMs <= 0) {
        window.clearInterval(intervalId);
        setState('idle');
        setPayload({});
      }
    }, 200);

    const resetTimer = window.setTimeout(() => {
      window.clearInterval(intervalId);
      setState('idle');
      setPayload({});
    }, totalMs);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(resetTimer);
    };
  }, [state, scanSeq, resetDurationSec]);

  const handleRfidTap = useCallback(
    (uid: string, ignoreDebounce = false) => {
      const normalized = uid.trim().toUpperCase();
      if (!normalized) return;

      clearProcessingTimers();
      setState('processing');

      const timer = window.setTimeout(async () => {
        if (entranceDevice.status === 'offline') {
          transitionToResultState('offline', {});
          return;
        }
        if (entranceDevice.status === 'disabled') {
          transitionToResultState('error', { errorCode: 'KSK-204' });
          return;
        }

        try {
          const outcome = await onProcessTap(normalized, {
            deviceId: entranceDevice.id,
            deviceName: entranceDevice.name,
            ignoreDebounce,
          });
          if (outcome.kioskState === 'idle' || outcome.kioskState === 'processing') {
            setState('idle');
            return;
          }
          transitionToResultState(outcome.kioskState, outcome.payload);
        } catch {
          transitionToResultState('offline', {});
        }
      }, 280);

      processingTimersRef.current.push(timer);
    },
    [
      clearProcessingTimers,
      entranceDevice.id,
      entranceDevice.name,
      entranceDevice.status,
      onProcessTap,
      transitionToResultState,
    ]
  );

  // Silent global RFID keyboard-wedge listener + Escape exit (zero visible inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitKiosk();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const now = Date.now();
      if (now - rfidLastKeyMsRef.current > 1500) {
        rfidBufferRef.current = '';
      }
      rfidLastKeyMsRef.current = now;

      if (e.key === 'Enter') {
        if (rfidBufferRef.current.length >= 4) {
          const scanned = rfidBufferRef.current;
          rfidBufferRef.current = '';
          handleRfidTap(scanned);
        }
        return;
      }

      if (/^[a-zA-Z0-9]$/.test(e.key)) {
        rfidBufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExitKiosk, handleRfidTap]);

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(nowMs));

  return (
    <div
      data-kiosk-state={state}
      data-kiosk-surface="gym-entrance"
      className="min-h-screen w-full overflow-x-hidden select-none flex flex-col justify-between bg-[#000000] text-[#f5f5f7]"
    >
      {/* Top Kiosk Header */}
      <header className="bg-[#111111] border-b border-[#333336] px-6 sm:px-12 py-4 sm:py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/ubsc.svg"
            alt="UB Sport Center"
            className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 object-contain brightness-0 invert"
          />
          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-6 w-px bg-[#6e6e73]/50 mx-1"
          />
          <span className="hidden sm:inline-block text-base lg:text-lg font-medium text-[#cccccc] truncate">
            Reader RFID Pintu Masuk Gym
          </span>
        </div>
        <div className="text-right shrink-0">
          <div className="font-mono-tabular text-2xl sm:text-4xl font-semibold tracking-tight text-[#f5f5f7]">
            {formatWibClock(nowMs)}
          </div>
          <div className="text-sm sm:text-base text-[#86868b]">{todayFormatted}</div>
        </div>
      </header>

      {/* Main Kiosk Center Stage */}
      <main className="flex-1 flex items-center justify-center px-5 sm:px-10 py-8 sm:py-10">
        {/* IDLE STATE */}
        {state === 'idle' && (
          <div className="text-center max-w-3xl w-full space-y-10">
            <div className="mx-auto w-28 h-28 sm:w-36 sm:h-36 rounded-[28px] bg-[#111111] border border-[#0071e3]/50 text-[#f5f5f7] flex items-center justify-center animate-rfid-tap">
              <CreditCard className="w-14 h-14 sm:w-16 sm:h-16 text-[#0071e3]" aria-hidden="true" />
            </div>

            <div className="space-y-4">
              <p className="text-sm sm:text-base font-semibold uppercase tracking-[0.08em] text-[#00d959]">
                Pintu Masuk &amp; Keluar Gym · UB Sport Center
              </p>
              <h1 className="font-display text-4xl sm:text-[56px] font-semibold tracking-[-0.576px] leading-[1.06] text-[#f5f5f7] text-balance">
                Tempelkan kartu member Anda.
              </h1>
              <p className="text-base sm:text-xl text-[#86868b] max-w-xl mx-auto">
                Gunakan KTM atau Kartu Member RFID aktif pada reader untuk masuk atau keluar area gym.
              </p>
            </div>
          </div>
        )}

        {/* PROCESSING STATE */}
        {state === 'processing' && (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-xl bg-[#111111] border border-[#333336] rounded-[28px] p-10 sm:p-14 text-center space-y-6"
          >
            <Loader2
              className="w-16 h-16 sm:w-20 sm:h-20 text-[#0071e3] animate-spin mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#f5f5f7]">
                {stillProcessing ? 'Masih memproses...' : 'Membaca kartu...'}
              </h1>
              <p className="text-lg sm:text-xl text-[#86868b]">
                {stillProcessing
                  ? 'Mohon tunggu sebentar, sistem sedang menuntaskan verifikasi keanggotaan dan kunci loker.'
                  : 'Sedang memeriksa status member aktif dan menentukan nomor kunci loker Anda.'}
              </p>
            </div>
          </div>
        )}

        {/* TAP IN SUCCESS — Shows Member Photo, Name, Active Status & Assigned Locker Key */}
        {state === 'success' && payload.direction !== 'tap_out' && (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-5xl bg-[#111111] border border-[#00d959]/45 rounded-[28px] overflow-hidden"
          >
            <div className="px-6 sm:px-10 py-4 sm:py-5 bg-[#000000] border-b border-[#00d959]/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-[#00d959] text-lg sm:text-2xl font-semibold">
                <CheckCircle2 className="w-7 h-7 text-[#00d959] shrink-0" aria-hidden="true" />
                <span>Tap IN Berhasil · Selamat Berolahraga</span>
              </div>
              <span className="font-mono-tabular text-base sm:text-lg font-semibold text-[#f5f5f7] shrink-0">
                Masuk {payload.checkedInAtLabel}
              </span>
            </div>

            <div className="p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center gap-8 sm:gap-10">
              <KioskMemberPortrait
                name={payload.memberName ?? 'Anggota UB'}
                photoUrl={payload.photoUrl}
              />

              <div className="flex-1 min-w-0 w-full text-center md:text-left space-y-6">
                <div className="space-y-2">
                  <div className="font-mono-tabular text-sm sm:text-base font-medium text-[#86868b]">
                    {payload.memberCategory ?? 'Anggota UB'} · {payload.memberId}
                    {payload.memberInstitutionalId ? ` · ${payload.memberInstitutionalId}` : ''}
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.025em] text-[#f5f5f7] leading-tight text-balance">
                    {payload.memberName}
                  </h1>
                  <div
                    data-testid="kiosk-member-active-status"
                    className="inline-flex items-center justify-center md:justify-start gap-2 text-base sm:text-lg font-semibold text-[#00d959] pt-0.5"
                  >
                    <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>Member Aktif</span>
                    {payload.membershipEndsAtLabel && (
                      <span className="text-[#86868b] font-normal text-sm sm:text-base">
                        · Berlaku s/d {payload.membershipEndsAtLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Assigned Locker Key Callout */}
                <div className="p-5 sm:p-6 rounded-[24px] bg-[#000000] border border-[#00d959]/45 flex flex-col sm:flex-row items-center justify-between gap-5">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-[18px] bg-[#00d959]/12 border border-[#00d959]/40 flex items-center justify-center shrink-0">
                      <KeyRound className="w-7 h-7 text-[#00d959]" aria-hidden="true" />
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-semibold text-[#00d959]">
                        Nomor Kunci Loker Anda
                      </div>
                      <p className="text-sm sm:text-base text-[#cccccc] mt-1">
                        Silakan ambil kunci fisik nomor{' '}
                        <strong className="text-[#f5f5f7] font-semibold">
                          {payload.assignedKeyNumber ?? '-'}
                        </strong>{' '}
                        di rak penyimpanan kunci dekat pintu masuk.
                      </p>
                    </div>
                  </div>
                  <div
                    data-testid="kiosk-assigned-locker"
                    className="font-mono-tabular text-4xl sm:text-5xl font-semibold text-[#00d959] px-6 py-3 rounded-[20px] bg-[#00d959]/10 border border-[#00d959]/45 shrink-0"
                  >
                    {payload.assignedLockerCode ?? `#${payload.assignedKeyNumber ?? '-'}`}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center md:justify-between gap-4 pt-3 border-t border-[#333336] text-sm sm:text-base text-[#86868b]">
                  <span>
                    Jam Masuk:{' '}
                    <strong className="font-mono-tabular text-[#f5f5f7]">
                      {payload.checkedInAtLabel}
                    </strong>
                  </span>
                  <span>Tap kartu lagi setelah 1 menit saat hendak keluar</span>
                </div>
              </div>
            </div>

            <AutoReturnFooterBar
              remainingSeconds={remainingSeconds}
              progressPct={progressPct}
              accentClass="bg-[#00d959]"
            />
          </div>
        )}

        {/* ALREADY CHECKED IN (< 1 MINUTE RE-TAP) */}
        {state === 'already_checked_in' && (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-5xl bg-[#111111] border border-[#ff791b]/50 rounded-[28px] overflow-hidden"
          >
            <div className="px-6 sm:px-10 py-4 sm:py-5 bg-[#311400] border-b border-[#ff791b]/35 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-[#ff791b] text-lg sm:text-2xl font-semibold">
                <Clock className="w-7 h-7 text-[#ff791b] shrink-0" aria-hidden="true" />
                <span>Anda Sudah Tap IN · Sesi Sedang Aktif</span>
              </div>
              <span className="font-mono-tabular text-base sm:text-lg font-semibold text-[#f5f5f7] shrink-0">
                Masuk {payload.checkedInAtLabel}
              </span>
            </div>

            <div className="p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center gap-8 sm:gap-10">
              <KioskMemberPortrait
                name={payload.memberName ?? 'Anggota UB'}
                photoUrl={payload.photoUrl}
              />

              <div className="flex-1 min-w-0 w-full text-center md:text-left space-y-6">
                <div className="space-y-2">
                  <div className="font-mono-tabular text-sm sm:text-base font-medium text-[#86868b]">
                    {payload.memberCategory ?? 'Anggota UB'} · {payload.memberId}
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.025em] text-[#f5f5f7] leading-tight text-balance">
                    {payload.memberName}
                  </h1>
                  <div className="inline-flex items-center justify-center md:justify-start gap-2 text-base font-semibold text-[#00d959]">
                    <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>Member Aktif</span>
                    {payload.membershipEndsAtLabel && (
                      <span className="text-[#86868b] font-normal text-sm sm:text-base">
                        · Berlaku s/d {payload.membershipEndsAtLabel}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  data-testid="kiosk-already-checked-in"
                  className="p-5 sm:p-6 rounded-[24px] bg-[#311400]/65 border border-[#ff791b]/45 flex flex-col sm:flex-row items-center justify-between gap-5"
                >
                  <div className="text-left space-y-1.5">
                    <div className="text-lg sm:text-xl font-semibold text-[#ff791b]">
                      Kartu Anda sudah tercatat masuk pukul {payload.checkedInAtLabel}
                    </div>
                    <p className="text-sm sm:text-base text-[#f5f5f7]/90 leading-relaxed">
                      Anda sedang menggunakan kunci loker nomor{' '}
                      <strong className="text-[#f5f5f7]">
                        {payload.assignedKeyNumber ?? '-'}
                      </strong>
                      . Tap OUT baru dapat dilakukan setelah minimal 1 menit berada di gym (
                      <strong className="font-mono-tabular text-[#ff791b]">
                        {payload.secondsUntilTapOut ?? 60} detik lagi
                      </strong>
                      ).
                    </p>
                  </div>
                  {(payload.assignedLockerCode || payload.assignedKeyNumber) && (
                    <div className="font-mono-tabular text-3xl sm:text-4xl font-semibold text-[#ff791b] px-5 py-2.5 rounded-[20px] bg-[#000000] border border-[#ff791b]/50 shrink-0">
                      {payload.assignedLockerCode ?? `#${payload.assignedKeyNumber}`}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <AutoReturnFooterBar
              remainingSeconds={remainingSeconds}
              progressPct={progressPct}
              accentClass="bg-[#ff791b]"
            />
          </div>
        )}

        {/* TAP OUT SUCCESS — Farewell Copy + Duration + Mandatory Locker Return Reminder */}
        {state === 'success' && payload.direction === 'tap_out' && (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-5xl bg-[#111111] border border-[#0071e3]/50 rounded-[28px] overflow-hidden"
          >
            <div className="px-6 sm:px-10 py-4 sm:py-5 bg-[#000000] border-b border-[#0071e3]/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-[#4ea1ff] text-lg sm:text-2xl font-semibold">
                <CheckCircle2 className="w-7 h-7 text-[#0071e3] shrink-0" aria-hidden="true" />
                <span>Tap OUT Berhasil · Sesi Latihan Selesai</span>
              </div>
              <span className="font-mono-tabular text-base sm:text-lg font-semibold text-[#f5f5f7] shrink-0">
                Keluar {payload.checkedOutAtLabel}
              </span>
            </div>

            <div className="p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center gap-8 sm:gap-10">
              <KioskMemberPortrait
                name={payload.memberName ?? 'Anggota UB'}
                photoUrl={payload.photoUrl}
              />

              <div className="flex-1 min-w-0 w-full text-center md:text-left space-y-5">
                <div className="space-y-1.5">
                  <div className="font-mono-tabular text-sm sm:text-base font-medium text-[#86868b]">
                    {payload.memberCategory ?? 'Anggota UB'} · {payload.memberId}
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.025em] text-[#f5f5f7] leading-tight text-balance">
                    Sampai jumpa kembali,{' '}
                    {payload.memberFirstName ?? getFirstName(payload.memberName ?? 'Anggota')}!
                  </h1>
                  <p className="text-base sm:text-lg text-[#cccccc]">
                    Terima kasih telah berolahraga di UB Sport Center. Tetap jaga kesehatan dan hati-hati di jalan.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 py-4 px-5 rounded-[20px] bg-[#000000] border border-[#333336]">
                  <div>
                    <div className="text-xs sm:text-sm font-medium text-[#86868b]">
                      Masuk &amp; Keluar
                    </div>
                    <div className="font-mono-tabular text-lg sm:text-2xl font-semibold text-[#f5f5f7] mt-1">
                      {payload.checkedInAtLabel ? `${payload.checkedInAtLabel.replace(' WIB', '')} – ` : ''}
                      {payload.checkedOutAtLabel}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-medium text-[#86868b]">
                      Durasi Latihan
                    </div>
                    <div className="font-mono-tabular text-lg sm:text-2xl font-semibold text-[#00d959] mt-1">
                      {payload.durationHms ?? '00:00:00'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <AutoReturnFooterBar
              remainingSeconds={remainingSeconds}
              progressPct={progressPct}
              accentClass="bg-[#0071e3]"
            />
          </div>
        )}

        {/* DUPLICATE TAP DEBOUNCE (<10s after Tap OUT or rejection) */}
        {state === 'ignored_duplicate' && (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-2xl bg-[#111111] border border-[#0071e3]/45 rounded-[28px] overflow-hidden"
          >
            <div className="p-10 sm:p-14 text-center space-y-5">
              <div className="mx-auto w-20 h-20 rounded-full bg-[#000000] border border-[#0071e3]/50 flex items-center justify-center">
                <Info className="w-10 h-10 text-[#0071e3]" aria-hidden="true" />
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#f5f5f7]">
                Kartu Baru Saja Terbaca
              </h1>
              <p className="text-base sm:text-xl text-[#cccccc] leading-relaxed">
                {payload.reasonAction ??
                  'Tap Anda baru saja diproses beberapa detik lalu. Tidak ada pencatatan ganda.'}
              </p>
            </div>
            <AutoReturnFooterBar
              remainingSeconds={remainingSeconds}
              progressPct={progressPct}
              accentClass="bg-[#0071e3]"
            />
          </div>
        )}

        {/* REJECTED */}
        {state === 'rejected' && (
          <div
            role="alert"
            aria-live="assertive"
            className="w-full max-w-4xl bg-[#111111] border border-[#ff791b]/55 rounded-[28px] overflow-hidden"
          >
            <div className="px-6 sm:px-10 py-4 sm:py-5 bg-[#311400] border-b border-[#ff791b]/40 flex items-center gap-3 text-[#ff791b] text-xl sm:text-2xl font-semibold">
              <XCircle className="w-7 h-7 text-[#ff791b] shrink-0" aria-hidden="true" />
              <span>
                {payload.direction === 'tap_out'
                  ? 'Tap OUT Belum Bisa Diproses'
                  : 'Akses Masuk Ditolak'}
              </span>
            </div>

            <div className="p-8 sm:p-12 flex flex-col md:flex-row items-center gap-8 text-center md:text-left">
              {payload.memberName ? (
                <KioskMemberPortrait
                  name={payload.memberName}
                  photoUrl={payload.photoUrl}
                  sizeClass="w-36 h-36 sm:w-44 sm:h-44"
                />
              ) : (
                <div className="mx-auto md:mx-0 w-28 h-28 sm:w-32 sm:h-32 rounded-[24px] bg-[#311400] border border-[#ff791b]/50 flex items-center justify-center shrink-0">
                  <XCircle className="w-14 h-14 text-[#ff791b]" aria-hidden="true" />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-3">
                {payload.memberName && (
                  <div className="text-sm sm:text-base font-mono-tabular text-[#86868b]">
                    {payload.memberName}
                    {payload.memberId ? ` · ${payload.memberId}` : ''}
                  </div>
                )}
                <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#f5f5f7] text-balance leading-tight">
                  {payload.reasonTitle}
                </h1>
                {payload.reasonAction && (
                  <p className="text-base sm:text-xl text-[#cccccc] leading-relaxed">
                    {payload.reasonAction}
                  </p>
                )}
              </div>
            </div>

            <AutoReturnFooterBar
              remainingSeconds={remainingSeconds}
              progressPct={progressPct}
              accentClass="bg-[#ff791b]"
            />
          </div>
        )}

        {/* ERROR */}
        {state === 'error' && (
          <div
            role="alert"
            aria-live="assertive"
            className="w-full max-w-3xl bg-[#111111] border border-[#ff791b]/50 rounded-[28px] overflow-hidden"
          >
            <div className="px-6 sm:px-10 py-4 sm:py-5 bg-[#311400] border-b border-[#ff791b]/35 flex items-center gap-3 text-[#ff791b] text-xl sm:text-2xl font-semibold">
              <AlertOctagon className="w-7 h-7 text-[#ff791b] shrink-0" aria-hidden="true" />
              <span>Gangguan Perangkat</span>
            </div>

            <div className="p-8 sm:p-12 text-center space-y-6">
              <div className="mx-auto w-24 h-24 rounded-full bg-[#311400] border border-[#ff791b]/50 flex items-center justify-center">
                <AlertOctagon className="w-12 h-12 text-[#ff791b]" aria-hidden="true" />
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#f5f5f7] text-balance">
                Perangkat reader sedang bermasalah. Silakan lapor ke petugas.
              </h1>
              <div className="inline-block px-4 py-2 rounded-[980px] bg-[#000000] border border-[#333336] font-mono-tabular text-lg font-semibold text-[#ff791b]">
                Kode: {payload.errorCode ?? 'KSK-204'}
              </div>
            </div>

            <AutoReturnFooterBar
              remainingSeconds={remainingSeconds}
              progressPct={progressPct}
              accentClass="bg-[#ff791b]"
            />
          </div>
        )}

        {/* OFFLINE */}
        {state === 'offline' && (
          <div
            role="alert"
            aria-live="assertive"
            className="w-full max-w-3xl bg-[#111111] border border-[#ff791b]/50 rounded-[28px] overflow-hidden"
          >
            <div className="px-6 sm:px-10 py-4 sm:py-5 bg-[#311400] border-b border-[#ff791b]/35 flex items-center gap-3 text-[#ff791b] text-xl sm:text-2xl font-semibold">
              <WifiOff className="w-7 h-7 text-[#ff791b] shrink-0" aria-hidden="true" />
              <span>Koneksi Terputus</span>
            </div>

            <div className="p-8 sm:p-12 text-center space-y-6">
              <div className="mx-auto w-24 h-24 rounded-full bg-[#311400] border border-[#ff791b]/50 flex items-center justify-center">
                <WifiOff className="w-12 h-12 text-[#ff791b]" aria-hidden="true" />
              </div>
              <div className="space-y-3">
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#f5f5f7] text-balance">
                  Reader tidak dapat terhubung ke server.
                </h1>
                <p className="text-lg sm:text-xl text-[#cccccc]">
                  Tap belum tercatat sampai koneksi pulih. Silakan hubungi petugas di meja front-desk.
                </p>
              </div>
            </div>

            <AutoReturnFooterBar
              remainingSeconds={remainingSeconds}
              progressPct={progressPct}
              accentClass="bg-[#ff791b]"
            />
          </div>
        )}
      </main>

      <footer className="px-6 sm:px-12 pb-6 pt-2 flex items-center justify-end text-[#86868b] text-sm sm:text-base">
        <button
          type="button"
          onClick={onExitKiosk}
          className="h-11 px-5 rounded-[980px] bg-[#333336] hover:bg-[#424245] text-sm font-medium text-[#f5f5f7] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Keluar Kiosk</span>
        </button>
      </footer>
    </div>
  );
}
