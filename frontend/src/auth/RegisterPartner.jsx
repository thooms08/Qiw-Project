import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import QiwLogo from "../components/ui/QiwLogo";
import StepIndicator from "../features/register/components/StepIndicator";
import Step1ServiceType from "../features/register/steps/Step1ServiceType";
import Step2Account from "../features/register/steps/Step2Account";
import Step3Identity from "../features/register/steps/Step3Identity";
import Step4Domicile from "../features/register/steps/Step4Domicile";
import Step5Physical from "../features/register/steps/Step5Physical";
import Step6Files from "../features/register/steps/Step6Files";
import Step7Review from "../features/register/steps/Step7Review";
import {
  getRegistrationRequest,
  saveStep1Request,
  saveStep3Request,
  saveStep4Request,
  saveStep5Request,
} from "../features/register/api";
import { useAuth } from "../features/auth/AuthContext";

/**
 * Halaman register Mitra wizard (7 langkah, publik).
 * - Pengguna belum login mulai dari langkah 1-2.
 * - Setelah langkah 2 (buat akun), token disimpan dan wizard melanjutkan.
 * - Data tersimpan ke server per langkah (draft) agar bisa dilanjutkan kapan saja.
 * - Jika sudah login sebagai partner dengan draft aktif, lanjut dari langkah terakhir.
 */
