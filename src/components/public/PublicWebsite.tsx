import React, { useEffect, useRef, useState } from 'react';
import './PublicWebsite.css';
import heroImage from '../../assets/images/hero_ub_sports_1795877278497.jpg';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Instagram,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Plus,
  ShieldCheck,
  X,
  Youtube,
} from 'lucide-react';
import {
  FACILITIES,
  FAQ_ITEMS,
  GALLERY_ITEMS,
  MEMBERSHIP_PACKAGES,
  OPERATING_HOURS,
} from '../../data/mockData';
import type { FacilityInfo, GalleryItem, MembershipPackage } from '../../types/sportCenter';
import { formatIndoDate, getOccupancyLevel, validateRegistrationForm } from '../../utils/operations';
import {
  Badge,
  Button,
  Input,
  Modal,
  Select,
  UbLogoMark,
} from '../ui/DesignSystemPrimitives';

interface PublicWebsiteProps {
  totalOccupied: number;
  totalCapacity: number;
  facilityCounts: Record<string, number>;
  packages?: MembershipPackage[];
  registerTrigger?: number;
  onOpenAdmin: () => void;
  onNotify: (message: string, tone?: 'success' | 'danger' | 'info') => void;
}

const NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#about', label: 'About' },
  { href: '#fasilitas', label: 'Fasilitas' },
  { href: '#membership', label: 'Membership' },
  { href: '#galeri', label: 'Galeri' },
  { href: '#faq', label: 'FAQ' },
  { href: '#kontak', label: 'Kontak' },
];

const ABOUT_PILLARS = [
  {
    number: '01',
    title: 'Standar Arena Kompetisi',
    desc: 'Lapangan badminton karpet BWF, basket maple bersertifikat FIBA, dan kolam semi-Olimpiade 8 lintasan dengan filtrasi ozon.',
  },
  {
    number: '02',
    title: 'Akses Kartu RFID Terintegrasi',
    desc: 'Check-in cepat di kiosk gerbang utama menggunakan KTM chip mahasiswa atau kartu anggota tanpa antre di meja resepsionis.',
  },
  {
    number: '03',
    title: 'Inklusif bagi Sivitas & Publik',
    desc: 'Melayani mahasiswa, dosen, tenaga kependidikan Universitas Brawijaya, serta alumni dan masyarakat umum Kota Malang.',
  },
];

