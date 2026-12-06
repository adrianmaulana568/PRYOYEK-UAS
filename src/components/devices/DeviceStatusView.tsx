import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Cpu,
  Monitor,
  Power,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import type { RfidDevice, UserRole } from '../../types/sportCenter';
import { formatWibTime } from '../../utils/operations';
import {
  Button,
  Card,
  ConfirmDialog,
  DeviceStatusChip,
  StatCard,
} from '../ui/DesignSystemPrimitives';

interface DeviceStatusViewProps {
  devices: RfidDevice[];
  role: UserRole;
  lastUpdatedMs: number;
  standalone?: boolean;
  onToggleDeviceDisabled: (deviceId: string, reason?: string) => void;
  onBackToAdmin?: () => void;
  onBackToPublic?: () => void;
}

export function DeviceStatusView({
  devices,
  role,
  lastUpdatedMs,
  standalone = false,
  onToggleDeviceDisabled,
  onBackToAdmin,
  onBackToPublic,
}: DeviceStatusViewProps) {
  const [confirmDevice, setConfirmDevice] = useState<RfidDevice | null>(null);

  const onlineCount = devices.filter((d) => d.status === 'online').length;
  const offlineDevices = devices.filter((d) => d.status === 'offline');
  const disabledCount = devices.filter((d) => d.status === 'disabled').length;

  const content = (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Status Perangkat Kiosk &amp; Reader RFID
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Pemantauan kesehatan perangkat keras di pintu masuk dan meja registrasi ·{' '}
            <span className="font-mono-tabular">
              Terakhir diperbarui: {formatWibTime(lastUpdatedMs)}
            </span>
          </p>
        </div>

        {standalone && onBackToAdmin && (
          <Button variant="primary" size="sm" onClick={onBackToAdmin}>
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard</span>
          </Button>
        )}
      </div>

      {/* Prominent Offline Alert */}
      {offlineDevices.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <div className="font-bold text-sm text-red-900 dark:text-red-200">
                Perhatian: {offlineDevices.length} perangkat sedang Offline
              </div>
              <p className="text-xs text-red-800 dark:text-red-300 mt-0.5">
                {offlineDevices
                  .map(
                    (d) =>
                      `${d.name} (${d.location}${
                        d.lastErrorCode ? ` · Kode: ${d.lastErrorCode}` : ''
                      })`
                  )
                  .join('; ')}
              </p>
            </div>
          </div>
          {role === 'admin' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onToggleDeviceDisabled(offlineDevices[0].id)}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Pulihkan {offlineDevices[0].name}</span>
            </Button>
          )}
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Perangkat Online"
          value={`${onlineCount}/${devices.length}`}
          subtext="Terhubung dan siap membaca tap RFID"
          tone={onlineCount === devices.length ? 'success' : 'info'}
        />
        <StatCard
          label="Perangkat Offline"
          value={offlineDevices.length}
          subtext="Tidak mengirim heartbeat > 2 menit"
          tone={offlineDevices.length > 0 ? 'danger' : 'neutral'}
        />
        <StatCard
          label="Dinonaktifkan Admin"
          value={disabledCount}
          subtext="Dihentikan sementara untuk pemeliharaan"
          tone="neutral"
        />
      </div>

      {/* Role Permissions Notice */}
      {role !== 'admin' && (
        <div className="rounded-xl border border-zinc-200 dark:border-[#333336] bg-zinc-50 dark:bg-zinc-900 px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">
          Mode Baca Saja (Staf Front-Desk): Anda dapat memantau status perangkat RFID pintu masuk gym dan desktop reader.
          Hanya Admin yang dapat menonaktifkan atau mengaktifkan kembali perangkat.
        </div>
      )}

      {/* Desktop Device Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-[#333336] flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Daftar Perangkat Terdaftar</h2>
          <span className="text-xs font-mono-tabular text-zinc-500">
            Terakhir diperbarui: {formatWibTime(lastUpdatedMs)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-[#333336] bg-zinc-50/70 dark:bg-zinc-900/60 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                <th className="py-3 px-5">Perangkat</th>
                <th className="py-3 px-3">Lokasi</th>
                <th className="py-3 px-3">Tipe</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Heartbeat Terakhir</th>
                <th className="py-3 px-3">Kode Error</th>
                {role === 'admin' && <th className="py-3 px-5 text-right">Kontrol Admin</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {devices.map((dev) => {
                const isOffline = dev.status === 'offline';
                const isDisabled = dev.status === 'disabled';
                return (
                  <tr
                    key={dev.id}
                    className={
                      isOffline
                        ? 'bg-red-50/60 dark:bg-red-950/20'
                        : isDisabled
                        ? 'opacity-65 bg-zinc-50/60 dark:bg-zinc-900/30'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
                    }
                  >
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isOffline
                              ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                              : isDisabled
                              ? 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                              : 'bg-[#0071e3]/10 text-[#0071e3] dark:bg-blue-950 dark:text-blue-300'
                          }`}
                        >
                          {dev.type === 'Gym Entrance' ? (
                            <Monitor className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Cpu className="w-4 h-4" aria-hidden="true" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-zinc-950 dark:text-white">
                            {dev.name}
                          </div>
                          <div className="text-xs font-mono-tabular text-zinc-500">
                            {dev.scansToday} scan hari ini
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-zinc-700 dark:text-zinc-300">{dev.location}</td>
                    <td className="py-3 px-3 font-medium whitespace-nowrap">{dev.type}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <DeviceStatusChip status={dev.status} />
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      {dev.lastHeartbeat}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-xs whitespace-nowrap">
                      {dev.lastErrorCode ? (
                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 font-semibold">
                          {dev.lastErrorCode}
                        </span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                    {role === 'admin' && (
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {dev.status === 'disabled' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => onToggleDeviceDisabled(dev.id)}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>Aktifkan</span>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant={isOffline ? 'primary' : 'secondary'}
                            onClick={() =>
                              isOffline
                                ? onToggleDeviceDisabled(dev.id)
                                : setConfirmDevice(dev)
                            }
                          >
                            {isOffline ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Tandai Online</span>
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5" />
                                <span>Nonaktifkan</span>
                              </>
                            )}
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Confirm Disable Device */}
      <ConfirmDialog
        open={Boolean(confirmDevice)}
        onClose={() => setConfirmDevice(null)}
        onConfirm={(reason) => {
          if (confirmDevice) {
            onToggleDeviceDisabled(confirmDevice.id, reason);
          }
          setConfirmDevice(null);
        }}
        title="Nonaktifkan Perangkat"
        description={`Apakah Anda yakin ingin menonaktifkan ${confirmDevice?.name ?? 'perangkat ini'}? Perangkat tidak akan menerima tap kartu sampai diaktifkan kembali oleh Admin.`}
        confirmLabel="Ya, Nonaktifkan"
        tone="danger"
        requireReason
        reasonLabel="Alasan penonaktifan"
        reasonPlaceholder="Contoh: Pemeliharaan layar kiosk atau penggantian reader USB"
      />
    </div>
  );

  if (!standalone) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#111111] text-[#1d1d1f] dark:text-[#f5f5f7]">
      <header className="sticky top-0 z-30 bg-[#ffffff]/95 dark:bg-[#111111]/95 backdrop-blur-md border-b border-[#d2d2d7] dark:border-[#333336] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/ubsc.svg"
            alt="UB Sport Center"
            className="h-12 w-12 shrink-0 object-contain dark:invert"
          />
          <span className="text-xs text-[#86868b] hidden sm:inline">·</span>
          <span className="text-sm font-semibold text-[#6e6e73] dark:text-[#cccccc] hidden sm:inline">
            Pemantauan Kesehatan Perangkat
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onBackToPublic && (
            <Button variant="ghost" size="sm" onClick={onBackToPublic}>
              Website Publik
            </Button>
          )}
          {onBackToAdmin && (
            <Button variant="secondary" size="sm" onClick={onBackToAdmin}>
              Dashboard Admin
            </Button>
          )}
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-6 pb-24">{content}</main>
    </div>
  );
}