export default function RegisterPartner() {
  const navigate = useNavigate();
  const { user, isLoading } = useAuth();
  const [step, setStep] = useState(1);
  const [registration, setRegistration] = useState(null);
  const [loadingReg, setLoadingReg] = useState(false);
  const [direction, setDirection] = useState(1); // 1 = maju, -1 = mundur

  // Jika sudah login sebagai partner, muat draft dan lanjut dari langkah terakhir
  useEffect(() => {
    if (isLoading) return;
    if (user?.role === "customer") {
      navigate("/beranda", { replace: true });
      return;
    }
    if (user?.role !== "partner") return;

    let cancelled = false;
    Promise.resolve().then(async () => {
      if (cancelled) return;
      setLoadingReg(true);
      try {
        const reg = await getRegistrationRequest();
        if (cancelled) return;
        setRegistration(reg);
        if (reg.status === "pending" || reg.status === "approved") {
          navigate("/partner/status", { replace: true });
          return;
        }
        // rejected: lanjutkan wizard untuk "Perbaiki dan Ajukan Kembali"
        if (!reg.service_type?.id) {
          setStep(1);
        } else {
          // Langkah 2 adalah buat akun; mitra yang sudah login langsung lanjut minimal ke langkah 3
          setStep(Math.max(3, Math.min(7, reg.current_step ?? 3)));
        }
      } catch {
        // Biarkan wizard tetap berjalan di langkah 1 jika draft belum tersedia
      } finally {
        if (!cancelled) setLoadingReg(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user, isLoading, navigate]);

  const goNext = () => {
    setDirection(1);
    setStep((s) => Math.min(7, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    setDirection(-1);
    setStep((s) => {
      // Mitra yang sudah login tidak perlu kembali ke langkah 2 (buat akun)
      if (user?.role === "partner" && s === 3) return 1;
      return Math.max(1, s - 1);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateReg = (reg) => setRegistration(reg);

  const handleStep1 = async (payload) => {
    // Jika mitra sudah login (resume draft), simpan langsung ke server dan lompat ke langkah 3
    if (user?.role === "partner") {
      const updated = await saveStep1Request(payload);
      updateReg(updated);
      setDirection(1);
      setStep((s) => Math.max(3, updated.current_step ?? (s < 3 ? 3 : s)));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setRegistration((prev) => ({ ...prev, _pendingStep1: payload }));
    goNext();
  };

  const handleStep2 = async (reg) => {
    const pending = registration?._pendingStep1;
    updateReg(reg);
    setDirection(1);
    if (pending) {
      try {
        const updated = await saveStep1Request(pending);
        updateReg(updated);
      } catch {
        // Tidak fatal; step1 bisa dikirim ulang lewat backend saat step lain
      }
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStep3 = async (payload) => {
    const reg = await saveStep3Request(payload);
    updateReg(reg);
    goNext();
  };

  const handleStep4 = async (payload) => {
    const reg = await saveStep4Request(payload);
    updateReg(reg);
    goNext();
  };

  const handleStep5 = async (payload) => {
    const reg = await saveStep5Request(payload);
    updateReg(reg);
    goNext();
  };

  const handleFilesChange = (nextFiles, nextCounts) => {
    setRegistration((prev) => ({
      ...(prev ?? {}),
      files: nextFiles,
      file_counts: nextCounts,
    }));
  };

  const handleStep6 = async () => {
    try {
      const fresh = await getRegistrationRequest();
      if (fresh) updateReg(fresh);
    } catch {
      // Tetap lanjut menggunakan state registration yang sudah tersinkron dari Step6Files
    }
    goNext();
  };

  const handleSubmitSuccess = (reg) => {
    updateReg(reg);
    navigate("/partner/status", { replace: true });
  };

  if (isLoading || loadingReg) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent"
          aria-label="Memuat..."
        />
        <p className="mt-3 text-sm font-medium text-ink-500">
          Menyiapkan formulir pendaftaran...
        </p>
      </div>
    );
  }

  const variants = {
    enter: (dir) => ({ opacity: 0, x: dir > 0 ? 28 : -28 }),
    center: { opacity: 1, x: 0 },
    exit: (dir) => ({ opacity: 0, x: dir > 0 ? -28 : 28 }),
  };

  return (
    <div className="flex min-h-dvh flex-col bg-canvas sm:bg-surface">
      {/* Header sticky tanpa scroll horizontal */}
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-2xl px-4 py-3 sm:px-6">
          <div className="mb-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (step === 1) {
                  navigate(user?.role === "partner" ? "/partner/status" : -1);
                } else {
                  goBack();
                }
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-ink-900 transition-colors hover:bg-line active:scale-95"
              aria-label="Kembali"
            >
              <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                Daftar sebagai Mitra
              </p>
              <p className="truncate text-sm font-extrabold text-ink-900 sm:text-base">
                Langkah {step} dari 7
              </p>
            </div>

            <Link
              to="/"
              aria-label="Beranda QIW"
              className="shrink-0 transition-transform hover:scale-105 active:scale-95"
            >
              <QiwLogo className="h-10 w-10 shadow-sm" />
            </Link>
          </div>

          <StepIndicator currentStep={step} />
        </div>
      </header>

      {/* Konten langkah: edge-to-edge di mobile, elevated card terpusat di tablet/desktop */}
      <main className="flex-1 pb-12">
        <div className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-8">
          <div className="overflow-x-clip sm:rounded-3xl sm:border sm:border-line sm:bg-canvas sm:p-7 sm:shadow-sm">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
              >
                {step === 1 && (
                  <Step1ServiceType
                    registration={registration}
                    onNext={handleStep1}
                  />
                )}
                {step === 2 && <Step2Account onNext={handleStep2} />}
                {step === 3 && (
                  <Step3Identity
                    registration={registration}
                    onNext={handleStep3}
                    onBack={goBack}
                  />
                )}
                {step === 4 && (
                  <Step4Domicile
                    registration={registration}
                    onNext={handleStep4}
                    onBack={goBack}
                  />
                )}
                {step === 5 && (
                  <Step5Physical
                    registration={registration}
                    onNext={handleStep5}
                    onBack={goBack}
                  />
                )}
                {step === 6 && (
                  <Step6Files
                    registration={registration}
                    onFilesChange={handleFilesChange}
                    onNext={handleStep6}
                    onBack={goBack}
                  />
                )}
                {step === 7 && (
                  <Step7Review
                    registration={registration}
                    onBack={goBack}
                    onSubmitSuccess={handleSubmitSuccess}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}