export function PublicWebsite({
  totalOccupied,
  totalCapacity,
  facilityCounts,
  packages = MEMBERSHIP_PACKAGES,
  registerTrigger = 0,
  onOpenAdmin,
  onNotify,
}: PublicWebsiteProps) {
  const publicSiteRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedFacility, setSelectedFacility] = useState<FacilityInfo | null>(null);
  const [closeLookId, setCloseLookId] = useState<string>(FACILITIES[0].id);
  const [galleryFilter, setGalleryFilter] = useState<'Semua' | 'Fasilitas' | 'Event' | 'Komunitas'>('Semua');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id);

  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    category: 'Mahasiswa UB',
    nimOrId: '',
  });
  const [regErrors, setRegErrors] = useState<Record<string, string>>({});
  const [regSubmitted, setRegSubmitted] = useState(false);

  useEffect(() => {
    if (registerTrigger > 0) {
      setRegSubmitted(false);
      setRegErrors({});
      setRegisterModalOpen(true);
    }
  }, [registerTrigger]);

  useEffect(() => {
    const publicSite = publicSiteRef.current;
    if (!publicSite || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let currentPosition = 0;
    let targetPosition = 0;
    let animationFrame: number | undefined;

    const animateGradient = () => {
      animationFrame = undefined;
      currentPosition += (targetPosition - currentPosition) * 0.12;
      publicSite.style.setProperty('--public-gradient-position', `${currentPosition * 100}%`);

      if (Math.abs(targetPosition - currentPosition) > 0.001) {
        animationFrame = window.requestAnimationFrame(animateGradient);
      } else {
        currentPosition = targetPosition;
        publicSite.style.setProperty('--public-gradient-position', `${currentPosition * 100}%`);
      }
    };

    const updateGradientTarget = () => {
      const scrollableHeight = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      targetPosition = Math.min(window.scrollY / scrollableHeight, 1);
      if (animationFrame === undefined) {
        animationFrame = window.requestAnimationFrame(animateGradient);
      }
    };

    window.addEventListener('scroll', updateGradientTarget, { passive: true });
    window.addEventListener('resize', updateGradientTarget);
    updateGradientTarget();

    return () => {
      window.removeEventListener('scroll', updateGradientTarget);
      window.removeEventListener('resize', updateGradientTarget);
      if (animationFrame !== undefined) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  const occupancyLevel = getOccupancyLevel(totalOccupied, totalCapacity);
  const occupancyLabel =
    occupancyLevel === 'full'
      ? 'Padat'
      : occupancyLevel === 'medium'
      ? 'Sedang'
      : 'Lancar';

  const closeLookFacility = FACILITIES.find((f) => f.id === closeLookId) ?? FACILITIES[0];
  const closeLookOccupied = facilityCounts[closeLookFacility.id] ?? 0;

  const filteredGallery =
    galleryFilter === 'Semua'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === galleryFilter);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      } else if (e.key === 'ArrowRight') {
        const idx = filteredGallery.findIndex((g) => g.id === lightboxItem.id);
        if (idx >= 0) {
          setLightboxItem(filteredGallery[(idx + 1) % filteredGallery.length]);
        }
      } else if (e.key === 'ArrowLeft') {
        const idx = filteredGallery.findIndex((g) => g.id === lightboxItem.id);
        if (idx >= 0) {
          setLightboxItem(
            filteredGallery[(idx - 1 + filteredGallery.length) % filteredGallery.length]
          );
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxItem, filteredGallery]);

  const activePublicPackages = packages.filter((p) => p.active);

  const openRegistration = (pkg?: MembershipPackage) => {
    setRegSubmitted(false);
    setRegErrors({});
    if (pkg) {
      setRegForm((prev) => ({ ...prev, category: pkg.name }));
    } else if (activePublicPackages[0]) {
      setRegForm((prev) => ({ ...prev, category: activePublicPackages[0].name }));
    }
    setRegisterModalOpen(true);
  };

  const handleRegistrationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateRegistrationForm({
      fullName: regForm.fullName,
      email: regForm.email,
      phone: regForm.phone,
      category: regForm.category,
    });
    setRegErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setRegSubmitted(true);
    onNotify(
      `Permohonan informasi pra-pendaftaran ${regForm.category} atas nama ${regForm.fullName} tercatat.`,
      'success'
    );
  };

  return (
    <div ref={publicSiteRef} className="public-site min-h-screen bg-[#111111] text-[#f5f5f7]">
      <header className="public-nav absolute inset-x-0 top-0 z-40 px-[5%] pt-5">
        <div className="public-nav-inner max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#home"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] shrink-0"
            aria-label="UB Sport Center Beranda"
          >
            <img
              src="/ubsc.svg"
              alt="UB Sport Center"
              className="public-logo h-14 w-14 object-contain brightness-0 invert"
            />
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-5 xl:gap-8 text-base font-normal text-white/80"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="hover:text-[#f5f5f7] transition-colors whitespace-nowrap py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-[#cccccc] hover:text-[#f5f5f7] transition-colors cursor-pointer whitespace-nowrap px-4 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Portal Staff</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-11 h-11 inline-flex items-center justify-center text-[#cccccc] hover:text-[#f5f5f7] hover:bg-[#333336] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="public-mobile-menu lg:hidden border-t border-white/10 bg-[#111111] px-4 py-4 space-y-3">
            <nav aria-label="Navigasi mobile" className="grid grid-cols-2 gap-1.5">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="h-11 px-4 flex items-center text-sm font-medium text-white/85 hover:text-[#f5f5f7] hover:bg-[#333336]"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAdmin();
                }}
                className="w-full h-11 px-4 bg-[#0071e3] text-[#ffffff] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Login Staff</span>
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        <section id="home" className="public-hero relative isolate flex min-h-screen items-stretch overflow-hidden text-white">
          <img
            src={heroImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="public-hero-image absolute inset-0 h-full w-full object-cover grayscale contrast-110"
          />
          <div className="public-hero-overlay absolute inset-0" aria-hidden="true" />
          <div className="public-hero-content relative z-10 mx-auto flex w-full max-w-6xl flex-col justify-center px-[5%] pb-10 pt-28">
            <div className="max-w-[560px] space-y-6">
              <p className="text-sm font-medium uppercase tracking-[0.16em] text-white/80">
                Universitas Brawijaya · Malang
              </p>
              <h1 className="font-display text-4xl font-normal leading-[1.08] tracking-[-0.03em] text-balance sm:text-5xl lg:text-[72px]">
                Pusat Olahraga Terpadu.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
                Gym, arena olahraga, dan ruang latihan untuk sivitas Universitas Brawijaya serta
                masyarakat Malang.
              </p>
              <div className="flex flex-col gap-3 pt-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => openRegistration()}
                  className="public-primary-button inline-flex min-h-12 items-center justify-center gap-2 bg-white px-7 py-3 text-base font-medium text-[#111111] transition-colors hover:bg-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>Lihat Paket Membership</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#fasilitas"
                  className="inline-flex min-h-12 items-center justify-center gap-2 px-5 py-3 text-base font-medium text-white underline underline-offset-4 transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>Jelajahi fasilitas</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="public-feature-strip mt-12 grid grid-cols-1 gap-6 border-t border-white/35 pt-5 sm:grid-cols-2 lg:ml-auto lg:mt-16 lg:w-[48%] lg:border-t-0 lg:pt-0">
              <div className="space-y-1">
                <div className="font-display text-2xl font-normal tabular-nums sm:text-3xl">
                  {totalOccupied}/{totalCapacity}
                </div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/75">
                  Pengunjung aktif · {occupancyLabel}
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-display text-2xl font-normal sm:text-3xl">{FACILITIES.length} zona</div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/75">
                  Arena olahraga dan kebugaran
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. CARBON #111111 HIGHLIGHTS & METRICS (#about) */}
        <section id="about" className="public-section public-section--dark scroll-mt-16 bg-[#111111] text-[#f5f5f7] py-20 lg:py-28">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
            <div className="space-y-3 max-w-3xl">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#86868b]">
                Tentang UB Sport Center
              </div>
              <h2 className="font-display text-3xl sm:text-[44px] leading-[1.15] tracking-[-0.02em] font-semibold text-[#f5f5f7] text-balance">
                Dari Fitness Centre Kampus Menjadi Kompleks Olahraga Terpadu.
              </h2>
            </div>

            {/* Media on top, stats & copy cleanly below — zero overlapping text */}
            <div className="rounded-[28px] overflow-hidden bg-[#000000] border border-white/[0.08]">
              <img
                src={FACILITIES[0].imageUrl}
                alt="Zona latihan beban dan kebugaran UB Sport Center"
                referrerPolicy="no-referrer"
                className="w-full h-[240px] sm:h-[360px] object-cover object-center grayscale contrast-125 opacity-85"
              />
              <div className="p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 border-t border-white/[0.08]">
                <p className="text-base sm:text-[17px] leading-[1.6] text-[#cccccc] max-w-xl">
                  Berdiri sejak 2008 di kawasan Jl. Veteran Malang, UB Sport Center menghadirkan
                  arena berstandar kompetisi dengan pemantauan kapasitas real-time dan alokasi
                  loker otomatis.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 shrink-0 tabular-nums">
                  {[
                    { val: '81,5%', label: 'Kepuasan Anggota', highlight: true },
                    { val: '122+', label: 'Staf & Pelatih', highlight: false },
                    { val: '17+', label: 'Lapangan & Zona', highlight: false },
                    { val: '231', label: 'Member Aktif', highlight: true },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <div
                        className={`font-display text-2xl sm:text-3xl leading-[1.15] font-semibold ${
                          stat.highlight ? 'text-[#00d959]' : 'text-[#f5f5f7]'
                        }`}
                      >
                        {stat.val}
                      </div>
                      <div className="text-xs text-[#86868b] mt-1.5">{stat.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Unboxed Architectural Pillars separated by 1px Divider Gray hairlines */}
            <div className="divide-y divide-[#6e6e73]/40 border-y border-[#6e6e73]/40">
              {ABOUT_PILLARS.map((pillar) => (
                <div
                  key={pillar.number}
                  className="py-6 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-8"
                >
                  <span className="font-mono-tabular text-xs font-semibold text-[#00d959] shrink-0">
                    {pillar.number}.
                  </span>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-[19px] leading-[1.25] font-semibold text-[#f5f5f7]">
                      {pillar.title}
                    </h3>
                    <p className="text-[15px] leading-[1.55] text-[#86868b] max-w-2xl">
                      {pillar.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. #000000 CLOSE-LOOK FACILITIES MODULE & ZONE GRID (#fasilitas) */}
        <section id="fasilitas" className="public-section public-section--black scroll-mt-16 bg-[#000000] text-[#f5f5f7] py-20 lg:py-28">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#86868b]">
                  Layanan &amp; Fasilitas
                </div>
                <h2 className="font-display text-3xl sm:text-[44px] leading-[1.15] tracking-[-0.02em] font-semibold text-[#f5f5f7]">
                  Enam Zona Arena.
                </h2>
              </div>
              <p className="text-[15px] leading-[1.55] text-[#86868b] max-w-md">
                Pilih zona di sebelah kiri untuk inspeksi kapasitas real-time dan spesifikasi teknis
                setiap fasilitas.
              </p>
            </div>

            {/* Close-Look Interactive Showcase */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 flex flex-col gap-2.5" role="tablist" aria-label="Pilih zona fasilitas">
                {FACILITIES.map((facility) => {
                  const selected = closeLookFacility.id === facility.id;
                  const occupied = facilityCounts[facility.id] ?? 0;
                  return (
                    <button
                      key={facility.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setCloseLookId(facility.id)}
                      className={`w-full px-5 py-3.5 rounded-[36px] text-left flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
                        selected
                          ? 'bg-[#f5f5f7] text-[#1d1d1f]'
                          : 'bg-[rgba(66,66,69,0.72)] text-white/85 hover:bg-[#333336] hover:text-[#f5f5f7]'
                      }`}
                    >
                      <span className="text-sm font-semibold truncate">{facility.name}</span>
                      <span
                        className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                          selected ? 'text-[#0066cc]' : 'text-[#00d959]'
                        }`}
                      >
                        {occupied}/{facility.capacity}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-[28px] overflow-hidden bg-[#111111] border border-white/[0.08]">
                  <div className="bg-[#000000]">
                    {closeLookFacility.imageUrl && (
                      <img
                        src={closeLookFacility.imageUrl}
                        alt={closeLookFacility.name}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[16/10] object-cover object-center contrast-[1.06]"
                      />
                    )}
                  </div>

                  {/* Clean details below image — zero overlay collision */}
                  <div className="p-6 sm:p-7 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="font-mono-tabular text-xs text-[#86868b]">
                          ZONA {closeLookFacility.code} · {closeLookFacility.hoursSummary}
                        </div>
                        <h3 className="font-display text-2xl leading-[1.2] font-semibold text-[#f5f5f7]">
                          {closeLookFacility.name}
                        </h3>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="font-display text-2xl font-semibold text-[#00d959] tabular-nums">
                          {closeLookOccupied}/{closeLookFacility.capacity}
                        </div>
                        <div className="text-[11px] text-[#86868b]">Kapasitas terisi</div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
                      <p className="text-sm text-[#cccccc] leading-relaxed max-w-md">
                        {closeLookFacility.shortDesc}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedFacility(closeLookFacility)}
                        className="text-sm font-semibold text-[#2997ff] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] rounded-[10px]"
                      >
                        <span>Detail Fasilitas</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Complete 6-Zone Black Product Media Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {FACILITIES.map((facility) => {
                const currentOccupied = facilityCounts[facility.id] ?? 0;
                const level = getOccupancyLevel(currentOccupied, facility.capacity);
                return (
                  <article
                    key={facility.id}
                    className="group flex flex-col justify-between bg-[#111111] rounded-[28px] overflow-hidden p-4 transition-colors border border-white/[0.08] hover:border-[#6e6e73]/60"
                  >
                    <div className="relative rounded-[20px] overflow-hidden bg-[#000000]">
                      {facility.imageUrl && (
                        <img
                          src={facility.imageUrl}
                          alt={facility.name}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[4/3] object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}
                    </div>

                    <div className="pt-4 px-1.5 pb-1 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                          <span className="text-[#86868b] truncate">
                            {facility.code} · {facility.hoursSummary}
                          </span>
                          <span
                            className={`font-semibold shrink-0 ${
                              level === 'full' || level === 'medium'
                                ? 'text-[#ff791b]'
                                : 'text-[#00d959]'
                            }`}
                          >
                            {currentOccupied}/{facility.capacity} terisi
                          </span>
                        </div>
                        <h3 className="font-display text-[19px] leading-[1.25] font-semibold text-[#f5f5f7]">
                          {facility.name}
                        </h3>
                        <p className="text-sm text-[#86868b] leading-relaxed">
                          {facility.shortDesc}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                        <span className="text-xs text-[#86868b]">
                          Kapasitas {facility.capacity} orang
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedFacility(facility)}
                          className="text-sm font-semibold text-[#2997ff] hover:underline inline-flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] rounded-[10px]"
                        >
                          <span>Detail Fasilitas</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Weekly Operating Hours */}
            <div className="pt-10 border-t border-[#6e6e73]/40 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#86868b]">
                    Jam Operasional Mingguan
                  </div>
                  <h3 className="font-display text-2xl sm:text-[28px] leading-[1.2] font-semibold text-[#f5f5f7]">
                    Jadwal Buka Reguler &amp; Catatan Harian
                  </h3>
                </div>
                <p className="text-xs text-[#86868b]">
                  Hari ini disorot otomatis · Semua waktu dalam WIB
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                {OPERATING_HOURS.map((hour) => {
                  const isToday = new Date().getDay() === hour.dayIndex;
                  return (
                    <div
                      key={hour.dayName}
                      className={`rounded-[20px] p-4 border flex flex-col justify-between gap-3 ${
                        isToday
                          ? 'bg-[#111111] border-[#00d959]/60 text-[#f5f5f7]'
                          : 'bg-[#111111] border-white/[0.08] text-[#f5f5f7]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-semibold text-sm">{hour.dayName}</span>
                          {isToday && (
                            <span className="px-2 py-0.5 rounded-[5px] bg-[#311400] text-[10px] font-semibold uppercase tracking-wide text-[#ff791b] shrink-0">
                              Hari Ini
                            </span>
                          )}
                        </div>
                        <div
                          className={`font-mono-tabular text-xs font-semibold ${
                            isToday ? 'text-[#00d959]' : 'text-[#cccccc]'
                          }`}
                        >
                          {hour.openTime} – {hour.closeTime}
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#86868b]">
                        {hour.notes}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 4. CARBON #111111 MEMBERSHIP PACKAGES (#membership) */}
        <section id="membership" className="public-section public-section--dark scroll-mt-16 py-20 lg:py-28 bg-[#111111] text-[#f5f5f7]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#86868b]">
                Paket Keanggotaan
              </div>
              <h2 className="font-display text-3xl sm:text-[44px] leading-[1.15] tracking-[-0.02em] font-semibold text-[#f5f5f7] text-balance">
                Pilih Paket Membership Sesuai Kebutuhan Anda.
              </h2>
              <p className="text-base sm:text-[17px] leading-[1.55] text-[#86868b]">
                Seluruh paket sudah termasuk integrasi kartu RFID untuk akses masuk instan di kiosk.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {activePublicPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`rounded-[28px] p-7 flex flex-col justify-between bg-[#000000] border ${
                    pkg.recommended ? 'border-[#0071e3]' : 'border-[#333336]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-[19px] leading-[1.25] font-semibold text-[#f5f5f7]">
                        {pkg.name}
                      </h3>
                      {pkg.recommended && (
                        <span className="px-2.5 py-0.5 rounded-[5px] bg-[#311400] text-[#ff791b] text-xs font-semibold whitespace-nowrap shrink-0">
                          Direkomendasikan
                        </span>
                      )}
                    </div>
                    <p className="text-sm mt-2 leading-relaxed text-[#86868b]">
                      {pkg.audience}
                    </p>

                    <div className="mt-6 pb-6 border-b border-[#6e6e73]/35">
                      <div className="font-display text-3xl sm:text-4xl leading-[1.1] font-semibold text-[#f5f5f7] tabular-nums">
                        {pkg.priceDisplay}
                      </div>
                      <div className="text-xs mt-2 text-[#86868b]">
                        Durasi: {pkg.duration}
                      </div>
                    </div>

                    <ul className="mt-6 space-y-3 text-sm">
                      {pkg.benefits.map((benefit) => (
                        <li key={benefit} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              pkg.recommended ? 'text-[#00d959]' : 'text-[#cccccc]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-[#cccccc] leading-relaxed">{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <button
                      type="button"
                      onClick={() => openRegistration(pkg)}
                      className={`w-full h-11 rounded-[980px] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
                        pkg.recommended
                          ? 'bg-[#0071e3] text-[#ffffff] hover:bg-[#0077ed]'
                          : 'bg-[#333336] text-[#f5f5f7] hover:bg-[#424245]'
                      }`}
                    >
                      {pkg.ctaLabel}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. #000000 BLACK MEDIA STAGE GALLERY (#galeri) */}
        <section id="galeri" className="public-section public-section--black scroll-mt-16 py-20 lg:py-28 bg-[#000000] text-[#f5f5f7]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#86868b]">
                  Galeri Aktivitas
                </div>
                <h2 className="font-display text-3xl leading-[1.18] font-semibold text-[#f5f5f7]">
                  Suasana Arena &amp; Agenda Kampus
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Filter kategori galeri"
                className="inline-flex flex-wrap items-center gap-2 self-start"
              >
                {(['Semua', 'Fasilitas', 'Event', 'Komunitas'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={galleryFilter === cat}
                    onClick={() => setGalleryFilter(cat)}
                    className={`px-4 py-2 rounded-[36px] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      galleryFilter === cat
                        ? 'bg-[#f5f5f7] text-[#1d1d1f]'
                        : 'bg-[rgba(66,66,69,0.72)] text-white/85 hover:bg-[#333336] hover:text-[#f5f5f7]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredGallery.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  className="group flex flex-col w-full text-left rounded-[28px] overflow-hidden bg-[#111111] border border-white/[0.08] hover:border-[#6e6e73]/60 p-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                >
                  <div className="relative rounded-[20px] overflow-hidden bg-[#000000]">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover grayscale-[20%] contrast-[1.06] transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="pt-4 px-1.5 pb-1 space-y-1">
                    <div className="text-xs text-[#86868b]">
                      {item.category} · {item.date}
                    </div>
                    <div className="font-display text-[17px] leading-[1.3] font-semibold text-[#f5f5f7]">
                      {item.title}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 6. CARBON #111111 FEATURE ACCORDION FAQ (#faq) */}
        <section id="faq" className="public-section public-section--dark scroll-mt-16 py-20 lg:py-28 bg-[#111111] text-[#f5f5f7]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              <div className="lg:col-span-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#86868b]">
                  Pertanyaan Umum
                </div>
                <h2 className="font-display text-3xl leading-[1.18] font-semibold text-[#f5f5f7] text-balance">
                  Informasi Layanan &amp; Kartu RFID
                </h2>
                <p className="text-sm text-[#86868b] leading-relaxed">
                  Jawaban cepat mengenai aktivasi keanggotaan, penggunaan kartu RFID di kiosk, dan
                  ketentuan kunjungan arena.
                </p>
              </div>

              <div className="lg:col-span-8 space-y-3">
                {FAQ_ITEMS.map((item) => {
                  const isOpen = openFaqId === item.id;
                  const buttonId = `faq-btn-${item.id}`;
                  const panelId = `faq-panel-${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-[28px] transition-colors ${
                        isOpen ? 'bg-[#424245]' : 'bg-[#333336] hover:bg-[#3c3c40]'
                      }`}
                    >
                      <h3>
                        <button
                          id={buttonId}
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                          className="w-full px-5 sm:px-6 py-4 text-left flex items-start sm:items-center gap-3.5 text-white/90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] rounded-[28px]"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-7 h-7 rounded-full border border-white/25 inline-flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-45 bg-white/10 text-[#f5f5f7]' : 'text-white/80'
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                          <span className="min-w-0 flex-1 font-semibold text-[15px] sm:text-base leading-snug text-[#f5f5f7]">
                            {item.question}
                          </span>
                        </button>
                      </h3>
                      {isOpen && (
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={buttonId}
                          className="px-5 sm:px-6 pb-5 sm:pl-[66px] text-sm text-[#cccccc] leading-relaxed"
                        >
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 7. LATE-PAGE CONTRAST BREAK — Polar White #f5f5f7 + White #ffffff Information Tiles (#kontak) */}
        <section id="kontak" className="public-section public-section--black scroll-mt-16 py-20 lg:py-28 bg-[#000000] text-[#f5f5f7]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6e6e73]">
                Kontak &amp; Lokasi
              </div>
              <h2 className="font-display text-3xl sm:text-[44px] leading-[1.15] tracking-[-0.02em] font-semibold text-[#1d1d1f]">
                Kunjungi Kampus Universitas Brawijaya.
              </h2>
              <p className="text-base sm:text-[17px] leading-[1.55] text-[#6e6e73]">
                Terletak strategis di kawasan Jalan Veteran, Kota Malang dengan akses gerbang
                kendaraan dan parkir khusus anggota Sport Center.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 bg-[#ffffff] rounded-[28px] p-6 sm:p-8 flex flex-col justify-between gap-8">
                <div className="space-y-5 text-sm text-[#1d1d1f]">
                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="font-semibold text-[#f5f5f7]">Lokasi</div>
                      <div className="text-[#86868b] mt-0.5 leading-relaxed">
                        Jl. Veteran, Ketawanggede, Kota Malang
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="font-semibold text-[#f5f5f7]">Email Resmi</div>
                      <a
                        href="mailto:sportcenter@ub.ac.id"
                        className="text-[#f5f5f7] hover:underline inline-block mt-0.5"
                      >
                        sportcenter@ub.ac.id
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="font-semibold text-[#f5f5f7]">Meja Informasi</div>
                      <div className="text-[#86868b] mt-0.5">Setiap hari pukul 06:00 – 21:00 WIB</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() =>
                      onNotify(
                        'Silakan hubungi Meja Informasi UB Sport Center melalui WhatsApp.',
                        'info'
                      )
                    }
                    className="bg-[#0071e3] hover:bg-[#0077ed] text-[#ffffff] font-semibold text-sm rounded-[980px] px-5 py-2.5 inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Hubungi via WhatsApp</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 bg-[#111111] rounded-[28px] p-4 flex flex-col">
                <div className="flex-1 min-h-[360px] rounded-[20px] bg-[#f5f5f7] p-6 flex flex-col justify-between gap-6 relative overflow-hidden">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 600 340"
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                  >
                    <path d="M0 90 H600 M0 190 H600 M0 280 H600" stroke="#333333" strokeWidth="2" />
                    <path d="M120 0 V340 M290 0 V340 M470 0 V340" stroke="#333333" strokeWidth="2" />
                    <path d="M0 205 Q280 175 600 220" stroke="#777777" strokeWidth="6" fill="none" />
                    <path d="M295 0 L310 340" stroke="#777777" strokeWidth="5" fill="none" />
                    <rect
                      x="315"
                      y="105"
                      width="140"
                      height="75"
                      rx="0"
                      fill="#ffffff"
                      fillOpacity="0.08"
                      stroke="#777777"
                      strokeWidth="2"
                    />
                    <circle cx="385" cy="142" r="10" fill="#ffffff" />
                    <circle cx="385" cy="142" r="22" fill="#ffffff" fillOpacity="0.18" />
                  </svg>

                  <div className="relative z-10 flex items-center justify-between gap-4">
                    <div className="bg-[#111111] border border-white/20 rounded-[18px] px-4 py-2.5">
                      <div className="text-xs font-semibold text-[#f5f5f7]">
                        Kawasan Kampus UB
                      </div>
                      <div className="text-xs text-[#86868b] mt-0.5">
                        Jl. Veteran · Malang
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 bg-[#111111] border border-white/20 rounded-[20px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="font-display font-semibold text-[#f5f5f7]">
                        Gedung UB Sport Center (Area Barat)
                      </div>
                      <div className="text-xs text-[#86868b] mt-0.5">
                        Akses terdekat melalui Gerbang Jl. Veteran · Parkir Mobil &amp; Motor
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onNotify('Petunjuk arah menuju Gerbang Jl. Veteran UB disiapkan.', 'info')
                      }
                      className="px-4 py-2 border border-white/50 bg-transparent text-white hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <span>Petunjuk Arah</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* POLAR WHITE #f5f5f7 FOOTER BAND */}
      <footer className="public-footer bg-[#000000] text-[#f5f5f7] border-t border-white/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/20">
            <div className="md:col-span-5 space-y-3">
              <UbLogoMark inverted />
              <p className="text-xs text-[#6e6e73] max-w-sm leading-relaxed">
                Pusat olahraga resmi Universitas Brawijaya. Menggabungkan fasilitas berstandar
                kompetisi dan sistem layanan berbasis RFID.
              </p>
            </div>
            <div className="md:col-span-4">
              <div className="text-xs font-semibold text-[#1d1d1f] mb-3">
                Navigasi Cepat
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-[#6e6e73]">
                {NAV_LINKS.map((l) => (
                  <a key={l.href} href={l.href} className="hover:text-[#1d1d1f] transition-colors">
                    {l.label}
                  </a>
                ))}
              </div>
            </div>
            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold text-[#1d1d1f]">
                Akses Staf
              </div>
              <div className="flex flex-col items-start gap-2 text-xs text-[#0066cc]">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="hover:underline transition-colors cursor-pointer"
                >
                  Login Portal Staff &amp; Admin
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#86868b]">
            <div>© 2026 UB Sport Center · Universitas Brawijaya. Seluruh hak cipta dilindungi.</div>
            <div className="flex items-center gap-4 text-[#6e6e73]">
              <a
                href="#kontak"
                aria-label="Instagram UB Sport Center"
                className="hover:text-[#1d1d1f] transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="#kontak"
                aria-label="YouTube UB Sport Center"
                className="hover:text-[#1d1d1f] transition-colors"
              >
                <Youtube className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* FACILITY DETAIL MODAL */}
      <Modal
        open={Boolean(selectedFacility)}
        onClose={() => setSelectedFacility(null)}
        title={selectedFacility?.name ?? ''}
        maxWidth="max-w-xl"
      >
        {selectedFacility && (
          <div className="space-y-4">
            {selectedFacility.imageUrl && (
              <img
                src={selectedFacility.imageUrl}
                alt={selectedFacility.name}
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover rounded-[20px] border border-[#333336]"
              />
            )}
            <div className="flex items-center justify-between text-sm text-[#86868b]">
              <span>Jam Operasional: {selectedFacility.hoursSummary}</span>
              <span className="font-mono-tabular font-semibold text-[#00d959]">
                {facilityCounts[selectedFacility.id] ?? 0}/{selectedFacility.capacity} terisi saat
                ini
              </span>
            </div>
            <p className="text-sm text-[#cccccc] leading-relaxed">{selectedFacility.description}</p>
            <div>
              <div className="text-xs font-semibold text-[#86868b] mb-2">
                Spesifikasi Unggulan
              </div>
              <ul className="space-y-1.5 text-sm text-[#f5f5f7]">
                {selectedFacility.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#00d959]" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-2 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setSelectedFacility(null)}>
                Tutup
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  setSelectedFacility(null);
                  openRegistration();
                }}
              >
                Daftar Membership
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* GALLERY LIGHTBOX MODAL */}
      <Modal
        open={Boolean(lightboxItem)}
        onClose={() => setLightboxItem(null)}
        title={lightboxItem?.title ?? 'Galeri'}
        maxWidth="max-w-3xl"
      >
        {lightboxItem && (
          <div className="space-y-4">
            <img
              src={lightboxItem.imageUrl}
              alt={lightboxItem.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[60vh] object-cover rounded-[20px]"
            />
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#86868b]">
                  {lightboxItem.category} · {lightboxItem.date}
                </div>
                <p className="text-sm text-[#cccccc] mt-1">{lightboxItem.caption}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Foto sebelumnya"
                  onClick={() => {
                    const idx = filteredGallery.findIndex((g) => g.id === lightboxItem.id);
                    setLightboxItem(
                      filteredGallery[(idx - 1 + filteredGallery.length) % filteredGallery.length]
                    );
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Foto berikutnya"
                  onClick={() => {
                    const idx = filteredGallery.findIndex((g) => g.id === lightboxItem.id);
                    setLightboxItem(filteredGallery[(idx + 1) % filteredGallery.length]);
                  }}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* PUBLIC REGISTRATION INFO MODAL */}
      <Modal
        open={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        title="Informasi Pendaftaran Membership"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5">
          {(() => {
            const chosenPkg =
              activePublicPackages.find((p) => p.name === regForm.category) ??
              activePublicPackages[0];
            if (!chosenPkg) return null;
            return (
              <div className="p-4 rounded-[20px] bg-[#000000] border border-[#0071e3]/50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#4ea1ff]">
                    Paket Dipilih
                  </div>
                  <div className="font-display font-semibold text-lg text-[#f5f5f7]">
                    {chosenPkg.name}
                  </div>
                  <div className="text-xs text-[#86868b]">{chosenPkg.audience}</div>
                </div>
                <div className="text-right">
                  <div className="font-display text-xl font-semibold text-[#f5f5f7] tabular-nums">
                    {chosenPkg.priceDisplay}
                  </div>
                  <div className="text-xs text-[#86868b]">Durasi {chosenPkg.duration}</div>
                </div>
              </div>
            );
          })()}

          <div className="p-4 rounded-[20px] border border-[#333336] bg-[#000000] space-y-2.5 text-xs text-[#cccccc]">
            <div className="font-semibold text-sm text-[#f5f5f7]">
              Cara Aktivasi Keanggotaan &amp; Kartu RFID
            </div>
            <ol className="space-y-1.5 list-decimal pl-4 leading-relaxed text-[#86868b]">
              <li>
                <strong className="text-[#f5f5f7]">Siapkan kartu identitas:</strong> KTM aktif (Mahasiswa UB), NIP/NIDN
                (Dosen/Tendik), atau KTP/NIK (Umum).
              </li>
              <li>
                <strong className="text-[#f5f5f7]">Kunjungi Meja Informasi UB Sport Center:</strong> kawasan Jl. Veteran,
                Malang (buka setiap hari pukul 06:00 – 21:00 WIB) untuk verifikasi data dan foto
                profil.
              </li>
              <li>
                <strong className="text-[#f5f5f7]">Pembayaran &amp; Tautkan RFID:</strong> Staf front-desk memproses
                pembayaran (QRIS UB / Transfer / Tunai) dan langsung menautkan kartu RFID Anda.
              </li>
            </ol>
          </div>

          {regSubmitted ? (
            <div className="space-y-4 py-4 px-5 rounded-[20px] border border-[#00d959]/40 bg-[#000000]">
              <Badge tone="active">Pra-Pendaftaran Tercatat</Badge>
              <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
                Terima kasih, {regForm.fullName}
              </h3>
              <p className="text-sm text-[#cccccc] leading-relaxed">
                Informasi minat paket <strong className="text-[#f5f5f7]">{regForm.category}</strong> Anda telah dicatat pada{' '}
                {formatIndoDate('2026-11-28')}. Silakan bawa identitas asli (KTM/NIP/KTP) ke Meja
                Informasi UB Sport Center untuk menyelesaikan pendaftaran &amp; penerbitan kartu
                RFID.
              </p>
              <div className="pt-1 flex justify-end">
                <Button variant="primary" onClick={() => setRegisterModalOpen(false)}>
                  Selesai
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegistrationSubmit} className="space-y-3.5" noValidate>
              <div className="text-xs font-semibold text-[#86868b]">
                Formulir Konfirmasi Kedatangan (Opsional)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Nama Lengkap"
                  placeholder="Contoh: Nadia Kusuma Putri"
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  error={regErrors.fullName}
                  required
                />
                <Input
                  label="Nomor WhatsApp"
                  placeholder="081234567890"
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  error={regErrors.phone}
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Email Aktif"
                  type="email"
                  placeholder="nama@student.ub.ac.id"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  error={regErrors.email}
                  required
                />
                <Select
                  label="Pilihan Paket"
                  value={regForm.category}
                  onChange={(e) => setRegForm({ ...regForm, category: e.target.value })}
                  options={activePublicPackages.map((p) => ({
                    value: p.name,
                    label: `${p.name} — ${p.priceDisplay}`,
                  }))}
                />
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    onNotify(
                      'Silakan hubungi Meja Informasi UB Sport Center melalui WhatsApp.',
                      'info'
                    )
                  }
                >
                  <MessageCircle className="w-4 h-4 text-[#00d959]" />
                  <span>Tanya via WhatsApp</span>
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" onClick={() => setRegisterModalOpen(false)}>
                    Tutup
                  </Button>
                  <Button type="submit" variant="primary">
                    Kirim Konfirmasi Kedatangan
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  );
}
