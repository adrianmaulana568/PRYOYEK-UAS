import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  WifiOff,
  X,
  ChevronLeft,
  ChevronRight,
  Wifi,
  Ban,
} from 'lucide-react';
import type { DashboardConnectionState } from '../../types/sportCenter';
import { getInitials } from '../../utils/operations';

export function FourPointStar({
  className = 'w-8 h-8',
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={1.35}
      className={className}
      aria-hidden="true"
    >
      <path d="M18 2C18.5 11.5 24.5 17.5 34 18C24.5 18.5 18.5 24.5 18 34C17.5 24.5 11.5 18.5 2 18C11.5 17.5 17.5 11.5 18 2Z" />
    </svg>
  );
}

export function UbFlowerEmblem({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-full bg-[#000000] border border-[#6e6e73]/50 p-1.5 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-full h-full">
        <path
          d="M20 5C23.5 9.5 23.5 15 20 19C16.5 15 16.5 9.5 20 5Z"
          fill="#f5f5f7"
        />
        <path
          d="M20 35C16.5 30.5 16.5 25 20 21C23.5 25 23.5 30.5 20 35Z"
          fill="#f5f5f7"
        />
        <path
          d="M5 20C9.5 16.5 15 16.5 19 20C15 23.5 9.5 23.5 5 20Z"
          fill="#0071e3"
        />
        <path
          d="M35 20C30.5 23.5 25 23.5 21 20C25 16.5 30.5 16.5 35 20Z"
          fill="#0071e3"
        />
        <circle cx="20" cy="20" r="2.2" fill="#00d959" />
      </svg>
    </div>
  );
}

export function UbLogoMark({
  inverted = false,
  compact = false,
}: {
  inverted?: boolean;
  compact?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        className={`inline-flex flex-col leading-none font-display tracking-tight ${
          inverted ? 'text-[#f5f5f7]' : 'text-[#1d1d1f] dark:text-[#f5f5f7]'
        }`}
      >
        <span className="text-xl font-semibold tracking-[-0.03em]">UB</span>
        {!compact && (
          <span className="text-[10px] font-semibold tracking-[0.12em] uppercase opacity-75">
            Sport Center
          </span>
        )}
      </span>
    </span>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-[980px] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111111] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer';

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[#0071e3] text-[#ffffff] hover:bg-[#0077ed] active:bg-[#0066cc]',
    secondary:
      'bg-transparent text-[#1d1d1f] border border-[#1d1d1f] hover:bg-[#1d1d1f]/5 dark:bg-[#333336] dark:text-[#f5f5f7] dark:border-transparent dark:hover:bg-[#424245]',
    ghost:
      'bg-transparent text-[#1d1d1f] hover:bg-[#1d1d1f]/8 dark:text-[#cccccc] dark:hover:bg-[#333336]/70 dark:hover:text-[#f5f5f7]',
    danger:
      'bg-[#b64400] text-[#ffffff] hover:bg-[#cc4c00] dark:bg-[#b64400] dark:hover:bg-[#ff791b] dark:hover:text-[#000000]',
  };

  const sizes: Record<ButtonSize, string> = {
    sm: 'h-9 px-4 text-xs',
    md: 'h-10 px-5 text-sm',
    lg: 'h-12 px-7 text-[15px]',
  };

  return (
    <button
      type={type}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export type BadgeTone = 'active' | 'overtime' | 'completed' | 'warning' | 'danger' | 'info' | 'neutral';

export function Badge({
  tone = 'neutral',
  children,
  className = '',
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<BadgeTone, string> = {
    active:
      'bg-[#00d959]/12 text-[#008a38] border-[#00d959]/35 dark:bg-[#00d959]/12 dark:text-[#00d959] dark:border-[#00d959]/30',
    overtime:
      'bg-[#311400]/10 text-[#b64400] border-[#b64400]/30 dark:bg-[#311400] dark:text-[#ff791b] dark:border-[#ff791b]/30',
    completed:
      'bg-[#f5f5f7] text-[#6e6e73] border-[#d2d2d7] dark:bg-[#333336] dark:text-[#cccccc] dark:border-[#6e6e73]/40',
    warning:
      'bg-[#311400]/10 text-[#b64400] border-[#b64400]/30 dark:bg-[#311400] dark:text-[#ff791b] dark:border-[#ff791b]/30',
    danger:
      'bg-[#b64400]/12 text-[#b64400] border-[#b64400]/35 dark:bg-[#311400] dark:text-[#ff791b] dark:border-[#ff791b]/40',
    info:
      'bg-[#0071e3]/10 text-[#0066cc] border-[#0071e3]/30 dark:bg-[#0071e3]/15 dark:text-[#4ea1ff] dark:border-[#0071e3]/40',
    neutral:
      'bg-[#f5f5f7] text-[#1d1d1f] border-[#d2d2d7] dark:bg-[#333336] dark:text-[#cccccc] dark:border-[#6e6e73]/40',
  };

  const icons: Record<BadgeTone, React.ReactNode> = {
    active: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    overtime: <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    completed: <CheckCircle2 className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />,
    warning: <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    danger: <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    info: <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    neutral: null,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[5px] border text-xs font-semibold whitespace-nowrap shrink-0 ${styles[tone]} ${className}`}
    >
      {icons[tone]}
      <span>{children}</span>
    </span>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-[#ffffff] dark:bg-[#000000] border border-[#d2d2d7] dark:border-[#333336] rounded-[28px] ${className}`}
    >
      {children}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  id?: string;
}

export function Input({ label, error, id, className = '', ...props }: InputProps) {
  const inputId = id || React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`h-10 w-full rounded-[980px] border bg-[#ffffff] dark:bg-white/[0.04] pl-5 pr-5 text-sm text-[#1d1d1f] dark:text-[#f5f5f7] placeholder:text-[#86868b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
          error
            ? 'border-[#ff791b] dark:border-[#ff791b]'
            : 'border-[#d2d2d7] dark:border-[#6e6e73]'
        } ${className}`}
        aria-invalid={error ? 'true' : undefined}
        {...props}
      />
      {error && <p className="text-xs text-[#b64400] dark:text-[#ff791b] pl-2">{error}</p>}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { value: string; label: string }[];
}

export function Select({ label, options, id, className = '', ...props }: SelectProps) {
  const selectId = id || React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="text-xs font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`h-10 rounded-[980px] border border-[#d2d2d7] dark:border-[#6e6e73] bg-[#ffffff] dark:bg-[#111111] px-4 text-sm text-[#1d1d1f] dark:text-[#f5f5f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#111111] text-[#1d1d1f] dark:text-[#f5f5f7]">
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function DatePicker({
  label,
  value,
  onChange,
  id,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  id?: string;
}) {
  const dateId = id || React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={dateId}
          className="text-xs font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7]"
        >
          {label}
        </label>
      )}
      <input
        id={dateId}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-[980px] border border-[#d2d2d7] dark:border-[#6e6e73] bg-[#ffffff] dark:bg-white/[0.04] px-4 text-sm text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
      />
    </div>
  );
}

export function Avatar({
  name,
  photoUrl,
  showPhoto = true,
  size = 'md',
}: {
  name: string;
  photoUrl?: string;
  showPhoto?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [imgError, setImgError] = useState(false);
  const initials = getInitials(name);

  const dims: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-24 h-24 text-2xl',
  };

  if (showPhoto && photoUrl && !imgError) {
    return (
      <img
        src={photoUrl}
        alt={`Foto ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims[size]} rounded-full object-cover border border-[#d2d2d7] dark:border-[#6e6e73] shrink-0 bg-[#111111]`}
      />
    );
  }

  return (
    <span
      aria-label={`Inisial ${name}`}
      className={`${dims[size]} inline-flex items-center justify-center rounded-full bg-[#0071e3]/12 text-[#0066cc] dark:bg-[#333336] dark:text-[#f5f5f7] font-semibold border border-[#0071e3]/25 dark:border-[#6e6e73]/60 shrink-0 select-none`}
    >
      {initials}
    </span>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  tone = 'neutral',
  icon,
}: {
  label: string;
  value: string | number;
  subtext: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  icon?: React.ReactNode;
}) {
  const valueTone: Record<string, string> = {
    neutral: 'text-[#1d1d1f] dark:text-[#f5f5f7]',
    success: 'text-[#008a38] dark:text-[#00d959]',
    warning: 'text-[#b64400] dark:text-[#ff791b]',
    danger: 'text-[#b64400] dark:text-[#ff791b]',
    info: 'text-[#0066cc] dark:text-[#2997ff]',
  };

  const iconTone: Record<string, string> = {
    neutral: 'bg-[#f5f5f7] text-[#1d1d1f] dark:bg-[#333336] dark:text-[#cccccc]',
    success: 'bg-[#00d959]/12 text-[#008a38] dark:bg-[#00d959]/15 dark:text-[#00d959]',
    warning: 'bg-[#311400]/10 text-[#b64400] dark:bg-[#311400] dark:text-[#ff791b]',
    danger: 'bg-[#311400]/12 text-[#b64400] dark:bg-[#311400] dark:text-[#ff791b]',
    info: 'bg-[#0071e3]/10 text-[#0066cc] dark:bg-[#0071e3]/18 dark:text-[#4ea1ff]',
  };

  return (
    <Card className="p-5 flex flex-col justify-between gap-3 hover:border-[#86868b] dark:hover:border-[#6e6e73] transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-semibold tracking-tight text-[#6e6e73] dark:text-[#86868b]">{label}</div>
        {icon && (
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${iconTone[tone]}`}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>
      <div
        className={`font-display text-3xl font-semibold tracking-[-0.02em] tabular-nums ${valueTone[tone]}`}
      >
        {value}
      </div>
      <div className="text-xs text-[#6e6e73] dark:text-[#86868b]">{subtext}</div>
    </Card>
  );
}

export function LiveIndicator({
  state,
  lastUpdatedLabel,
}: {
  state: DashboardConnectionState;
  lastUpdatedLabel: string;
}) {
  if (state === 'live') {
    return (
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[980px] border border-[#00d959]/35 bg-[#00d959]/10 dark:bg-[#000000] dark:border-[#00d959]/40 text-[#008a38] dark:text-[#00d959] text-xs font-semibold whitespace-nowrap shrink-0">
        <span className="w-2 h-2 rounded-full bg-[#00d959]" aria-hidden="true" />
        <span>Live</span>
        <span className="text-[#6e6e73] dark:text-[#86868b] tabular-nums hidden xl:inline">
          · {lastUpdatedLabel}
        </span>
      </div>
    );
  }

  if (state === 'reconnecting') {
    return (
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[980px] border border-[#ff791b]/40 bg-[#311400]/10 dark:bg-[#311400] text-[#b64400] dark:text-[#ff791b] text-xs font-semibold whitespace-nowrap shrink-0">
        <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        <span>Menghubungkan ulang...</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[980px] border border-[#ff791b]/45 bg-[#311400]/15 dark:bg-[#311400] text-[#b64400] dark:text-[#ff791b] text-xs font-semibold whitespace-nowrap shrink-0">
      <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Offline</span>
      <span className="text-[#b64400]/80 dark:text-[#ff791b]/80 tabular-nums hidden xl:inline">
        · Data tertunda ({lastUpdatedLabel})
      </span>
    </div>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[10px] bg-[#e5e5ea] dark:bg-[#333336] ${className}`}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-full bg-[#f5f5f7] dark:bg-[#333336] flex items-center justify-center text-[#6e6e73] dark:text-[#cccccc]">
        <Info className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{title}</h3>
      <p className="text-sm text-[#6e6e73] dark:text-[#86868b] max-w-md">{description}</p>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-1">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full max-w-lg bg-[#ffffff] dark:bg-[#111111] border-l border-[#d2d2d7] dark:border-[#333336] h-full flex flex-col"
      >
        <div className="px-6 py-4 border-b border-[#d2d2d7] dark:border-[#333336] flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{title}</h2>
            {subtitle && (
              <p className="text-sm text-[#6e6e73] dark:text-[#86868b] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="w-10 h-10 inline-flex items-center justify-center rounded-full text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-[#f5f5f7] dark:text-[#cccccc] dark:bg-[#333336]/60 dark:hover:text-[#f5f5f7] dark:hover:bg-[#333336] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </aside>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${maxWidth} bg-[#ffffff] dark:bg-[#111111] border border-[#d2d2d7] dark:border-[#333336] rounded-[28px] overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-[#d2d2d7] dark:border-[#333336] flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="w-10 h-10 inline-flex items-center justify-center rounded-full text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-[#f5f5f7] dark:text-[#cccccc] dark:bg-[#333336]/60 dark:hover:text-[#f5f5f7] dark:hover:bg-[#333336] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Toast({
  message,
  tone = 'info',
  onDismiss,
}: {
  message: string | null;
  tone?: 'success' | 'danger' | 'info';
  onDismiss: () => void;
}) {
  if (!message) return null;
  const styles = {
    success: 'bg-[#000000] text-[#f5f5f7] border-[#00d959]/50',
    danger: 'bg-[#311400] text-[#ff791b] border-[#ff791b]/50',
    info: 'bg-[#111111] text-[#f5f5f7] border-[#6e6e73]/60',
  };
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-28 right-4 sm:right-6 z-50 max-w-sm flex items-center gap-3 px-4 py-3 rounded-[980px] border text-sm font-medium ${styles[tone]}`}
    >
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${
          tone === 'success' ? 'bg-[#00d959]' : tone === 'danger' ? 'bg-[#ff791b]' : 'bg-[#0071e3]'
        }`}
        aria-hidden="true"
      />
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup notifikasi"
        className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  pageSize,
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-3">
      <div className="flex items-center gap-3">
        <span className="text-sm text-[#6e6e73] dark:text-[#86868b] tabular-nums">
          Halaman {page} dari {Math.max(1, totalPages)}
        </span>
        {pageSize !== undefined && onPageSizeChange && (
          <label className="inline-flex items-center gap-2 text-xs text-[#6e6e73] dark:text-[#86868b]">
            <span>Baris:</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 rounded-[980px] border border-[#d2d2d7] dark:border-[#6e6e73] bg-[#ffffff] dark:bg-[#111111] px-3 text-xs font-medium text-[#1d1d1f] dark:text-[#f5f5f7]"
            >
              {[5, 10, 20].map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Sebelumnya</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Halaman berikutnya"
        >
          <span>Berikutnya</span>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

export type DeviceHealthStatus = 'online' | 'offline' | 'disabled';

export function DeviceStatusChip({ status }: { status: DeviceHealthStatus }) {
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[5px] border text-xs font-semibold whitespace-nowrap shrink-0 bg-[#00d959]/12 text-[#008a38] border-[#00d959]/35 dark:bg-[#00d959]/12 dark:text-[#00d959] dark:border-[#00d959]/30">
        <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Online</span>
      </span>
    );
  }
  if (status === 'offline') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[5px] border text-xs font-semibold whitespace-nowrap shrink-0 bg-[#311400]/12 text-[#b64400] border-[#b64400]/35 dark:bg-[#311400] dark:text-[#ff791b] dark:border-[#ff791b]/35">
        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Offline</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[5px] border text-xs font-semibold whitespace-nowrap shrink-0 bg-[#f5f5f7] text-[#6e6e73] border-[#d2d2d7] dark:bg-[#333336] dark:text-[#cccccc] dark:border-[#6e6e73]/40">
      <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Nonaktif</span>
    </span>
  );
}

export function Countdown({
  seconds,
  label = 'detik',
  size = 'md',
  urgentThreshold = 10,
}: {
  seconds: number;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  urgentThreshold?: number;
}) {
  const styles = {
    sm: 'text-xs px-3 py-1',
    md: 'text-sm px-3.5 py-1.5',
    lg: 'text-2xl px-5 py-2',
  };
  const isUrgent = seconds <= urgentThreshold;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[980px] border font-mono-tabular font-semibold transition-colors ${
        isUrgent
          ? 'border-[#ff791b]/50 bg-[#311400]/12 text-[#b64400] dark:bg-[#311400] dark:border-[#ff791b]/60 dark:text-[#ff791b]'
          : 'border-[#d2d2d7] bg-[#f5f5f7] text-[#1d1d1f] dark:bg-[#333336] dark:border-[#6e6e73]/50 dark:text-[#f5f5f7]'
      } ${styles[size]}`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {Math.max(0, seconds)} {label}
      </span>
    </span>
  );
}

export function Stepper({
  steps,
  currentStep,
  completedSteps,
  onSelectStep,
}: {
  steps: { number: number; label: string }[];
  currentStep: number;
  completedSteps: number[];
  onSelectStep?: (step: number) => void;
}) {
  return (
    <nav aria-label="Tahapan proses" className="overflow-x-auto pb-1">
      <ol className="flex items-center gap-2 min-w-max">
        {steps.map((s) => {
          const isCurrent = s.number === currentStep;
          const isDone = completedSteps.includes(s.number) && s.number < currentStep;
          const canJump = Boolean(onSelectStep) && (isDone || s.number < currentStep);
          return (
            <li key={s.number} className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canJump && !isCurrent}
                onClick={() => canJump && onSelectStep?.(s.number)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`h-9 px-4 rounded-[36px] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                  isCurrent
                    ? 'bg-[#0071e3] text-[#ffffff]'
                    : isDone
                    ? 'bg-[#00d959]/12 text-[#008a38] border border-[#00d959]/35 dark:bg-[#00d959]/12 dark:text-[#00d959] dark:border-[#00d959]/35 cursor-pointer'
                    : 'bg-[#f5f5f7] text-[#6e6e73] border border-[#d2d2d7] dark:bg-[#333336]/70 dark:text-[#86868b] dark:border-transparent'
                }`}
              >
                <span className="font-mono-tabular">{s.number}.</span>
                <span>{s.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function MaskedValueField({
  value,
  canReveal = false,
  label = 'UID',
}: {
  value: string;
  canReveal?: boolean;
  label?: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const clean = value.trim();
  const masked = clean.length <= 4 ? clean : `••••${clean.slice(-4)}`;

  if (!clean) {
    return <span className="text-xs text-zinc-400">Belum ada</span>;
  }

  return (
    <span className="inline-flex items-center gap-2 font-mono-tabular">
      <span title={canReveal ? clean : `${label} disamarkan (${masked})`}>
        {revealed && canReveal ? clean : masked}
      </span>
      {canReveal && (
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className="text-[11px] font-sans font-semibold text-[#0066cc] dark:text-[#2997ff] hover:underline cursor-pointer"
        >
          {revealed ? 'Sembunyikan' : 'Tampilkan'}
        </button>
      )}
    </span>
  );
}

export function DraftIndicator({
  savedAt,
  onDiscard,
}: {
  savedAt: string | null;
  onDiscard?: () => void;
}) {
  if (!savedAt) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] border border-[#d2d2d7] dark:border-[#333336] bg-[#f5f5f7] dark:bg-[#111111] text-xs text-[#6e6e73] dark:text-[#86868b] whitespace-nowrap">
        <span>Draf otomatis aktif</span>
      </span>
    );
  }
  return (
    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[5px] border border-[#ff791b]/35 bg-[#311400]/10 dark:bg-[#311400] text-xs text-[#b64400] dark:text-[#ff791b] whitespace-nowrap">
      <span>Draf tersimpan · {savedAt}</span>
      {onDiscard && (
        <button
          type="button"
          onClick={onDiscard}
          className="font-semibold underline hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] cursor-pointer"
        >
          Hapus Draf
        </button>
      )}
    </div>
  );
}

export interface PhoneInputProps extends Omit<InputProps, 'type'> {
  helperText?: string;
}

export function PhoneInput({ helperText, ...props }: PhoneInputProps) {
  return (
    <div className="space-y-1">
      <Input type="tel" placeholder="081234567890 atau +62812..." {...props} />
      {helperText && !props.error && (
        <p className="text-xs text-[#6e6e73] dark:text-[#86868b] pl-2">{helperText}</p>
      )}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'danger',
  requireReason = false,
  reasonLabel = 'Alasan tindakan',
  reasonPlaceholder = 'Tuliskan alasan singkat...',
  expectedConfirmText,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  expectedConfirmText?: string;
}) {
  const [reason, setReason] = useState('');
  const [typedText, setTypedText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setTypedText('');
      setError('');
    }
  }, [open]);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (requireReason && reason.trim().length < 4) {
      setError('Alasan wajib diisi minimal 4 karakter.');
      return;
    }
    if (
      expectedConfirmText &&
      typedText.trim().toLowerCase() !== expectedConfirmText.trim().toLowerCase()
    ) {
      setError(`Ketik "${expectedConfirmText}" persis untuk mengonfirmasi.`);
      return;
    }
    onConfirm(reason.trim());
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <form onSubmit={handleConfirm} className="space-y-4">
        <p className="text-sm text-[#6e6e73] dark:text-[#cccccc] leading-relaxed">
          {description}
        </p>

        {expectedConfirmText && (
          <div className="space-y-1.5">
            <label
              htmlFor="confirm-dialog-typed"
              className="block text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]"
            >
              Ketik nama anggota: <span className="font-bold">{expectedConfirmText}</span>
            </label>
            <input
              id="confirm-dialog-typed"
              type="text"
              value={typedText}
              onChange={(e) => {
                setTypedText(e.target.value);
                if (error) setError('');
              }}
              placeholder={expectedConfirmText}
              className="h-10 w-full rounded-[980px] border border-[#d2d2d7] dark:border-[#6e6e73] bg-[#ffffff] dark:bg-white/[0.04] px-4 text-sm text-[#1d1d1f] dark:text-[#f5f5f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
            />
          </div>
        )}

        {requireReason && (
          <div className="space-y-1.5">
            <label
              htmlFor="confirm-dialog-reason"
              className="block text-xs font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]"
            >
              {reasonLabel}
            </label>
            <textarea
              id="confirm-dialog-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder={reasonPlaceholder}
              className={`w-full rounded-[20px] border bg-[#ffffff] dark:bg-white/[0.04] px-4 py-3 text-sm text-[#1d1d1f] dark:text-[#f5f5f7] placeholder:text-[#86868b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
                error
                  ? 'border-[#ff791b]'
                  : 'border-[#d2d2d7] dark:border-[#6e6e73]'
              }`}
            />
          </div>
        )}

        {error && <p className="text-xs text-[#b64400] dark:text-[#ff791b]">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="submit" variant={tone}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function DurationCounter({
  checkedInAt,
  nowMs,
  stoppedAt = null,
}: {
  checkedInAt: string;
  nowMs: number;
  stoppedAt?: string | null;
}) {
  const startMs = Date.parse(checkedInAt);
  const endMs = stoppedAt ? Date.parse(stoppedAt) : nowMs;
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return <span className="font-mono-tabular">00:00:00</span>;
  }
  const diffSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return <span className="font-mono-tabular">{`${h}:${m}:${s}`}</span>;
}

export type LockerTileStatus =
  | 'available'
  | 'assigned'
  | 'in_use'
  | 'return_pending'
  | 'maintenance'
  | 'lost_key';

export function LockerTile({
  code,
  status,
  holderName,
  takenAt,
  onClick,
}: {
  code: string;
  status: LockerTileStatus;
  holderName?: string | null;
  takenAt?: string | null;
  onClick?: () => void;
}) {
  const styles: Record<LockerTileStatus, string> = {
    available:
      'bg-[#00d959]/10 border-[#00d959]/35 text-[#008a38] hover:border-[#00d959] dark:bg-[#000000] dark:border-[#00d959]/40 dark:text-[#00d959] dark:hover:border-[#00d959]',
    assigned:
      'bg-[#0071e3]/10 border-[#0071e3]/35 text-[#0066cc] hover:border-[#0071e3] dark:bg-[#0071e3]/15 dark:border-[#0071e3]/50 dark:text-[#f5f5f7] dark:hover:border-[#0071e3]',
    in_use:
      'bg-[#0071e3]/12 border-[#0071e3]/45 text-[#0066cc] hover:border-[#0071e3] dark:bg-[#0071e3]/20 dark:border-[#0071e3]/60 dark:text-[#f5f5f7] dark:hover:border-[#2997ff]',
    return_pending:
      'bg-[#311400]/10 border-[#ff791b]/50 text-[#b64400] hover:border-[#ff791b] dark:bg-[#311400] dark:border-[#ff791b]/55 dark:text-[#ff791b] dark:hover:border-[#ff791b]',
    lost_key:
      'bg-[#b64400]/12 border-[#b64400]/50 text-[#b64400] hover:border-[#b64400] dark:bg-[#2a0a0a] dark:border-[#ff453a]/60 dark:text-[#ff6961]',
    maintenance:
      'bg-[#f5f5f7] border-[#d2d2d7] text-[#6e6e73] hover:border-[#86868b] dark:bg-[#333336]/70 dark:border-[#6e6e73]/50 dark:text-[#86868b]',
  };

  const labelMap: Record<LockerTileStatus, string> = {
    available: 'Tersedia',
    assigned: 'Ditugaskan',
    in_use: 'Digunakan',
    return_pending: 'Menunggu Kembali',
    lost_key: 'Hilang',
    maintenance: 'Perawatan',
  };

  const takenClock = (() => {
    if (!takenAt) return null;
    const d = new Date(takenAt);
    if (Number.isNaN(d.getTime())) return null;
    const utcMs = d.getTime() + d.getTimezoneOffset() * 60_000;
    const wib = new Date(utcMs + 7 * 3600_000);
    return `${String(wib.getHours()).padStart(2, '0')}:${String(wib.getMinutes()).padStart(2, '0')}`;
  })();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Kunci Loker ${code} (${labelMap[status]}${holderName ? `, ${holderName}` : ''})`}
      className={`min-h-[82px] p-3 rounded-[20px] border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] flex flex-col justify-between gap-1 ${styles[status]}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono-tabular text-sm font-bold">{code}</span>
        <span className="text-[10px] font-semibold uppercase tracking-tight opacity-90 truncate">
          {labelMap[status]}
        </span>
      </div>
      <div className="min-w-0">
        <div className="text-xs font-semibold truncate">
          {holderName ? holderName.split(' ')[0] : 'Siap pakai'}
        </div>
        {takenClock && (
          <div className="text-[10px] font-mono-tabular opacity-75">
            Tap IN {takenClock}
          </div>
        )}
      </div>
    </button>
  );
}

export function PhotoUploadCropper({
  value,
  onChange,
  onError,
}: {
  value?: string;
  onChange: (dataUrl: string) => void;
  onError?: (message: string) => void;
}) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      onError?.('Format file harus JPG atau PNG.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onError?.('Ukuran foto maksimal 2 MB.');
      return;
    }
    onError?.('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawImageSrc(reader.result);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const applySquareCrop = () => {
    if (!rawImageSrc) return;
    const img = new Image();
    img.onload = () => {
      const size = 360;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onChange(rawImageSrc);
        setRawImageSrc(null);
        return;
      }
      const minSide = Math.min(img.width, img.height);
      const cropSide = minSide / zoom;
      const maxShiftX = (img.width - cropSide) / 2;
      const maxShiftY = (img.height - cropSide) / 2;
      const sx = Math.max(
        0,
        Math.min(img.width - cropSide, (img.width - cropSide) / 2 + (offsetX / 100) * maxShiftX)
      );
      const sy = Math.max(
        0,
        Math.min(img.height - cropSide, (img.height - cropSide) / 2 + (offsetY / 100) * maxShiftY)
      );
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);
      onChange(canvas.toDataURL('image/jpeg', 0.9));
      setRawImageSrc(null);
    };
    img.src = rawImageSrc;
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png"
        onChange={handleFile}
        className="hidden"
      />

      {rawImageSrc ? (
        <div className="p-4 rounded-[28px] border border-[#d2d2d7] dark:border-[#333336] bg-[#f5f5f7] dark:bg-[#000000] space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="w-36 h-36 rounded-[24px] overflow-hidden border-2 border-[#0071e3] bg-[#000000] shrink-0 relative">
              <img
                src={rawImageSrc}
                alt="Area potong foto persegi"
                style={{
                  transform: `scale(${zoom}) translate(${-offsetX * 0.25}%, ${-offsetY * 0.25}%)`,
                }}
                className="w-full h-full object-cover transition-transform duration-100"
              />
            </div>
            <div className="flex-1 w-full space-y-2.5 text-xs">
              <div className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                Sesuaikan Potongan Persegi (1:1)
              </div>
              <label className="block space-y-1">
                <span className="text-[#6e6e73] dark:text-[#86868b]">
                  Perbesaran ({zoom.toFixed(1)}x)
                </span>
                <input
                  type="range"
                  min={1}
                  max={2.4}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#0071e3]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#6e6e73] dark:text-[#86868b]">Geser Horizontal</span>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetX}
                  onChange={(e) => setOffsetX(Number(e.target.value))}
                  className="w-full accent-[#0071e3]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[#6e6e73] dark:text-[#86868b]">Geser Vertikal</span>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetY}
                  onChange={(e) => setOffsetY(Number(e.target.value))}
                  className="w-full accent-[#0071e3]"
                />
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setRawImageSrc(null)}>
              Batal
            </Button>
            <Button size="sm" variant="primary" onClick={applySquareCrop}>
              Simpan Potongan 1:1
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
            {value ? 'Ganti Foto (JPG / PNG)' : 'Unggah File (JPG / PNG)'}
          </Button>
          {value && (
            <Button size="sm" variant="ghost" onClick={() => onChange('')}>
              Hapus Foto
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
