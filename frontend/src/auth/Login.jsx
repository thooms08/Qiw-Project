import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Banknote,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import QiwLogo from "../components/ui/QiwLogo";
import TypewriterText from "../components/ui/TypewriterText";
import HoverInputField from "../features/auth/components/HoverInputField";
import GoogleButton, {
  OrDivider,
} from "../features/auth/components/GoogleButton";
import { useAuth } from "../features/auth/AuthContext";
import { loginRequest } from "../features/auth/api";
import { useLoginThrottle } from "../features/auth/useLoginThrottle";

const TYPING_WORDS = [
  "Tukang Bangunan",
  "Servis AC & Elektronik",
  "Tukang Urut & Pijat",
  "Jasa Rumah Tangga",
  "Supir Harian",
];

const FEATURE_POINTS = [
  {
    icon: MapPin,
    title: "Mitra terdekat secara real-time",
  },
  {
    icon: Banknote,
    title: "Estimasi tarif per jam atau harian",
  },
  {
    icon: Wallet,
    title: "Pembayaran tunai & non-tunai",
  },
];

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const reduceMotion = useReducedMotion();
  const { isLocked, secondsLeft, attemptsLeft, recordFailure, resetAttempts } =
    useLoginThrottle();

  const [form, setForm] = useState({ identifier: "", password: "" });
  const [remember, setRemember] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [credentialInvalid, setCredentialInvalid] = useState(false);
  const [generalError, setGeneralError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [shakeKey, setShakeKey] = useState(0);

  const identifierRef = useRef(null);
  const passwordRef = useRef(null);

  // Deteksi apakah input tampak seperti email (ada @)
  const looksLikeEmail = form.identifier.includes("@");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setCredentialInvalid(false);
    setGeneralError("");
  };

  const validateField = (name, value) => {
    if (name === "identifier") {
      const trimmed = value.trim();
      if (!trimmed) return "Email atau username wajib diisi.";
      if (
        trimmed.includes("@") &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
      ) {
        return "Format email belum benar. Contoh: nama@email.com";
      }
    }
    if (name === "password") {
      if (!value) return "Password wajib diisi.";
    }
    return undefined;
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setFocusedField((prev) => (prev === name ? null : prev));
    if (value) {
      const msg = validateField(name, value);
      if (msg) setFieldErrors((prev) => ({ ...prev, [name]: msg }));
    }
  };

  const triggerShake = () => setShakeKey((k) => k + 1);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError("");
    setFieldErrors({});
    setCredentialInvalid(false);

    if (isLocked) return;

    const errors = {};
    const identifierErr = validateField("identifier", form.identifier);
    const passwordErr = validateField("password", form.password);
    if (identifierErr) errors.identifier = identifierErr;
    if (passwordErr) errors.password = passwordErr;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.identifier && errors.password) {
        setGeneralError("Email/username dan password wajib diisi.");
      }
      triggerShake();
      if (errors.identifier) identifierRef.current?.focus();
      else if (errors.password) passwordRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await loginRequest({
        identifier: form.identifier.trim(),
        password: form.password,
        remember,
      });
      resetAttempts();
      login(data.user, data.token, data.expires_at);
      const target =
        data.user.role === "admin"
          ? "/admin"
          : data.user.role === "partner"
            ? "/partner"
            : "/beranda";
      navigate(target, { replace: true });
    } catch (err) {
      const status = err.response?.status;
      const serverErrors = err.response?.data?.errors;

      if (status === 422 && err.response?.data?.credential_error) {
        recordFailure();
        setCredentialInvalid(true);
        setGeneralError(
          err.response?.data?.message ||
            "Email/username atau password salah. Periksa kembali dan coba lagi.",
        );
        triggerShake();
        identifierRef.current?.focus();
      } else if (status === 422 && serverErrors) {
        const mapped = {};
        for (const [key, messages] of Object.entries(serverErrors)) {
          mapped[key] = Array.isArray(messages) ? messages[0] : messages;
        }
        setFieldErrors(mapped);
        triggerShake();
        if (mapped.identifier) identifierRef.current?.focus();
        else if (mapped.password) passwordRef.current?.focus();
      } else if (status === 429) {
        setGeneralError(
          err.response?.data?.message ||
            "Terlalu banyak percobaan masuk. Tunggu satu menit lalu coba lagi.",
        );
        triggerShake();
      } else if (status === 403) {
        setGeneralError(
          err.response?.data?.message ||
            "Akun kamu tidak dapat masuk saat ini.",
        );
      } else if (!err.response) {
        setGeneralError(
          "Tidak bisa terhubung ke server. Periksa koneksi internet kamu.",
        );
      } else {
        setGeneralError(
          "Terjadi kendala saat masuk. Coba lagi dalam beberapa saat.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-12">
      {/* Panel Brand Desktop (kiri) + Header Mobile */}
      <aside className="relative overflow-hidden bg-brand px-5 pb-14 pt-7 text-white lg:col-span-6 lg:flex lg:flex-col lg:px-12 lg:py-12 xl:px-16">
        {/* Motif geometris latar belakang yang bersih tanpa glow/gradient */}
        <svg
          className="pointer-events-none absolute -right-14 -top-14 h-72 w-72 select-none text-white opacity-[0.08] lg:h-[28rem] lg:w-[28rem]"
          viewBox="0 0 320 320"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="160"
            cy="160"
            r="146"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="160"
            cy="160"
            r="104"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="160"
            cy="160"
            r="62"
            stroke="currentColor"
            strokeWidth="22"
          />
          <rect
            x="24"
            y="236"
            width="84"
            height="14"
            rx="7"
            fill="currentColor"
          />
        </svg>

        <div className="relative">
          {/* Logo QIW */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <QiwLogo className="h-10 w-10 shadow-sm" showBorder={false} />
              <div>
                <span className="block text-lg font-extrabold leading-none tracking-tight">
                  QIW
                </span>
              </div>
            </div>
          </div>

          {/* Headline dengan efek typing dinamis */}
          <div className="mt-6 lg:mt-10">
            <h1
              className="font-extrabold tracking-tight"
              style={{
                fontSize: "clamp(1.65rem, 3.2vw, 2.5rem)",
                lineHeight: 1.15,
              }}
            >
              Satu platform untuk cari{" "}
              <span className="mt-1 block text-accent">
                <TypewriterText words={TYPING_WORDS} />
              </span>
            </h1>
          </div>
        </div>

        {/* Poin keunggulan ringkas & rapi tanpa kartu putih menumpuk (desktop) */}
        <ul className="relative mt-10 hidden max-w-md flex-col divide-y divide-white/15 border-y border-white/15 lg:flex">
          {FEATURE_POINTS.map((item, idx) => (
            <motion.li
              key={item.title}
              initial={reduceMotion ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              whileHover={reduceMotion ? undefined : { x: 4 }}
              transition={{
                delay: idx * 0.05,
                type: "spring",
                stiffness: 380,
                damping: 28,
              }}
              className="group flex items-center gap-3.5 rounded-xl px-2 py-3.5 transition-colors hover:bg-white/10"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-accent transition-transform duration-200 group-hover:scale-105">
                <item.icon size={18} strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">{item.title}</p>
              </div>
            </motion.li>
          ))}
        </ul>
      </aside>

      <main className="relative flex flex-1 flex-col justify-center lg:col-span-6 lg:px-10 lg:py-12">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
          className="-mt-8 flex-1 rounded-t-3xl bg-canvas px-5 pb-10 pt-7 shadow-sm sm:mx-auto sm:w-full sm:max-w-md sm:flex-none sm:rounded-3xl sm:p-8 sm:shadow-float lg:mt-0"
        >
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-900">
              Masuk ke akunmu
            </h2>
          </div>

          {/* Alert error umum */}
          <AnimatePresence>
            {generalError && !isLocked && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-5"
              >
                <Alert variant="error">{generalError}</Alert>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Banner lockout — muncul saat terkunci */}
          <AnimatePresence>
            {isLocked && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.2 }}
                className="mt-5 flex flex-col items-center gap-2 rounded-2xl bg-brand-light px-5 py-4 text-center"
                role="alert"
                aria-live="polite"
              >
                <p className="text-sm font-bold text-danger">
                  Terlalu banyak percobaan gagal
                </p>
                <p className="text-xs text-ink-700">
                  Kamu bisa mencoba lagi dalam
                </p>
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand text-xl font-extrabold tabular-nums text-white shadow-sm">
                  {secondsLeft}
                </div>
                <p className="text-xs text-ink-500">detik</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Peringatan sisa percobaan (muncul saat 1–2 percobaan tersisa, belum locked) */}
          <AnimatePresence>
            {!isLocked && attemptsLeft <= 2 && attemptsLeft > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-4 rounded-2xl bg-accent-light px-4 py-3 text-xs font-medium text-accent-dark"
                role="alert"
              >
                Peringatan: {attemptsLeft === 1 ? "Satu" : "Dua"} percobaan lagi
                sebelum login dikunci sementara.
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form dengan micro-shake saat error */}
          <motion.form
            key={shakeKey}
            animate={
              shakeKey > 0 && !reduceMotion
                ? { x: [0, -6, 6, -4, 4, 0] }
                : undefined
            }
            transition={{ duration: 0.32 }}
            onSubmit={handleSubmit}
            noValidate
            className="mt-6 flex flex-col gap-4"
          >
            {/* Input Email / Username — label berubah sesuai input */}
            <HoverInputField
              ref={identifierRef}
              id="identifier"
              name="identifier"
              type="text"
              label={looksLikeEmail ? "Email" : "Email atau Username"}
              autoComplete="username"
              placeholder="nama@email.com atau username"
              icon={Mail}
              value={form.identifier}
              focused={focusedField === "identifier"}
              error={fieldErrors.identifier}
              invalid={credentialInvalid}
              onFocus={() => setFocusedField("identifier")}
              onBlur={handleBlur}
              onChange={handleChange}
            />

            {/* Input Password hover-reactive + toggle lihat password */}
            <HoverInputField
              ref={passwordRef}
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              autoComplete="current-password"
              placeholder="Masukkan password kamu"
              icon={Lock}
              value={form.password}
              focused={focusedField === "password"}
              error={fieldErrors.password}
              invalid={credentialInvalid}
              onFocus={() => setFocusedField("password")}
              onBlur={handleBlur}
              onChange={handleChange}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Lihat password"
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full text-ink-500 transition-colors hover:bg-surface hover:text-ink-900 active:scale-90"
                >
                  {showPassword ? (
                    <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              }
            />

            <motion.div
              whileHover={reduceMotion ? undefined : { y: -1 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              className="mt-2"
            >
              {/* Checkbox ingat saya */}
              <label className="mb-3 flex cursor-pointer items-center gap-3">
                <div className="relative flex shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    id="remember"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-5 w-5 cursor-pointer rounded accent-brand"
                  />
                </div>
                <div>
                  <span className="text-sm font-semibold text-ink-900">
                    Ingat saya
                  </span>
                </div>
              </label>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={isSubmitting}
                disabled={isLocked || isSubmitting}
                className="shadow-sm transition-shadow hover:shadow-float"
              >
                {isLocked ? `Tunggu ${secondsLeft} detik...` : "Masuk sekarang"}
              </Button>
            </motion.div>
          </motion.form>

          <OrDivider />
          <GoogleButton />
          {/* Tautan daftar */}
          <div className="mt-6 flex flex-col gap-2.5 border-t border-line pt-5">
            <Link
              to="/daftar"
              className="group flex min-h-[44px] items-center justify-between rounded-2xl border border-line bg-canvas px-4 py-2.5 text-sm font-semibold text-ink-900 transition-all hover:-translate-y-0.5 hover:border-link/40 hover:bg-link-light/40 hover:text-link-dark active:scale-[0.98]"
            >
              <span>
                Belum punya akun?{" "}
                <span className="font-bold text-link">
                  Daftar sebagai Customer
                </span>
              </span>
              <ArrowRight
                size={16}
                strokeWidth={2}
                className="shrink-0 text-link transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <Link
              to="/daftar-mitra"
              className="group flex min-h-[44px] items-center justify-between rounded-2xl bg-surface px-4 py-2.5 text-sm font-semibold text-ink-900 transition-all hover:-translate-y-0.5 hover:bg-link-light hover:text-link-dark active:scale-[0.98]"
            >
              <span>
                Ingin menawarkan jasa?{" "}
                <span className="font-bold text-link">
                  Daftar sebagai Mitra
                </span>
              </span>
              <ArrowRight
                size={16}
                strokeWidth={2}
                className="shrink-0 text-link transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
