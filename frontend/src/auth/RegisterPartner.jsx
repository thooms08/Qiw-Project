import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import StepIndicator from '../features/register/components/StepIndicator';
import Step1ServiceType from '../features/register/steps/Step1ServiceType';
import Step2Account from '../features/register/steps/Step2Account';
import Step3Identity from '../features/register/steps/Step3Identity';
import Step4Domicile from '../features/register/steps/Step4Domicile';
import Step5Physical from '../features/register/steps/Step5Physical';
import Step6Files from '../features/register/steps/Step6Files';
import Step7Review from '../features/register/steps/Step7Review';
import {
  getRegistrationRequest,
  saveStep1Request,
  saveStep3Request,
  saveStep4Request,
  saveStep5Request,
} from '../features/register/api';
import { useAuth } from '../features/auth/AuthContext';

/**
 * Halaman register Mitra wizard (7 langkah, publik).
 * - Pengguna belum login mulai dari langkah 1-2.
 * - Setelah langkah 2 (buat akun), token disimpan dan wizard melanjutkan.
 * - Data tersimpan ke server per langkah (draft) → bisa resume.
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
    if (user?.role === 'customer') {
      navigate('/', { replace: true });
      return;
    }
    if (user?.role === 'partner') {
      setLoadingReg(true);
      getRegistrationRequest()
        .then((reg) => {
          setRegistration(reg);
          if (reg.status === 'pending' || reg.status === 'approved') {
            navigate('/partner/status', { replace: true });
            return;
          }
          setStep(Math.max(1, Math.min(7, reg.current_step ?? 1)));
        })
        .catch(() => {})
        .finally(() => setLoadingReg(false));
    }
  }, [user, isLoading, navigate]);

  const goNext = () => { setDirection(1); setStep((s) => Math.min(7, s + 1)); };
  const goBack = () => { setDirection(-1); setStep((s) => Math.max(1, s - 1)); };

  const updateReg = (reg) => setRegistration(reg);

  // Handler per langkah
  const handleStep1 = (payload) => {
    // Langkah 1 disimpan di state lokal dulu (user belum punya akun).
    // Akan dikirim ke server setelah akun dibuat di langkah 2.
    setRegistration((prev) => ({ ...prev, _pendingStep1: payload }));
    goNext();
  };

  const handleStep2 = async (reg) => {
    // Akun dibuat di dalam Step2Account; menerima registration dari respons.
    // Jika ada payload step1 yang tertunda, kirim sekarang (user sudah login).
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

  // Langkah 6 tidak butuh save terpisah (upload sudah AJAX per file)
  const handleStep6 = async () => {
    goNext();
  };

  const handleSubmitSuccess = (reg) => {
    updateReg(reg);
    navigate('/partner/status', { replace: true });
  };

  if (isLoading || loadingReg) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" aria-label="Memuat..." />
      </div>
    );
  }

  const variants = {
    enter: (dir) => ({ opacity: 0, x: dir > 0 ? 40 : -40 }),
    center: { opacity: 1, x: 0 },
    exit: (dir) => ({ opacity: 0, x: dir > 0 ? -40 : 40 }),
  };

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-line bg-canvas/80 backdrop-blur-md">
        <div className="mx-auto max-w-lg px-4 py-3">
          <div className="mb-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => step === 1 ? navigate('/login') : goBack()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 hover:bg-line active:scale-95"
              aria-label="Kembali"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Daftar sebagai Mitra</p>
              <p className="text-sm font-bold text-ink-900">Langkah {step} dari 7</p>
            </div>
            <span className="ml-auto flex h-9 w-9 items-center justify-center rounded-btn bg-brand text-base font-extrabold text-white">
              Q
            </span>
          </div>
          <StepIndicator currentStep={step} />
        </div>
      </header>

      {/* Konten langkah */}
      <main className="flex-1 pb-12">
        <div className="mx-auto max-w-lg px-4 py-6">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            >
              {step === 1 && (
                <Step1ServiceType
                  registration={registration}
                  onNext={handleStep1}
                />
              )}
              {step === 2 && (
                <Step2Account
                  onNext={handleStep2}
                />
              )}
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
                  onNext={handleStep6}
                  onBack={goBack}
                />
              )}
              {step === 7 && (
                <Step7Review
                  registration={registration}
                  onNext={goNext}
                  onBack={goBack}
                  onSubmitSuccess={handleSubmitSuccess}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
