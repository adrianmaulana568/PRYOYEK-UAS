import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  GraduationCap,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type {
  MemberCategory,
  MemberRecord,
  MembershipPackage,
  PaymentStatus,
  RegistrationWizardDraft,
  RfidDevice,
} from '../../types/sportCenter';
import {
  addMonthsToIsoDate,
  findDuplicateMember,
  formatIndoDate,
  formatRupiah,
  formatWibTime,
  getWibDateKey,
  getInstitutionalIdLabel,
  isValidIndonesianPhone,
} from '../../utils/operations';
import {
  Badge,
  Button,
  Card,
  DraftIndicator,
  Input,
  Modal,
  PhoneInput,
  PhotoUploadCropper,
  Select,
  Stepper,
} from '../ui/DesignSystemPrimitives';
import { CardEnrollmentModal } from './CardEnrollmentModal';

const DRAFT_STORAGE_KEY = 'ub_sport_member_registration_draft_v1';

const WIZARD_STEPS = [
  { number: 1, label: 'Kategori' },
  { number: 2, label: 'Data Diri' },
  { number: 3, label: 'Foto & Persetujuan' },
  { number: 4, label: 'Membership' },
  { number: 5, label: 'Kartu RFID' },
  { number: 6, label: 'Tinjau & Simpan' },
  { number: 7, label: 'Berhasil' },
];

function createEmptyDraft(packages: MembershipPackage[]): RegistrationWizardDraft {
  const firstActive = packages.find((p) => p.active) ?? packages[0];
  return {
    step: 1,
    category: '',
    fullName: '',
    institutionalId: '',
    facultyOrUnit: '',
    phone: '',
    email: '',
    birthDate: '',
    gender: '',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    photoUrl: '',
    photoConsent: false,
    planId: firstActive?.id ?? 'mahasiswa-1b',
    startsAt: '2026-11-28',
    paymentStatus: 'Lunas',
    amountPaid: String(firstActive?.priceAmount ?? 150000),
    paymentMethod: 'QRIS UB',
    enrolledCardUid: null,
    cardSkipped: false,
    duplicateConfirmedDifferent: false,
    savedAt: '',
  };
}

interface MemberRegistrationWizardProps {
  members: MemberRecord[];
  packages: MembershipPackage[];
  devices: RfidDevice[];
  onCompleteCreateMember: (newMember: MemberRecord) => Promise<boolean>;
  onOpenMemberProfile: (memberId: string) => void;
  onCancelToMembers: () => void;
  onNotify: (message: string, tone?: 'success' | 'danger' | 'info') => void;
}

