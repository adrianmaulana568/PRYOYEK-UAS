import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  GitBranch,
  Layers,
  LayoutGrid,
  Monitor,
  Palette,
  Smartphone,
  Tablet,
  UserPlus,
  Wifi,
} from 'lucide-react';
import type { DashboardViewState, SurfaceMode } from '../../types/sportCenter';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Countdown,
  DatePicker,
  DeviceStatusChip,
  DraftIndicator,
  DurationCounter,
  EmptyState,
  Input,
  LiveIndicator,
  LockerTile,
  MaskedValueField,
  Pagination,
  PhoneInput,
  Select,
  Skeleton,
  StatCard,
  Stepper,
} from '../ui/DesignSystemPrimitives';

interface DeliverablesHubProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigateSurface: (surface: SurfaceMode) => void;
  onOpenDashboardWithState: (state: DashboardViewState, offline?: boolean) => void;
}

type DeliverableTab =
  | 'sitemap'
  | 'wireframes'
  | 'screens'
  | 'tokens'
  | 'states';

export function DeliverablesHub({
  darkMode,
  onToggleDarkMode,
  onNavigateSurface,
  onOpenDashboardWithState,
}: DeliverablesHubProps) {
  const [activeTab, setActiveTab] = useState<DeliverableTab>('sitemap');
  const [sampleInput, setSampleInput] = useState('');
  const [samplePhone, setSamplePhone] = useState('081234567890');
  const [sampleSelect, setSampleSelect] = useState('badminton');
  const [sampleDate, setSampleDate] = useState('2026-11-28');
  const [samplePage, setSamplePage] = useState(1);
  const [samplePageSize, setSamplePageSize] = useState(10);
  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#111111] text-[#1d1d1f] dark:text-[#f5f5f7] pb-24">
      {/* Header */}
      <header className="bg-[#ffffff] dark:bg-[#111111] border-b border-[#d2d2d7] dark:border-[#333336] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0066cc] dark:text-[#00d959]">
              Dokumentasi Produk &amp; Sistem Desain
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight mt-0.5">
              UB Sport Center — Deliverables (6 Permukaan &amp; State Matrix)
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onToggleDarkMode}>
              {darkMode ? 'Mode Terang' : 'Mode Gelap'}
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigateSurface('public')}>
              Buka Website Publik
            </Button>
          </div>
        </div>

        {/* Deliverable Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto pb-3">
          {(
            [
              { id: 'sitemap', label: '1. Sitemap (6 Permukaan)', icon: Layers },
              { id: 'wireframes', label: '2. Alur & Wireframe Lo-Fi', icon: LayoutGrid },
              { id: 'screens', label: '3. Layar Hi-Fi', icon: Monitor },
              { id: 'tokens', label: '4. Token & Komponen', icon: Palette },
              { id: 'states', label: '5. State Matrix', icon: Smartphone },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-10 px-4 rounded-[36px] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0071e3] text-[#ffffff]'
                    : 'bg-[#f5f5f7] dark:bg-[#333336] text-[#1d1d1f] dark:text-[#cccccc] hover:bg-[#e5e5ea] dark:hover:bg-[#424245]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* 1. SITEMAP */}
        {activeTab === 'sitemap' && (
          <section className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold">
                Arsitektur Informasi &amp; Sitemap (6 Permukaan)
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                Struktur terintegrasi UB Sport Center tanpa kiosk loker terpisah: Website Publik,
                Dashboard Admin Web (monitoring 40 kunci &amp; konfirmasi pengembalian), Registrasi
                Anggota 7-Langkah, Perangkat RFID Pintu Gym (Tap IN/OUT + alokasi kunci berurutan),
                Status Perangkat, dan Dokumentasi.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <Card className="p-5 space-y-3.5">
                <Badge tone="info">Permukaan 01</Badge>
                <h3 className="font-display text-lg font-bold">Website Publik</h3>
                <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <li>• Topbar Jadwal Bergilir 3-Detik + About Us</li>
                  <li>• Hero + Indikator Okupansi Live</li>
                  <li>• 6 Fasilitas + Jam Buka Mingguan</li>
                  <li>• 3 Paket + Modal Info Pendaftaran Publik</li>
                  <li>• Galeri Lightbox + FAQ RFID &amp; Kunci Loker + Kontak</li>
                </ul>
              </Card>

              <Card className="p-5 space-y-3.5">
                <Badge tone="active">Permukaan 02</Badge>
                <h3 className="font-display text-lg font-bold">Admin Dashboard</h3>
                <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <li>• 8 Statistik Ringkasan (Member, Kehadiran, &amp; 40 Kunci)</li>
                  <li>• Grid Monitoring Kunci #1–#40 &amp; Pemegang Kunci</li>
                  <li>• Konfirmasi Pengembalian Kunci &amp; Koreksi Status Aman</li>
                  <li>• Filter Riwayat (Member, Nomor Kunci, Tanggal, Status)</li>
                  <li>• Direktori Anggota, Kartu RFID Masked &amp; RBAC</li>
                </ul>
              </Card>

              <Card className="p-5 space-y-3.5">
                <Badge tone="info">Permukaan 03</Badge>
                <h3 className="font-display text-lg font-bold">Registrasi 7-Langkah</h3>
                <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <li>• 1. Kategori · 2. Data Diri + Cek Duplikat</li>
                  <li>• 3. Unggah &amp; Potong Foto 1:1 + Persetujuan</li>
                  <li>• 4. Paket Membership + Tanggal Selesai Otomatis</li>
                  <li>• 5. Tautkan Kartu RFID (Opsional / Lewati)</li>
                  <li>• 6. Tinjau &amp; Simpan · 7. Berhasil + Draf Auto</li>
                </ul>
              </Card>

              <Card className="p-5 space-y-3.5">
                <Badge tone="warning">Permukaan 04</Badge>
                <h3 className="font-display text-lg font-bold">RFID Pintu Masuk Gym</h3>
                <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <li>• Tap IN: Validasi &amp; Alokasi Kunci Terkecil (#1–#40)</li>
                  <li>• Tap OUT: Durasi + Pengingat Kembalikan Kunci (#N)</li>
                  <li>• Tap OUT ubah kunci ke Menunggu Pengembalian</li>
                  <li>• Auto-reset 8 detik + Debounce 4 detik</li>
                  <li>• Tolak jika 40/40 habis atau kunci belum kembali</li>
                </ul>
              </Card>

              <Card className="p-5 space-y-3.5">
                <Badge tone="danger">Permukaan 05</Badge>
                <h3 className="font-display text-lg font-bold">Status Perangkat</h3>
                <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <li>• Gym Entrance RFID &amp; Enrollment Reader USB</li>
                  <li>• Chip Status: Online, Offline, Nonaktif</li>
                  <li>• Heartbeat Terakhir &amp; Kode Error</li>
                  <li>• Admin Nonaktifkan / Aktifkan + Alasan</li>
                </ul>
              </Card>

              <Card className="p-5 space-y-3.5">
                <Badge tone="neutral">Permukaan 06</Badge>
                <h3 className="font-display text-lg font-bold">Deliverables &amp; Token</h3>
                <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  <li>• Sitemap &amp; Alur Operasional Lengkap</li>
                  <li>• Pustaka Komponen (LockerTile, DurationCounter)</li>
                  <li>• State Matrix Dashboard &amp; RFID Pintu Gym</li>
                </ul>
              </Card>
            </div>
          </section>
        )}

        {/* 2. USER FLOW DIAGRAMS & LOW-FIDELITY WIREFRAMES */}
        {activeTab === 'wireframes' && (
          <section className="space-y-8">
            <div>
              <h2 className="font-display text-2xl font-bold">
                Diagram Alur Pengguna &amp; Wireframe Low-Fidelity
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                Alur interaksi inti (Registrasi 7 Langkah, Tap IN/OUT Gym, Pinjam/Kembali Kunci
                Loker, Denda Rp 50.000, serta Penggantian Kartu RFID).
              </p>
            </div>

            {/* User Flow Diagrams */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0071e3] dark:text-blue-400">
                <GitBranch className="w-4 h-4" />
                <span>Diagram Alur Pengguna (User Flows &amp; Error Branches)</span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <Card className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display font-bold text-base">
                      Alur 1: Registrasi Anggota 7-Langkah + Simpan Draf
                    </div>
                    <Badge tone="info">Auto-save localStorage</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {[
                      '1. Kategori',
                      '2. Data Diri (Cek Duplikat onBlur)',
                      '3. Foto & Persetujuan',
                      '4. Paket Membership',
                      '5. Kartu RFID (Opsional/Lewati)',
                      '6. Tinjau & Simpan',
                      '7. Berhasil + ID Besar',
                    ].map((node, i, arr) => (
                      <React.Fragment key={node}>
                        <div className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-[#6e6e73] bg-zinc-50 dark:bg-zinc-900 font-semibold">
                          {node}
                        </div>
                        {i < arr.length - 1 && (
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                    <div className="p-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30">
                      <strong>Cabang Duplikat (Step 2):</strong> NIM/NIP/HP/Email cocok → Tampilkan
                      link ke profil lama + opsi "Saya pastikan ini orang berbeda".
                    </div>
                    <div className="p-2.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30">
                      <strong>Cabang Error Simpan (Step 6):</strong> Gagal koneksi / race UID →
                      Data tetap aman, tampilkan opsi "Coba simpan lagi" atau "Simpan tanpa kartu".
                    </div>
                    <div className="p-2.5 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30">
                      <strong>Cabang Draf:</strong> Kembali di tengah proses → Pulih otomatis
                      dengan banner "Draf tersimpan. Lanjutkan kapan saja."
                    </div>
                  </div>
                </Card>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <Card className="p-5 space-y-3">
                    <div className="font-display font-bold text-base">
                      Alur 2: Enrollment &amp; Penggantian Kartu RFID
                    </div>
                    <div className="text-xs space-y-1.5 text-zinc-600 dark:text-zinc-400">
                      <div>
                        1. Buka Modal → Cek status Desktop Reader USB (jika Offline →{' '}
                        <em>"Reader tidak terdeteksi"</em> + Input Manual).
                      </div>
                      <div>
                        2. Countdown 30 detik (kuning saat &le;10 detik) → Input fokus menerima UID.
                      </div>
                      <div>
                        3. Validasi: Format tidak valid → <em>Invalid</em>; Dipakai anggota lain →{' '}
                        <em>Conflict</em> + tautan profil.
                      </div>
                      <div>
                        4. Jika anggota punya kartu aktif → Wajib centang konfirmasi + pilih alasan
                        (Hilang / Rusak / Lainnya) sebelum menyimpan.
                      </div>
                    </div>
                  </Card>

                  <Card className="p-5 space-y-3">
                    <div className="font-display font-bold text-base">
                      Alur 3: Edit Profil, Nonaktifkan &amp; Hapus Permanen
                    </div>
                    <div className="text-xs space-y-1.5 text-zinc-600 dark:text-zinc-400">
                      <div>
                        1. Edit Drawer → Tombol Simpan nonaktif hingga ada perubahan; tutup saat
                        kotor memicu dialog konfirmasi keluar.
                      </div>
                      <div>
                        2. Konflik konkurensi → Peringatan{' '}
                        <em>"Data ini telah diubah oleh Dewi Anggraini. Muat ulang?"</em>
                      </div>
                      <div>
                        3. Nonaktifkan (Soft-delete) vs Admin Hapus Permanen (wajib ketik nama
                        lengkap, hanya jika tanpa riwayat kunjungan &amp; membership).
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* WF-01: Public Wireframe */}
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-500">
                  <span>WF-01 · PUBLIC HOME (DESKTOP &amp; MOBILE)</span>
                  <span>12-KOLOM</span>
                </div>
                <div className="border border-dashed border-zinc-400 dark:border-zinc-600 rounded-lg p-3 space-y-2.5 text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400">
                  <div className="h-6 border border-zinc-300 dark:border-[#6e6e73] rounded px-2 flex items-center justify-between">
                    <span>[UB LOGO]</span>
                    <span>[Home · Fasilitas · Jadwal · Membership · Galeri · FAQ · Kontak]</span>
                    <span>[Login Staff]</span>
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-7 h-24 border border-zinc-300 dark:border-[#6e6e73] rounded p-2 flex flex-col justify-between">
                      <span>[Gym Traffic] + Headline Hero + [Daftar] [Fasilitas]</span>
                      <span className="font-bold">SPORT CENTER UB</span>
                    </div>
                    <div className="col-span-5 h-24 border border-zinc-300 dark:border-[#6e6e73] rounded flex items-center justify-center">
                      [HERO IMAGE 4:3]
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {['6 Fasilitas', 'Tabel Jadwal (Hari Ini)', '3 Paket + Info Publik'].map((f) => (
                      <div key={f} className="h-12 border border-zinc-300 dark:border-[#6e6e73] rounded flex items-center justify-center text-center px-1">
                        {f}
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              {/* WF-02: Admin + Drawer Wireframe */}
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-500">
                  <span>WF-02 · ADMIN DASHBOARD &amp; SESSION DRAWER</span>
                  <span>SIDEBAR + MAIN</span>
                </div>
                <div className="border border-dashed border-zinc-400 dark:border-zinc-600 rounded-lg p-3 grid grid-cols-12 gap-2 text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400">
                  <div className="col-span-3 h-44 border border-zinc-300 dark:border-[#6e6e73] rounded p-2 space-y-1">
                    <div className="font-bold">[SIDEBAR]</div>
                    <div>• Dashboard</div>
                    <div>• Anggota</div>
                    <div>• Membership</div>
                    <div>• Kartu RFID</div>
                    <div>• Perangkat</div>
                    <div>• Pengguna* / Audit*</div>
                  </div>
                  <div className="col-span-9 space-y-2">
                    <div className="h-7 border border-zinc-300 dark:border-[#6e6e73] rounded px-2 flex items-center justify-between">
                      <span>[Search Name/ID/UID]</span>
                      <span>[+ Registrasi] [Live]</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['Inside', 'Today', 'Reject', '3/4 Dev'].map((c) => (
                        <div key={c} className="h-9 border border-zinc-300 dark:border-[#6e6e73] rounded flex items-center justify-center">
                          {c}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-8 h-24 border border-zinc-300 dark:border-[#6e6e73] rounded p-2">
                        [Live Sessions Table + Drawer Foto/Alasan]
                      </div>
                      <div className="col-span-4 h-24 border border-zinc-300 dark:border-[#6e6e73] rounded p-2">
                        [Feed: Semua | Perhatian]
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              {/* WF-03: 5-Tab Member Profile */}
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-500">
                  <span>WF-03 · PROFIL ANGGOTA (5 TAB) &amp; EDIT DRAWER</span>
                  <span>PART 3 CRUD</span>
                </div>
                <div className="border border-dashed border-zinc-400 dark:border-zinc-600 rounded-lg p-3 space-y-2 text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400">
                  <div className="flex justify-between items-center border-b border-zinc-300 dark:border-[#6e6e73] pb-2">
                    <span>[Avatar + Nama + UB-ID + Status]</span>
                    <span>[Edit] [Nonaktifkan / Hapus*]</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-center">
                    {['Profil', 'Membership', 'Kartu RFID', 'Kunjungan', 'Aktivitas'].map((t) => (
                      <div key={t} className="p-1 border border-zinc-300 dark:border-[#6e6e73] rounded">
                        {t}
                      </div>
                    ))}
                  </div>
                  <div className="h-16 border border-zinc-300 dark:border-[#6e6e73] rounded p-2">
                    [Konten Tab: ••••7890 Masked UID / Perpanjang Paket / Riwayat Log]
                  </div>
                </div>
              </Card>

              {/* WF-04: 7-Step Wizard */}
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-500">
                  <span>WF-04 · WIZARD REGISTRASI 7 LANGKAH (SURFACE 3)</span>
                  <span>FULL-PAGE FLOW</span>
                </div>
                <div className="border border-dashed border-zinc-400 dark:border-zinc-600 rounded-lg p-3 space-y-2 text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400">
                  <div className="flex justify-between items-center">
                    <span>[Stepper: 1 → 2 → 3 → 4 → 5 → 6 → 7]</span>
                    <span>[Draf Tersimpan]</span>
                  </div>
                  <div className="h-14 border border-zinc-300 dark:border-[#6e6e73] rounded p-2">
                    [Step Form: Kategori / Cek Duplikat / Unggah &amp; Potong Foto 1:1 / Paket / Tap RFID]
                  </div>
                  <div className="flex justify-between">
                    <span>[← Kembali]</span>
                    <span>[ID Besar UB-2026-xxxxx + Salin ID]</span>
                  </div>
                </div>
              </Card>
            </div>

            {/* All Integrated RFID Entrance States */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { name: '1. Idle Pintu Gym', body: 'Logo + Jam + "Tempelkan kartu RFID Anda"' },
                { name: '2. Tap IN + Kunci Berurutan', body: 'Foto Besar + Nomor Kunci Terkecil (#1–#40) + Instruksi Ambil Fisik (8d)' },
                { name: '3. Tap OUT + Pengingat Kunci', body: '"Sampai jumpa" + Durasi HH:MM:SS + Pengingat Kembalikan Kunci #N (8d)' },
                { name: '4. Konfirmasi Admin', body: 'Admin verifikasi fisik di dashboard -> Kunci #N kembali Tersedia' },
                { name: '5. Penolakan & Debounce', body: 'Kunci habis 40/40 / Kunci belum kembali / Denda / 4d "Sudah diproses"' },
                { name: '6. Reader Offline', body: 'Perangkat RFID offline / dinonaktifkan admin (8d)' },
              ].map((wf) => (
                <Card key={wf.name} className="p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#0071e3] dark:text-blue-400">
                    {wf.name}
                  </div>
                  <div className="h-24 border border-dashed border-zinc-300 dark:border-[#6e6e73] rounded p-2 text-[11px] font-mono-tabular text-zinc-600 dark:text-zinc-400 flex items-center justify-center text-center">
                    {wf.body}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* 3. HIGH-FIDELITY SCREEN LAUNCHER */}
        {activeTab === 'screens' && (
          <section className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold">Layar High-Fidelity Interaktif</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                Seluruh permukaan aplikasi telah diimplementasikan secara nyata dan responsif
                (Desktop 1440px, Tablet 768px, Mobile 390px).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <Monitor className="w-4 h-4" />
                    <span>Permukaan 01 · Publik</span>
                  </div>
                  <h3 className="font-display text-xl font-bold">Website Publik UB Sport Center</h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Hero crimson bergaris arsitektural, 6 fasilitas, jadwal buka mingguan (hari ini
                    disorot), 3 paket + info pendaftaran meja front-desk, galeri lightbox, dan FAQ.
                  </p>
                </div>
                <Button variant="primary" onClick={() => onNavigateSurface('public')}>
                  <span>Buka Website Publik</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Card>

              <Card className="p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <Tablet className="w-4 h-4" />
                    <span>Permukaan 02 · Operasional Staff &amp; Admin</span>
                  </div>
                  <h3 className="font-display text-xl font-bold">
                    Dashboard Admin, Anggota &amp; RFID
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Pemantauan real-time, direktori CRUD anggota 5-tab, manajemen paket membership
                    (&le;14 hari), enrollment kartu RFID, dan kontrol akses Admin vs Staf.
                  </p>
                </div>
                <Button variant="primary" onClick={() => onNavigateSurface('admin')}>
                  <span>Buka Admin Dashboard</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Card>

              <Card className="p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <UserPlus className="w-4 h-4" />
                    <span>Permukaan 03 · Alur Terpandu 7 Langkah</span>
                  </div>
                  <h3 className="font-display text-xl font-bold">
                    Registrasi Anggota Baru (Wizard)
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Formulir terpandu 7 langkah: kategori, cek duplikat, foto &amp; persetujuan,
                    paket membership, penautan kartu RFID, tinjauan, dan simpan draf otomatis.
                  </p>
                </div>
                <Button variant="primary" onClick={() => onNavigateSurface('wizard')}>
                  <span>Buka Wizard Registrasi</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Card>

              <Card className="p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <Monitor className="w-4 h-4" />
                    <span>Permukaan 04 · Fullscreen Dark Mode</span>
                  </div>
                  <h3 className="font-display text-xl font-bold">RFID Pintu Gym (Tap IN / OUT)</h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Layar pintu masuk dengan Tap IN (alokasi kunci berurutan #1–#40), Tap OUT
                    (durasi HH:MM:SS + pengingat kunci loker), auto-reset 8 detik, dan debounce 4 detik.
                  </p>
                </div>
                <Button variant="primary" onClick={() => onNavigateSurface('kiosk')}>
                  <span>Buka Layar RFID Pintu Gym</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Card>

              <Card className="p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <Wifi className="w-4 h-4" />
                    <span>Permukaan 05 · Kesehatan Perangkat</span>
                  </div>
                  <h3 className="font-display text-xl font-bold">Status Perangkat RFID &amp; Reader</h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Pemantauan status Online, Offline, dan Nonaktif untuk RFID Pintu Masuk Gym
                    dan Enrollment Reader oleh Admin/Front-Desk.
                  </p>
                </div>
                <Button variant="primary" onClick={() => onNavigateSurface('devices')}>
                  <span>Buka Status Perangkat</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </Card>
            </div>
          </section>
        )}

        {/* 4. COMPONENT LIBRARY & DESIGN TOKENS */}
        {activeTab === 'tokens' && (
          <section className="space-y-8">
            <div>
              <h2 className="font-display text-2xl font-semibold">
                Sistem Desain: Token &amp; Pustaka Komponen (DESAIN.md)
              </h2>
              <p className="text-sm text-[#6e6e73] dark:text-[#86868b] mt-1">
                Palet Midnight Endurance Instrument (#000000 Absolute Black, #111111 Carbon, #f5f5f7
                Polar White, #0071e3 Purchase Blue, #00d959 Battery Green), tipografi SF Pro / Inter,
                dan sudut 28px / 36px / 980px tanpa drop-shadow.
              </p>
            </div>

            {/* Color Tokens */}
            <Card className="p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold">Token Warna</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
                {[
                  { name: 'Absolute Black', hex: '#000000', cls: 'bg-[#000000] text-[#f5f5f7] border border-[#333336]' },
                  { name: 'Carbon Canvas', hex: '#111111', cls: 'bg-[#111111] text-[#f5f5f7] border border-[#333336]' },
                  { name: 'Purchase Blue', hex: '#0071e3', cls: 'bg-[#0071e3] text-[#ffffff]' },
                  { name: 'Battery Green', hex: '#00d959', cls: 'bg-[#00d959] text-[#000000]' },
                  { name: 'Launch Orange', hex: '#ff791b', cls: 'bg-[#311400] text-[#ff791b] border border-[#ff791b]/40' },
                  { name: 'Polar White', hex: '#f5f5f7', cls: 'bg-[#f5f5f7] text-[#1d1d1f] border border-[#d2d2d7]' },
                ].map((c) => (
                  <div key={c.name} className="space-y-1.5">
                    <div className={`h-14 rounded-[16px] p-2.5 flex items-end font-mono-tabular ${c.cls}`}>
                      {c.hex}
                    </div>
                    <div className="font-semibold">{c.name}</div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Interactive Component Library */}
            <Card className="p-6 space-y-6">
              <h3 className="font-display text-lg font-bold">Pustaka Komponen Lengkap</h3>

              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
                <Button variant="secondary" onClick={() => setConfirmDemoOpen(true)}>
                  Uji ConfirmDialog
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="active">Aktif</Badge>
                <Badge tone="overtime">Melebihi batas</Badge>
                <Badge tone="completed">Selesai</Badge>
                <Badge tone="warning">Auto-selesai</Badge>
                <Badge tone="danger">Ditolak</Badge>
                <Badge tone="info">Informasi</Badge>
              </div>

              {/* Primitives: Stepper, MaskedValueField, DraftIndicator, LockerTile, DurationCounter */}
              <div className="space-y-4 pt-2 border-t border-zinc-200 dark:border-[#333336]">
                <div className="text-xs font-semibold text-zinc-500">
                  Komponen Operasional &amp; Loker: Stepper, MaskedValueField, LockerTile,
                  DurationCounter
                </div>
                <Stepper
                  currentStep={3}
                  completedSteps={[1, 2]}
                  steps={[
                    { number: 1, label: 'Kategori' },
                    { number: 2, label: 'Data Diri' },
                    { number: 3, label: 'Foto' },
                    { number: 4, label: 'Membership' },
                    { number: 5, label: 'Kartu RFID' },
                  ]}
                />
                <div className="flex flex-wrap items-center gap-4">
                  <DeviceStatusChip status="online" />
                  <DeviceStatusChip status="offline" />
                  <DeviceStatusChip status="disabled" />
                  <Countdown seconds={9} urgentThreshold={10} label="dtk" size="sm" />
                  <DraftIndicator savedAt="08:12 WIB" />
                  <MaskedValueField value="04A1B2C37890" canReveal label="UID Contoh" />
                  <DurationCounter
                    checkedInAt={new Date(Date.now() - 3725_000).toISOString()}
                    nowMs={Date.now()}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-w-2xl">
                  <LockerTile code="#7" status="available" />
                  <LockerTile code="#1" status="in_use" holderName="Nadia Kusuma" />
                  <LockerTile code="#4" status="return_pending" holderName="Fajar Ramadhan" />
                  <LockerTile code="#6" status="lost_key" holderName="Bima Sakti" />
                  <LockerTile code="#5" status="maintenance" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Input
                  label="Input Pencarian"
                  placeholder="Cari nama, ID, atau UID..."
                  value={sampleInput}
                  onChange={(e) => setSampleInput(e.target.value)}
                />
                <PhoneInput
                  label="Nomor HP (+62 / 08)"
                  value={samplePhone}
                  onChange={(e) => setSamplePhone(e.target.value)}
                />
                <Select
                  label="Pilih Fasilitas"
                  value={sampleSelect}
                  onChange={(e) => setSampleSelect(e.target.value)}
                  options={[
                    { value: 'badminton', label: 'Lapangan Badminton' },
                    { value: 'gym', label: 'Gym & Fitness Center' },
                    { value: 'pool', label: 'Kolam Renang Tirta UB' },
                  ]}
                />
                <DatePicker
                  label="Tanggal Kunjungan"
                  value={sampleDate}
                  onChange={setSampleDate}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="flex items-center gap-4">
                  <Avatar name="Nadia Kusuma Putri" showPhoto={false} size="md" />
                  <Avatar name="Raka Pratama" showPhoto={false} size="lg" />
                  <LiveIndicator state="live" lastUpdatedLabel="08:15 WIB" />
                </div>
                <StatCard
                  label="Contoh Stat Card"
                  value="184"
                  subtext="Check-in tercatat hari ini"
                  tone="info"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-4 space-y-2">
                  <div className="text-xs font-semibold text-zinc-500">Skeleton Placeholder</div>
                  <Skeleton className="h-5 w-44" />
                  <Skeleton className="h-4 w-full" />
                </Card>
                <Card className="p-4">
                  <EmptyState
                    title="Belum ada anggota. Mulai dengan registrasi anggota baru."
                    description="Contoh tampilan status kosong pada daftar anggota atau sesi."
                  />
                </Card>
              </div>

              <Pagination
                page={samplePage}
                totalPages={4}
                onPageChange={setSamplePage}
                pageSize={samplePageSize}
                onPageSizeChange={(n) => {
                  setSamplePageSize(n);
                  setSamplePage(1);
                }}
              />
            </Card>
          </section>
        )}

        {/* 5. STATE MATRIX */}
        {activeTab === 'states' && (
          <section className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold">
                State Matrix Dashboard &amp; Registrasi (7 State)
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                Klik tombol di setiap baris untuk langsung menguji state terkait pada Dashboard
                Admin maupun Alur Registrasi (Loading, Empty, Partial, Error, Offline/Stale, Draft,
                dan Normal).
              </p>
            </div>

            <Card className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-[#333336] text-xs font-semibold text-zinc-500 uppercase">
                    <th className="py-3.5 px-5">State</th>
                    <th className="py-3.5 px-5">Kondisi Pemicu</th>
                    <th className="py-3.5 px-5">Perilaku UI Wajib</th>
                    <th className="py-3.5 px-5 text-right">Uji Langsung</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  <tr>
                    <td className="py-4 px-5 font-semibold">Normal / Populated</td>
                    <td className="py-4 px-5 text-zinc-600 dark:text-zinc-400">
                      Koneksi WebSocket aktif &amp; seluruh layanan sehat
                    </td>
                    <td className="py-4 px-5">
                      Menampilkan metrik real-time, timer detik aktif, dan arus aktivitas lengkap.
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenDashboardWithState('populated')}
                      >
                        Lihat Normal
                      </Button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-semibold">Loading</td>
                    <td className="py-4 px-5 text-zinc-600 dark:text-zinc-400">
                      Pengambilan awal data sesi &amp; metrik
                    </td>
                    <td className="py-4 px-5">
                      Menampilkan placeholder skeleton pada kartu KPI, tabel, dan arus aktivitas.
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenDashboardWithState('loading')}
                      >
                        Lihat Loading
                      </Button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-semibold">Empty</td>
                    <td className="py-4 px-5 text-zinc-600 dark:text-zinc-400">
                      Tidak ada sesi aktif atau direktori anggota kosong
                    </td>
                    <td className="py-4 px-5">
                      Pesan kosong yang jelas + tombol reset filter atau CTA "+ Registrasi Anggota".
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenDashboardWithState('empty')}
                      >
                        Lihat Empty
                      </Button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-semibold">Partial</td>
                    <td className="py-4 px-5 text-zinc-600 dark:text-zinc-400">
                      Salah satu sub-layanan gagal sementara layanan sesi tetap berjalan
                    </td>
                    <td className="py-4 px-5">
                      Menampilkan banner peringatan sebagian tertunda + tombol muat ulang sambil
                      mempertahankan data sesi yang tersedia.
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenDashboardWithState('partial')}
                      >
                        Lihat Partial
                      </Button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-semibold">Error</td>
                    <td className="py-4 px-5 text-zinc-600 dark:text-zinc-400">
                      Server absensi atau simpan pendaftaran gagal merespons
                    </td>
                    <td className="py-4 px-5">
                      Pesan error jelas dengan tombol aksi "Coba Lagi" tanpa menghapus data form.
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenDashboardWithState('error')}
                      >
                        Lihat Error
                      </Button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-semibold">Offline &amp; Stale</td>
                    <td className="py-4 px-5 text-zinc-600 dark:text-zinc-400">
                      Koneksi WebSocket / jaringan terputus
                    </td>
                    <td className="py-4 px-5">
                      Status berubah ke "Offline", data terakhir tetap tampil dengan banner
                      penanda tertunda sejak waktu pembaruan terakhir.
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenDashboardWithState('populated', true)}
                      >
                        Lihat Offline / Stale
                      </Button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-semibold">Draft (Registrasi)</td>
                    <td className="py-4 px-5 text-zinc-600 dark:text-zinc-400">
                      Petugas meninggalkan alur registrasi 7-langkah sebelum selesai
                    </td>
                    <td className="py-4 px-5">
                      Data tersimpan di localStorage dengan banner "Draf tersimpan. Lanjutkan
                      kapan saja." dan opsi buang draf.
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onNavigateSurface('wizard')}
                      >
                        Buka Wizard
                      </Button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </Card>
          </section>
        )}
      </main>

      <ConfirmDialog
        open={confirmDemoOpen}
        onClose={() => setConfirmDemoOpen(false)}
        onConfirm={() => setConfirmDemoOpen(false)}
        title="Contoh Konfirmasi Ketik Nama (Admin)"
        description="Contoh ConfirmDialog dengan verifikasi ketik teks konfirmasi sebelum tindakan permanen dijalankan."
        confirmLabel="Konfirmasi Permanen"
        tone="danger"
        expectedConfirmText="NADIA KUSUMA PUTRI"
      />
    </div>
  );
}
