import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { HERO_IMAGE_URL } from '../../data/mockData';
import { FourPointStar } from '../ui/DesignSystemPrimitives';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onLoginSuccess: (email: string, password: string) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'danger' | 'info') => void;
}

export function LoginModal({
  open,
  onClose,
  onLoginSuccess,
  onNotify,
}: LoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [forgotMode, setForgotMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');

  const handleGoogleContinue = () => {
    onNotify('Login Google belum terhubung. Gunakan email dan password akun database.', 'info');
  };

  const fillDemoAccount = () => {
    onNotify('Buat akun admin atau staf melalui script backend/scripts/create_staff.php.', 'info');
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Masukkan alamat email yang valid.';
    }

    if (!forgotMode && password.length === 0) {
      nextErrors.password = 'Password wajib diisi.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoginError('');
    setIsSubmitting(true);
    try {
      await onLoginSuccess(email.trim(), password);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Tidak dapat memverifikasi akun.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4 lg:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Masuk ke Akun UB Sport Center"
    >
      <div className="relative w-full h-full sm:h-auto sm:max-h-[92vh] max-w-6xl bg-[#111111] border border-[#333336] sm:rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT VISUAL PANEL — Absolute Black #000000 stage */}
        <div className="hidden lg:flex lg:col-span-6 relative bg-[#000000] text-[#f5f5f7] overflow-hidden min-h-[640px]">
          <img
            src={HERO_IMAGE_URL}
            alt="Atlet berlatih di UB Sport Center"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center grayscale contrast-125 opacity-65"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/35 to-[#000000]/65"
          />

          {/* Subtle architectural divider lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <div className="absolute top-0 bottom-0 left-[14%] w-px bg-white/15" />
            <div className="absolute top-0 bottom-0 right-[14%] w-px bg-white/15" />
            <div className="absolute left-0 right-0 bottom-[21%] h-px bg-white/15" />
          </div>

          {/* Top-left emblem */}
          <div className="relative z-10 w-full flex flex-col justify-between p-7">
            <div className="flex items-start justify-between">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[5px] bg-[#311400] text-[#ff791b] text-xs font-semibold">
                <span>PORTAL STAFF &amp; ADMIN</span>
              </div>
            </div>

            {/* Vertical rotated editorial captions */}
            <div className="absolute right-4 top-12 bottom-[25%] flex flex-col justify-between items-center pointer-events-none select-none">
              <p
                className="text-[11px] leading-snug text-[#cccccc] max-w-[190px]"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                Sistem kontrol akses RFID dan pemantauan okupansi real-time UB Sport Center.
              </p>
              <p
                className="text-[11px] leading-snug text-[#f5f5f7] max-w-[190px]"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                Presisi operasional untuk{' '}
                <strong className="font-semibold text-[#00d959]">kebugaran, prestasi</strong>, dan
                pelayanan kampus.
              </p>
            </div>

            {/* Bottom Display Title + Star mark */}
            <div className="pt-8 flex items-end justify-between gap-4">
              <div className="font-display text-4xl xl:text-[42px] font-semibold tracking-[-0.03em] leading-[0.95] text-[#f5f5f7] uppercase">
                <div>SPORT</div>
                <div>
                  CENTER UB<span className="inline-block w-2.5 h-2.5 rounded-full bg-[#00d959] ml-1.5 align-baseline" />
                </div>
              </div>
              <FourPointStar className="w-8 h-8 text-[#86868b] shrink-0" />
            </div>
          </div>
        </div>

        {/* RIGHT FORM PANEL */}
        <div className="lg:col-span-6 relative bg-[#111111] text-[#f5f5f7] flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 overflow-y-auto">
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup halaman login"
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-[#333336] hover:bg-[#424245] text-[#f5f5f7] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-full max-w-md mx-auto space-y-6">
            {/* UB Sport Center Emblem Lockup */}
            <div className="flex flex-col items-center text-center">
              <div className="inline-flex flex-col items-center select-none">
                <div className="font-display text-3xl font-semibold tracking-tight text-[#f5f5f7] leading-none">
                  UB
                </div>
                <div className="text-[10px] font-semibold tracking-[0.14em] text-[#86868b] uppercase mt-1">
                  Sport Center
                </div>
              </div>
            </div>

            {/* Headline & Registration Switch */}
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight leading-snug text-[#f5f5f7]">
                {forgotMode
                  ? 'Atur Ulang Kata Sandi Akun Anda'
                  : 'Masuk ke Dashboard'}
              </h2>
              <p className="text-sm text-[#86868b]">
                {forgotMode ? (
                  <>
                    Reset kata sandi perlu bantuan administrator.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(false);
                        setErrors({});
                        setLoginError('');
                      }}
                      className="font-semibold text-[#0066cc] hover:underline cursor-pointer"
                    >
                      Kembali ke Masuk
                    </button>
                  </>
                ) : (
                  'Gunakan akun admin atau staf yang terdaftar di database.'
                )}
              </p>
            </div>

            {loginError && (
              <p
                role="alert"
                className="rounded-2xl border border-[#ff791b]/40 bg-[#311400] px-4 py-3 text-sm text-[#ffad75]"
              >
                {loginError}
              </p>
            )}

            {forgotMode ? (
              <div className="p-5 rounded-[20px] bg-[#000000] border border-[#00d959]/40 space-y-3">
                <div className="font-semibold text-[#f5f5f7] text-sm">Hubungi administrator</div>
                <p className="text-sm text-[#cccccc]">
                  Fitur reset melalui email belum tersedia. Minta administrator membuat
                  kata sandi baru untuk akun Anda.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setLoginError('');
                  }}
                  className="h-10 px-5 rounded-[980px] bg-[#0071e3] hover:bg-[#0077ed] text-[#ffffff] text-sm font-semibold cursor-pointer"
                >
                  Kembali ke Login
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="block text-xs font-semibold text-[#cccccc]">
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Masukkan email"
                    className={`w-full h-12 pl-6 pr-6 rounded-[980px] bg-white/[0.04] text-sm text-[#f5f5f7] placeholder:text-[#86868b] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
                      errors.email ? 'border-[#ff791b]' : 'border-[#6e6e73]'
                    }`}
                  />
                  {errors.email && (
                    <p className="text-xs text-[#ff791b] pl-3">{errors.email}</p>
                  )}
                </div>

                {!forgotMode && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-[#cccccc]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password"
                        className={`w-full h-12 pl-6 pr-12 rounded-[980px] bg-white/[0.04] text-sm text-[#f5f5f7] placeholder:text-[#86868b] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
                          errors.password ? 'border-[#ff791b]' : 'border-[#6e6e73]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-full text-[#86868b] hover:text-[#f5f5f7] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs text-[#ff791b] pl-3">{errors.password}</p>
                    )}
                  </div>
                )}

                {!forgotMode && (
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <span />
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setErrors({});
                      }}
                      className="font-semibold text-[#0066cc] hover:underline cursor-pointer"
                    >
                      Lupa password?
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-12 rounded-[980px] bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-60 text-[#ffffff] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111111]"
                >
                  {isSubmitting ? 'Memeriksa akun...' : 'Masuk'}
                </button>
              </form>
            )}

            {!forgotMode && (
              <div className="space-y-4 pt-1">
                <div className="text-center text-xs text-[#86868b]">
                  Alternatif login belum tersedia
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleGoogleContinue}
                    aria-label="Login Google belum tersedia"
                    title="Login Google belum terhubung"
                    className="w-12 h-12 rounded-full bg-[#333336] border border-[#6e6e73]/50 hover:bg-[#424245] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  </button>
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={fillDemoAccount}
                    className="text-xs text-[#86868b] hover:text-[#f5f5f7] underline cursor-pointer"
                  >
                    Cara menambahkan akun staff
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