export function MemberRegistrationWizard({
  members,
  packages,
  devices,
  onCompleteCreateMember,
  onOpenMemberProfile,
  onCancelToMembers,
  onNotify,
}: MemberRegistrationWizardProps) {
  const [draft, setDraft] = useState<RegistrationWizardDraft>(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RegistrationWizardDraft;
        if (parsed && typeof parsed.step === 'number' && parsed.step < 7) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return createEmptyDraft(packages);
  });

  const [completedSteps, setCompletedSteps] = useState<number[]>(() => {
    const arr: number[] = [];
    for (let i = 1; i < draft.step; i += 1) arr.push(i);
    return arr;
  });

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [duplicateMatch, setDuplicateMatch] = useState<MemberRecord | null>(null);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [enrollmentModalOpen, setEnrollmentModalOpen] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<{
    message: string;
    conflictMember?: MemberRecord | null;
  } | null>(null);
  const [createdMember, setCreatedMember] = useState<MemberRecord | null>(null);

  const activePackages = useMemo(() => packages.filter((p) => p.active), [packages]);
  const selectedPlan = useMemo(
    () => activePackages.find((p) => p.id === draft.planId) ?? activePackages[0] ?? packages[0],
    [activePackages, packages, draft.planId]
  );
  const calculatedEndDate = useMemo(
    () => addMonthsToIsoDate(draft.startsAt || '2026-11-28', selectedPlan?.durationMonths ?? 1),
    [draft.startsAt, selectedPlan]
  );

  // Persist draft automatically on changes prior to Step 7
  useEffect(() => {
    if (draft.step >= 7) return;
    if (!draft.category && !draft.fullName && !draft.institutionalId && !draft.phone) return;
    try {
      const savedStamp = formatWibTime(Date.now());
      const payload = { ...draft, savedAt: savedStamp };
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [draft]);

  const validateStep2 = (currentDraft: RegistrationWizardDraft): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (currentDraft.fullName.trim().length < 3) {
      errs.fullName = 'Nama lengkap wajib diisi minimal 3 karakter.';
    }
    if (currentDraft.institutionalId.trim().length < 5) {
      errs.institutionalId = `${getInstitutionalIdLabel(currentDraft.category)} wajib diisi minimal 5 karakter.`;
    }
    if (!isValidIndonesianPhone(currentDraft.phone)) {
      errs.phone = 'Nomor HP Indonesia wajib diawali 08 atau +62 (10–15 digit).';
    }
    if (
      currentDraft.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(currentDraft.email.trim())
    ) {
      errs.email = 'Format alamat email tidak valid.';
    }
    if (!currentDraft.birthDate) {
      errs.birthDate = 'Tanggal lahir wajib diisi.';
    } else if (currentDraft.birthDate > '2026-11-28') {
      errs.birthDate = 'Tanggal lahir tidak boleh di masa depan.';
    }
    return errs;
  };

  const runDuplicateCheck = (nextDraft = draft) => {
    const match = findDuplicateMember(
      {
        institutionalId: nextDraft.institutionalId,
        phone: nextDraft.phone,
        email: nextDraft.email,
      },
      members
    );
    setDuplicateMatch(match);
    return match;
  };

  const handleFieldBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const errs = validateStep2(draft);
    setFieldErrors(errs);
    if (field === 'institutionalId' || field === 'phone' || field === 'email') {
      runDuplicateCheck(draft);
    }
  };

  const handleCategorySelect = (cat: MemberCategory) => {
    const recommendedPlan =
      activePackages.find((p) => p.eligibleCategories.includes(cat)) ?? selectedPlan;
    setDraft((prev) => ({
      ...prev,
      category: cat,
      planId: recommendedPlan?.id ?? prev.planId,
      amountPaid: String(recommendedPlan?.priceAmount ?? prev.amountPaid),
    }));
  };

  const goToStep = (nextStep: number) => {
    setSaveError(null);
    setCompletedSteps((prev) => Array.from(new Set([...prev, draft.step])));
    setDraft((prev) => ({
      ...prev,
      step: nextStep,
      savedAt: formatWibTime(Date.now()),
    }));
  };

  const handleStepNext = () => {
    if (draft.step === 1) {
      if (!draft.category) {
        onNotify('Pilih salah satu kategori anggota terlebih dahulu.', 'danger');
        return;
      }
      goToStep(2);
      return;
    }

    if (draft.step === 2) {
      setTouched({
        fullName: true,
        institutionalId: true,
        phone: true,
        email: true,
        birthDate: true,
      });
      const errs = validateStep2(draft);
      setFieldErrors(errs);
      const dup = runDuplicateCheck(draft);
      if (Object.keys(errs).length > 0) return;
      if (dup && !draft.duplicateConfirmedDifferent) {
        onNotify('Periksa peringatan duplikasi data sebelum melanjutkan.', 'danger');
        return;
      }
      goToStep(3);
      return;
    }

    if (draft.step === 3) {
      if (!draft.photoConsent) {
        setFieldErrors({
          photoConsent:
            'Anda harus menyetujui kebijakan penyimpanan foto identitas untuk melanjutkan.',
        });
        return;
      }
      setFieldErrors({});
      goToStep(4);
      return;
    }

    if (draft.step === 4) {
      goToStep(5);
      return;
    }

    if (draft.step === 5) {
      goToStep(6);
    }
  };

  const handleSaveAsDraft = () => {
    const nowLabel = formatWibTime(Date.now());
    const next = { ...draft, savedAt: nowLabel };
    setDraft(next);
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    onNotify('Draf tersimpan. Lanjutkan kapan saja.', 'info');
  };

  const handleDiscardDraft = () => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setDraft(createEmptyDraft(packages));
    setCompletedSteps([]);
    setDuplicateMatch(null);
    setFieldErrors({});
    setTouched({});
    onNotify('Draf registrasi dihapus.', 'info');
  };


  const handleSubmitFinal = async (simulateMode?: 'network_error' | 'race_duplicate') => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);

    await new Promise<void>((resolve) => window.setTimeout(resolve, 650));

    if (simulateMode === 'network_error') {
      setSaving(false);
      setSaveError({
        message: 'Gagal menyimpan. Data Anda masih ada. Coba lagi.',
      });
      return;
    }

    if (simulateMode === 'race_duplicate') {
      const existing = members[0];
      setSaving(false);
      setSaveError({
        message: `${getInstitutionalIdLabel(draft.category)} ini baru saja didaftarkan oleh pengguna lain.`,
        conflictMember: existing,
      });
      return;
    }

    // Real client-side uniqueness guard at save time
    const instDup = members.find(
      (m) =>
        m.institutionalId.trim().toLowerCase() ===
        draft.institutionalId.trim().toLowerCase()
    );
    if (instDup && !draft.duplicateConfirmedDifferent) {
      setSaving(false);
      setSaveError({
        message: `${getInstitutionalIdLabel(draft.category)} ini baru saja didaftarkan oleh pengguna lain.`,
        conflictMember: instDup,
      });
      setFieldErrors({
        institutionalId: `${getInstitutionalIdLabel(draft.category)} sudah terdaftar.`,
      });
      setDraft((prev) => ({ ...prev, step: 2 }));
      return;
    }

    const newId = `UB-2026-${String(Math.floor(10000 + Math.random() * 89999))}`;
    const isPaid = draft.paymentStatus === 'Lunas';
    const membershipState = isPaid ? 'active' : 'pending';
    const todayIso = getWibDateKey(Date.now());

    const newMember: MemberRecord = {
        id: newId,
        name: draft.fullName.trim(),
        photoUrl: draft.photoUrl || undefined,
        photoConsentAt: draft.photoConsent ? todayIso : undefined,
        category: (draft.category || 'Mahasiswa') as MemberCategory,
        institutionalId: draft.institutionalId.trim(),
        institutionalIdApproved: true,
        facultyOrUnit:
          draft.facultyOrUnit.trim() ||
          (draft.category === 'Umum'
            ? 'Masyarakat Umum · Kota Malang'
            : 'Universitas Brawijaya'),
        phone: draft.phone.trim(),
        email: draft.email.trim() || undefined,
        birthDate: draft.birthDate,
        gender: draft.gender,
        address: draft.address.trim() || undefined,
        emergencyContactName: draft.emergencyContactName.trim() || undefined,
        emergencyContactPhone: draft.emergencyContactPhone.trim() || undefined,
        registeredAt: todayIso,
        accountStatus: 'active',
        rfidUid: draft.enrolledCardUid ?? '',
        cards: draft.enrolledCardUid
          ? [{ uid: draft.enrolledCardUid, status: 'Aktif', issuedDate: todayIso }]
          : [],
        membership: {
          status: membershipState,
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          startsAt: draft.startsAt,
          endsAt: calculatedEndDate,
        },
        membershipHistory: [
          {
            id: `mem-${Date.now()}`,
            planId: selectedPlan.id,
            planName: selectedPlan.name,
            startsAt: draft.startsAt,
            endsAt: calculatedEndDate,
            state: membershipState,
            paymentStatus: draft.paymentStatus,
            amountPaid: Number(draft.amountPaid || 0),
            paymentMethod: draft.paymentMethod || 'Tunai / QRIS',
            createdAt: todayIso,
          },
        ],
        visitHistory: [],
        auditTrail: [
          {
            id: `ma-${Date.now()}`,
            timestamp: formatWibTime(Date.now()),
            actor: 'Petugas Meja Informasi',
            action: 'Registrasi Anggota Baru',
            detail: `Menerbitkan ID ${newId} dengan paket ${selectedPlan.name}${
              draft.enrolledCardUid ? ` dan kartu RFID ••••${draft.enrolledCardUid.slice(-4)}` : ''
            }.`,
          },
        ],
    };

    try {
      const saved = await onCompleteCreateMember(newMember);
      if (!saved) {
        setSaveError({ message: 'Gagal menyimpan anggota ke server. Data Anda masih ada; silakan coba lagi.' });
        return;
      }
      setCreatedMember(newMember);
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      setCompletedSteps([1, 2, 3, 4, 5, 6]);
      setDraft((prev) => ({ ...prev, step: 7 }));
    } catch (error) {
      setSaveError({
        message: error instanceof Error ? error.message : 'Gagal menyimpan anggota ke server.',
      });
    } finally {
      setSaving(false);
    }
  };

  const syntheticWizardMember = useMemo(
    () => ({
      id: 'DRAFT-NEW',
      name: draft.fullName || 'Calon Anggota Baru',
      category: (draft.category || 'Mahasiswa') as MemberCategory,
      cards: draft.enrolledCardUid
        ? [{ uid: draft.enrolledCardUid, status: 'Aktif' as const, issuedDate: '2026-11-28' }]
        : [],
    }),
    [draft.fullName, draft.category, draft.enrolledCardUid]
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header + Draft Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onCancelToMembers}>
              <ArrowLeft className="w-4 h-4" />
              <span>Daftar Anggota</span>
            </Button>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-2">
            Registrasi Anggota Baru UB Sport Center
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Alur terpandu 7 langkah untuk membuat profil anggota, paket membership, dan kartu RFID.
          </p>
        </div>
        {draft.step < 7 && (
          <DraftIndicator savedAt={draft.savedAt || null} onDiscard={handleDiscardDraft} />
        )}
      </div>

      {/* Step Indicator */}
      <Stepper
        steps={WIZARD_STEPS}
        currentStep={draft.step}
        completedSteps={completedSteps}
        onSelectStep={(step) => {
          if (draft.step < 7 && step < draft.step) {
            setDraft((prev) => ({ ...prev, step }));
          }
        }}
      />

      {/* Screen reader live region */}
      <div className="sr-only" aria-live="polite">
        {createdMember ? `Anggota baru ${createdMember.id} berhasil diterbitkan.` : ''}
      </div>

      {/* STEP 1: KATEGORI */}
      {draft.step === 1 && (
        <Card className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">Langkah 1: Pilih Kategori Anggota</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Pilihan kategori menentukan identitas resmi wajib pada langkah berikutnya (NIM, NIP,
              atau NIK) serta rekomendasi paket membership.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(
              [
                {
                  id: 'Mahasiswa',
                  title: 'Mahasiswa',
                  idLabel: 'Wajib mengisi NIM',
                  desc: 'Mahasiswa aktif S1, S2, S3, atau Vokasi Universitas Brawijaya.',
                  icon: GraduationCap,
                },
                {
                  id: 'Dosen / Tendik',
                  title: 'Dosen / Tendik',
                  idLabel: 'Wajib mengisi NIP atau NIDN',
                  desc: 'Dosen pengajar dan tenaga kependidikan aktif UB.',
                  icon: Users,
                },
                {
                  id: 'Umum',
                  title: 'Umum',
                  idLabel: 'Wajib mengisi NIK (KTP)',
                  desc: 'Alumni, mitra kampus, atau masyarakat umum Kota Malang.',
                  icon: User,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = draft.category === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleCategorySelect(opt.id)}
                  className={`p-5 rounded-xl border-2 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] ${
                    selected
                      ? 'border-[#0071e3] bg-sky-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                      : 'border-zinc-200 dark:border-[#333336] hover:border-zinc-400 dark:hover:border-zinc-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                        selected
                          ? 'bg-[#0071e3] text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    {selected && <Badge tone="info">Dipilih</Badge>}
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold">{opt.title}</div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{opt.desc}</p>
                    <div className="text-xs font-semibold text-[#0071e3] dark:text-blue-400 mt-3">
                      {opt.idLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-zinc-200 dark:border-[#333336]">
            <Button variant="secondary" onClick={handleSaveAsDraft}>
              Simpan sebagai draf
            </Button>
            <Button variant="primary" onClick={handleStepNext} disabled={!draft.category}>
              <span>Lanjut ke Data Diri</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2: DATA DIRI */}
      {draft.step === 2 && (
        <Card className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">Langkah 2: Data Diri Anggota</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Kategori dipilih: <strong>{draft.category}</strong> · Kolom identitas wajib:{' '}
              <strong>{getInstitutionalIdLabel(draft.category)}</strong>.
            </p>
          </div>

          {/* Duplicate Warning Banner */}
          {duplicateMatch && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 space-y-3"
            >
              <div className="flex items-start gap-2.5 text-sm text-amber-950 dark:text-amber-200">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">
                    Data serupa sudah ada: {duplicateMatch.name}, {duplicateMatch.id}.
                  </span>{' '}
                  <button
                    type="button"
                    onClick={() => onOpenMemberProfile(duplicateMatch.id)}
                    className="font-bold text-[#0071e3] dark:text-blue-400 underline cursor-pointer"
                  >
                    Buka profil?
                  </button>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-amber-950 dark:text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.duplicateConfirmedDifferent}
                  onChange={(e) =>
                    setDraft({ ...draft, duplicateConfirmedDifferent: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-amber-400"
                />
                <span>Saya pastikan ini adalah orang yang berbeda dan tetap lanjutkan.</span>
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nama Lengkap *"
              placeholder="Contoh: Aulia Rahman Hakim"
              value={draft.fullName}
              onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
              onBlur={() => handleFieldBlur('fullName')}
              error={touched.fullName ? fieldErrors.fullName : undefined}
            />
            <Input
              label={`${getInstitutionalIdLabel(draft.category)} * (Unik)`}
              placeholder={
                draft.category === 'Mahasiswa'
                  ? 'Contoh: 245150200111099'
                  : draft.category === 'Dosen / Tendik'
                  ? 'Contoh: 198501012012121001'
                  : '16 digit NIK KTP'
              }
              value={draft.institutionalId}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  institutionalId: e.target.value,
                  duplicateConfirmedDifferent: false,
                })
              }
              onBlur={() => handleFieldBlur('institutionalId')}
              error={touched.institutionalId ? fieldErrors.institutionalId : undefined}
            />
            <PhoneInput
              label="Nomor HP / WhatsApp *"
              value={draft.phone}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  phone: e.target.value,
                  duplicateConfirmedDifferent: false,
                })
              }
              onBlur={() => handleFieldBlur('phone')}
              error={touched.phone ? fieldErrors.phone : undefined}
              helperText="Format Indonesia diawali 08 atau +62"
            />
            <Input
              label="Email (Opsional)"
              type="email"
              placeholder="nama@student.ub.ac.id"
              value={draft.email}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  email: e.target.value,
                  duplicateConfirmedDifferent: false,
                })
              }
              onBlur={() => handleFieldBlur('email')}
              error={touched.email ? fieldErrors.email : undefined}
            />
            <Input
              label="Tanggal Lahir *"
              type="date"
              max="2026-11-28"
              value={draft.birthDate}
              onChange={(e) => setDraft({ ...draft, birthDate: e.target.value })}
              onBlur={() => handleFieldBlur('birthDate')}
              error={touched.birthDate ? fieldErrors.birthDate : undefined}
            />
            <Select
              label="Jenis Kelamin (Opsional)"
              value={draft.gender}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  gender: e.target.value as 'Laki-laki' | 'Perempuan' | '',
                })
              }
              options={[
                { value: '', label: 'Pilih jenis kelamin...' },
                { value: 'Laki-laki', label: 'Laki-laki' },
                { value: 'Perempuan', label: 'Perempuan' },
              ]}
            />
            <Input
              label={
                draft.category === 'Umum'
                  ? 'Instansi / Domisili (Opsional)'
                  : 'Fakultas / Unit Kerja (Opsional)'
              }
              placeholder="Contoh: Fakultas Ilmu Komputer (FILKOM)"
              value={draft.facultyOrUnit}
              onChange={(e) => setDraft({ ...draft, facultyOrUnit: e.target.value })}
            />
            <Input
              label="Alamat Domisili (Opsional)"
              placeholder="Jl. Veteran No. ..."
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
            />
            <Input
              label="Nama Kontak Darurat (Disarankan)"
              placeholder="Orang tua / wali"
              value={draft.emergencyContactName}
              onChange={(e) => setDraft({ ...draft, emergencyContactName: e.target.value })}
            />
            <Input
              label="Telepon Kontak Darurat (Opsional)"
              placeholder="0812xxxxxxxx"
              value={draft.emergencyContactPhone}
              onChange={(e) => setDraft({ ...draft, emergencyContactPhone: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-zinc-200 dark:border-[#333336]">
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setDraft({ ...draft, step: 1 })}>
                Kembali
              </Button>
              <Button variant="secondary" onClick={handleSaveAsDraft}>
                Simpan sebagai draf
              </Button>
            </div>
            <Button variant="primary" onClick={handleStepNext}>
              <span>Lanjut ke Foto &amp; Persetujuan</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3: FOTO DAN PERSETUJUAN */}
      {draft.step === 3 && (
        <Card className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">
              Langkah 3: Foto Identitas &amp; Persetujuan
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Foto bersifat opsional. Anggota tanpa foto tetap dapat check-in menggunakan kartu RFID
              dan tampil dengan inisial nama di dashboard dan kiosk.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-4 flex flex-col items-center gap-3">
              <div className="w-44 h-44 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-[#6e6e73] bg-zinc-50 dark:bg-zinc-900 overflow-hidden flex items-center justify-center">
                {draft.photoUrl ? (
                  <img
                    src={draft.photoUrl}
                    alt="Pratinjau foto anggota 1:1"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-4 text-xs text-zinc-500 space-y-1">
                    <ImagePlus className="w-8 h-8 mx-auto text-zinc-400" />
                    <div>Rasio Persegi 1:1</div>
                    <div>Foto belum ada</div>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-8 space-y-4">
              <PhotoUploadCropper
                value={draft.photoUrl}
                onChange={(croppedDataUrl) => {
                  setDraft((prev) => ({ ...prev, photoUrl: croppedDataUrl }));
                  if (croppedDataUrl) {
                    onNotify('Foto identitas berhasil dipotong (1:1) dan disimpan ke draf.', 'success');
                  }
                }}
                onError={(msg) => setPhotoUploadError(msg)}
              />
              <p className="text-xs text-zinc-500">
                Format diterima: JPG dan PNG · Ukuran maksimal 2 MB · Potong persegi 1:1 sebelum
                disimpan.
              </p>
              {photoUploadError && (
                <p className="text-xs font-medium text-red-600">{photoUploadError}</p>
              )}

              {!draft.photoUrl && (
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336] text-xs text-zinc-600 dark:text-zinc-400">
                  Jika dilewati sekarang, profil akan menampilkan catatan{' '}
                  <strong>"Foto belum ada"</strong> dan foto dapat diunggah kapan saja dari halaman
                  profil anggota.
                </div>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336] space-y-3">
            <label className="flex items-start gap-3 text-sm text-zinc-800 dark:text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.photoConsent}
                onChange={(e) => {
                  setDraft({ ...draft, photoConsent: e.target.checked });
                  if (e.target.checked) setFieldErrors({});
                }}
                className="mt-1 h-4 w-4 rounded border-zinc-300 text-[#0071e3]"
              />
              <span>
                Saya menyetujui foto saya ditampilkan di sistem UB Sport Center untuk identitas
                anggota sesuai kebijakan retensi.{' '}
                <button
                  type="button"
                  onClick={() => setPolicyModalOpen(true)}
                  className="font-semibold text-[#0071e3] dark:text-blue-400 underline cursor-pointer"
                >
                  Lihat kebijakan retensi foto
                </button>
              </span>
            </label>
            <p className="text-xs text-zinc-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0071e3] shrink-0" />
              <span>
                Foto hanya digunakan untuk identitas anggota di dashboard dan kiosk. Tidak ada
                pengenalan wajah.
              </span>
            </p>
            {fieldErrors.photoConsent && (
              <p className="text-xs text-red-600 font-medium">{fieldErrors.photoConsent}</p>
            )}
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-zinc-200 dark:border-[#333336]">
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setDraft({ ...draft, step: 2 })}>
                Kembali
              </Button>
              <Button variant="secondary" onClick={handleSaveAsDraft}>
                Simpan sebagai draf
              </Button>
            </div>
            <Button variant="primary" onClick={handleStepNext}>
              <span>Lanjut ke Paket Membership</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 4: MEMBERSHIP */}
      {draft.step === 4 && (
        <Card className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">Langkah 4: Paket Membership &amp; Pembayaran</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Pilih paket aktif. Tanggal berakhir dihitung otomatis sesuai durasi paket.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activePackages.map((pkg) => {
              const selected = pkg.id === selectedPlan?.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      planId: pkg.id,
                      amountPaid: String(pkg.priceAmount),
                    })
                  }
                  className={`p-4 rounded-xl border-2 text-left space-y-2 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#0071e3] bg-sky-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                      : 'border-zinc-200 dark:border-[#333336] hover:border-zinc-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold">{pkg.name}</span>
                    {selected && <Check className="w-4 h-4 text-[#0071e3]" />}
                  </div>
                  <div className="font-display text-xl font-extrabold tabular-nums">
                    {pkg.priceDisplay}
                  </div>
                  <div className="text-xs text-zinc-500">{pkg.duration}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Tanggal Mulai"
              type="date"
              value={draft.startsAt}
              onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}
            />
            <Input
              label="Tanggal Berakhir (Otomatis · Read-Only)"
              value={`${formatIndoDate(calculatedEndDate)} (${calculatedEndDate})`}
              readOnly
              className="bg-zinc-100 dark:bg-zinc-800 font-mono-tabular cursor-not-allowed"
            />
            <Select
              label="Status Pembayaran"
              value={draft.paymentStatus}
              onChange={(e) =>
                setDraft({ ...draft, paymentStatus: e.target.value as PaymentStatus })
              }
              options={[
                { value: 'Lunas', label: 'Lunas' },
                { value: 'Belum dibayar', label: 'Belum dibayar' },
                { value: 'Dibayar sebagian', label: 'Dibayar sebagian' },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Nominal Dibayar (Rp)"
                type="number"
                value={draft.amountPaid}
                onChange={(e) => setDraft({ ...draft, amountPaid: e.target.value })}
              />
              <Select
                label="Metode Bayar"
                value={draft.paymentMethod}
                onChange={(e) => setDraft({ ...draft, paymentMethod: e.target.value })}
                options={[
                  { value: 'QRIS UB', label: 'QRIS UB' },
                  { value: 'Transfer Virtual Account', label: 'Virtual Account' },
                  { value: 'Debit / EDC', label: 'Debit / EDC' },
                  { value: 'Tunai', label: 'Tunai' },
                ]}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-[#0071e3] dark:text-sky-200">
            Membership aktif mulai tanggal mulai. Jika belum dibayar, status tetap{' '}
            <strong>Belum aktif</strong> sampai petugas mengonfirmasi pembayaran.
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-zinc-200 dark:border-[#333336]">
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setDraft({ ...draft, step: 3 })}>
                Kembali
              </Button>
              <Button variant="secondary" onClick={handleSaveAsDraft}>
                Simpan sebagai draf
              </Button>
            </div>
            <Button variant="primary" onClick={handleStepNext}>
              <span>Lanjut ke Kartu RFID</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 5: KARTU RFID (OPSIONAL) */}
      {draft.step === 5 && (
        <Card className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">
              Langkah 5: Tautkan Kartu RFID (Opsional)
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Tempelkan kartu RFID anggota pada reader meja informasi atau lewati untuk
              didaftarkan nanti.
            </p>
          </div>

          {draft.enrolledCardUid ? (
            <div className="p-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CreditCard className="w-6 h-6 text-emerald-700 dark:text-emerald-300" />
                <div>
                  <div className="text-sm font-bold">Kartu Siap Diterbitkan</div>
                  <div className="font-mono-tabular text-xs text-zinc-700 dark:text-zinc-300">
                    UID: {draft.enrolledCardUid}
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                variant="danger"
                onClick={() => setDraft({ ...draft, enrolledCardUid: null })}
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Button variant="primary" onClick={() => setEnrollmentModalOpen(true)}>
                  <CreditCard className="w-4 h-4" />
                  <span>Daftarkan kartu sekarang</span>
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setDraft({ ...draft, cardSkipped: true });
                    goToStep(6);
                  }}
                >
                  Lewati, daftarkan nanti
                </Button>
              </div>

              {draft.cardSkipped && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Anggota belum punya kartu dan tidak bisa check-in atau mengambil kunci loker.</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-zinc-200 dark:border-[#333336]">
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setDraft({ ...draft, step: 4 })}>
                Kembali
              </Button>
              <Button variant="secondary" onClick={handleSaveAsDraft}>
                Simpan sebagai draf
              </Button>
            </div>
            <Button variant="primary" onClick={handleStepNext}>
              <span>Tinjau Pendaftaran</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 6: TINJAU DAN SIMPAN */}
      {draft.step === 6 && (
        <Card className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">Langkah 6: Tinjau &amp; Simpan Data</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Periksa seluruh rincian pendaftaran sebelum menerbitkan ID anggota UB Sport Center.
            </p>
          </div>

          {saveError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 space-y-2.5 text-sm text-red-900 dark:text-red-200"
            >
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{saveError.message}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm" variant="primary" onClick={() => handleSubmitFinal()}>
                  Coba Lagi
                </Button>
                {saveError.conflictMember && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onOpenMemberProfile(saveError.conflictMember!.id)}
                  >
                    Buka Profil {saveError.conflictMember.name}
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-[#333336] rounded-xl overflow-hidden text-sm">
            <div className="p-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-zinc-500">1. Kategori</div>
                <div className="font-semibold mt-0.5">{draft.category}</div>
              </div>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, step: 1 })}
                className="text-xs font-semibold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Ubah
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-zinc-500">2. Data Diri</div>
                <div className="font-semibold mt-0.5">
                  {draft.fullName} · {getInstitutionalIdLabel(draft.category)}{' '}
                  <span className="font-mono-tabular">{draft.institutionalId}</span>
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {draft.phone} · Lahir {formatIndoDate(draft.birthDate)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, step: 2 })}
                className="text-xs font-semibold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Ubah
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-zinc-500">3. Foto &amp; Persetujuan</div>
                <div className="font-semibold mt-0.5">
                  {draft.photoUrl ? 'Foto terlampir (1:1)' : 'Foto belum ada (dapat dilengkapi nanti)'}
                </div>
                <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                  Persetujuan dokumentasi disetujui
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, step: 3 })}
                className="text-xs font-semibold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Ubah
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-zinc-500">4. Membership &amp; Pembayaran</div>
                <div className="font-semibold mt-0.5">
                  {selectedPlan?.name} · {formatIndoDate(draft.startsAt)} s/d{' '}
                  {formatIndoDate(calculatedEndDate)}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  Pembayaran: {draft.paymentStatus} ({formatRupiah(Number(draft.amountPaid || 0))} ·{' '}
                  {draft.paymentMethod})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, step: 4 })}
                className="text-xs font-semibold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Ubah
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-zinc-500">5. Kartu RFID</div>
                {draft.enrolledCardUid ? (
                  <div className="font-mono-tabular font-semibold mt-0.5">
                    Terdaftar: {draft.enrolledCardUid}
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-amber-700 dark:text-amber-300 mt-0.5">
                    Anggota belum punya kartu dan tidak bisa check-in atau mengambil kunci loker.
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, step: 5 })}
                className="text-xs font-semibold text-[#0071e3] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Ubah
              </button>
            </div>
          </div>

          {/* Discreet error branch testers */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
            <span>Uji cabang error penyimpanan:</span>
            <button
              type="button"
              onClick={() => handleSubmitFinal('network_error')}
              className="underline hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              Simulasi Gagal Jaringan
            </button>
            <button
              type="button"
              onClick={() => handleSubmitFinal('race_duplicate')}
              className="underline hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              Simulasi Duplikasi NIM Saat Simpan
            </button>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-zinc-200 dark:border-[#333336]">
            <Button variant="secondary" onClick={handleSaveAsDraft} disabled={saving}>
              Simpan sebagai draf
            </Button>
            <Button variant="primary" onClick={() => handleSubmitFinal()} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{saving ? 'Menyimpan...' : 'Simpan dan Terbitkan Anggota'}</span>
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 7: BERHASIL */}
      {draft.step === 7 && createdMember && (
        <Card className="p-8 text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              Pendaftaran Anggota Berhasil
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              {createdMember.name}
            </h2>
          </div>

          <div className="inline-flex items-center gap-3 px-5 py-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-[#333336]">
            <span className="font-mono-tabular text-2xl sm:text-3xl font-extrabold tracking-tight">
              {createdMember.id}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                navigator.clipboard?.writeText(createdMember.id);
                onNotify(`ID Anggota ${createdMember.id} disalin.`, 'info');
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salin</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Badge tone={createdMember.membership.status === 'active' ? 'active' : 'info'}>
              Membership:{' '}
              {createdMember.membership.status === 'active' ? 'Aktif' : 'Belum aktif'}
            </Badge>
            <Badge tone={createdMember.cards.length > 0 ? 'active' : 'warning'}>
              Kartu RFID:{' '}
              {createdMember.cards.length > 0 ? 'Terdaftar' : 'Belum ada kartu'}
            </Badge>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <Button variant="primary" onClick={() => onOpenMemberProfile(createdMember.id)}>
              Lihat profil
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setCreatedMember(null);
                setDraft(createEmptyDraft(packages));
                setCompletedSteps([]);
                setTouched({});
                setFieldErrors({});
                setDuplicateMatch(null);
              }}
            >
              Registrasi anggota baru
            </Button>
            <Button variant="ghost" onClick={onCancelToMembers}>
              Kembali ke daftar anggota
            </Button>
          </div>
        </Card>
      )}

      {/* Photo Retention Policy Modal */}
      <Modal
        open={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        title="Kebijakan Retensi Foto Identitas UB Sport Center"
      >
        <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <p>
            1. Foto anggota hanya berasal dari unggahan file sukarela saat registrasi atau pembaruan
            profil oleh petugas untuk mempermudah verifikasi identitas internal.
          </p>
          <p>
            2. Sistem UB Sport Center <strong>tidak menggunakan kamera kiosk maupun pengenalan wajah (face recognition)</strong>.
          </p>
          <p>
            3. Foto hanya dapat diakses oleh Admin berwenang, tidak diekspor dalam laporan CSV, dan
            dihapus otomatis sesuai masa retensi aktif keanggotaan.
          </p>
          <div className="pt-2 flex justify-end">
            <Button variant="primary" onClick={() => setPolicyModalOpen(false)}>
              Saya Mengerti
            </Button>
          </div>
        </div>
      </Modal>

      {/* Embedded Card Enrollment Modal for Step 5 */}
      <CardEnrollmentModal
        open={enrollmentModalOpen}
        member={syntheticWizardMember}
        members={members}
        devices={devices}
        onClose={() => setEnrollmentModalOpen(false)}
        onCompleteEnrollment={(_memberId, uid) => {
          setDraft((prev) => ({
            ...prev,
            enrolledCardUid: uid,
            cardSkipped: false,
          }));
        }}
        onJumpToMember={(targetId) => onOpenMemberProfile(targetId)}
      />
    </div>
  );
}
