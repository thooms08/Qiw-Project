import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ChevronLeft,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import QiwLogo from "../components/ui/QiwLogo";
import HoverInputField from "../features/auth/components/HoverInputField";
import GoogleButton, {
  OrDivider,
} from "../features/auth/components/GoogleButton";
import { useAuth } from "../features/auth/AuthContext";
import { registerCustomerRequest } from "../features/auth/api";

const CUSTOMER_BENEFITS = [
  {
    icon: MapPin,
    title: "Cari mitra sesuai lokasi kamu",
    desc: "Temukan tenaga harian dan keahlian khusus terdekat secara real-time.",
  },
  {
    icon: Clock,
    title: "Estimasi biaya transparan di awal",
    desc: "Lihat perkiraan tarif per jam atau harian sebelum mulai berdiskusi.",
  },
  {
    icon: Wallet,
    title: "Pembayaran fleksibel tunai & transfer",
    desc: "Bayar nyaman langsung di tempat maupun lewat transfer atau e-wallet.",
  },
];

export default function RegisterCustomer() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const reduceMotion = useReducedMotion();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone_whatsapp: "",
    password: "",
    password_confirmation: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [shakeKey, setShakeKey] = useState(0);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setGeneralError("");
  };

  const validate = () => {
    const errors = {};
    if (!form.name.trim()) {
      errors.name = "Nama lengkap wajib diisi.";
    } else if (form.name.trim().length < 2) {
      errors.name = "Nama minimal 2 karakter.";
    }

    if (!form.email.trim()) {
      errors.email = "Email wajib diisi.";
    } else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errors.email = "Format email belum benar. Contoh: nama@email.com";
    }

    const rawPhone = form.phone_whatsapp.trim();
    if (rawPhone && !/^(\+?62|0|8)\d{8,14}$/.test(rawPhone)) {
      errors.phone_whatsapp =
        "Format nomor WhatsApp belum valid. Contoh: 081234567890";
    }

    if (!form.password) {
      errors.password = "Password wajib diisi.";
    } else if (form.password.length < 8) {
      errors.password = "Password minimal 8 karakter.";
    }

    if (!form.password_confirmation) {
      errors.password_confirmation = "Konfirmasi password wajib diisi.";
    } else if (form.password !== form.password_confirmation) {
      errors.password_confirmation = "Konfirmasi password belum sama.";
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError("");
    setFieldErrors({});

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setShakeKey((k) => k + 1);
      if (errors.name) nameRef.current?.focus();
      else if (errors.email) emailRef.current?.focus();
      else if (errors.phone_whatsapp) phoneRef.current?.focus();
      else if (errors.password) passwordRef.current?.focus();
      else if (errors.password_confirmation) confirmRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await registerCustomerRequest({
        name: form.name.trim(),
        email: form.email.trim(),
        phone_whatsapp: form.phone_whatsapp.trim() || null,
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      login(data.user, data.token);
      navigate("/beranda", { replace: true });
    } catch (err) {
      const status = err.response?.status;
      const serverErrors = err.response?.data?.errors;

      if (status === 422 && serverErrors) {
        const mapped = {};
        for (const [key, msgs] of Object.entries(serverErrors)) {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : msgs;
        }
        setFieldErrors(mapped);
        setShakeKey((k) => k + 1);
      } else if (status === 429) {
        setGeneralError(
          "Terlalu banyak percobaan pendaftaran. Tunggu sebentar lalu coba lagi.",
        );
      } else if (!err.response) {
        setGeneralError(
          "Tidak bisa terhubung ke server. Periksa koneksi internet kamu.",
        );
      } else {
        setGeneralError(
          "Terjadi kendala saat membuat akun. Coba lagi dalam beberapa saat.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-12">
      {/* Panel Brand Kiri (Desktop) & Header Mobile */}
      <aside className="relative overflow-hidden bg-brand px-5 pb-14 pt-6 text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-10 xl:px-16">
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
        </svg>

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate("/login")}
                aria-label="Kembali ke halaman masuk"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 active:scale-95 lg:hidden"
              >
                <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
              </button>
              <Link
                to="/login"
                className="flex items-center gap-2.5 text-white hover:text-white"
              >
                <QiwLogo className="h-10 w-10 shadow-sm" showBorder={false} />
                <div>
                  <span className="block text-lg font-extrabold leading-none tracking-tight">
                    QIW
                  </span>
                  <span className="text-xs font-medium text-white/80">
                    qiw.biz.id
                  </span>
                </div>
              </Link>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              <ShieldCheck
                size={14}
                strokeWidth={2}
                className="text-accent"
                aria-hidden="true"
              />
              Daftar gratis
            </span>
          </div>

          <div className="mt-6 lg:mt-10">
            <h1
              className="font-extrabold tracking-tight"
              style={{
                fontSize: "clamp(1.6rem, 3vw, 2.35rem)",
                lineHeight: 1.15,
              }}
            >
              Buat akun Customer{" "}
              <span className="mt-1 block text-accent">
                dalam hitungan detik
              </span>
            </h1>
            <p className="mt-3 hidden max-w-md text-sm leading-relaxed text-white/85 lg:block">
              Mulai temukan tenaga harian terpercaya di dekat lokasimu dengan
              estimasi biaya jelas dan chat langsung di aplikasi.
            </p>
          </div>
        </div>

        <ul className="relative mt-8 hidden max-w-md flex-col divide-y divide-white/15 border-y border-white/15 lg:flex">
          {CUSTOMER_BENEFITS.map((item, idx) => (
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
                <p className="mt-0.5 text-xs leading-relaxed text-white/80">
                  {item.desc}
                </p>
              </div>
            </motion.li>
          ))}
        </ul>

        <div className="relative mt-8 hidden items-center justify-between border-t border-white/15 pt-5 text-xs font-medium text-white/85 lg:flex">
          <span>Sudah punya akun QIW?</span>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 font-bold text-white transition-colors hover:bg-white/25"
          >
            <span>Masuk di sini</span>
            <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </aside>

      {/* Panel Form Registrasi Customer */}
      <main className="relative flex flex-1 flex-col justify-center lg:col-span-6 lg:px-10 lg:py-10">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
          className="-mt-8 flex-1 rounded-t-3xl bg-canvas px-5 pb-10 pt-7 shadow-sm sm:mx-auto sm:w-full sm:max-w-md sm:flex-none sm:rounded-3xl sm:p-8 sm:shadow-float lg:mt-0"
        >
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-900">
              Daftar akun Customer
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Lengkapi data singkat di bawah untuk mulai mencari layanan.
            </p>
          </div>

          <AnimatePresence>
            {generalError && (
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
            className="mt-5 flex flex-col gap-4"
          >
            <HoverInputField
              ref={nameRef}
              id="name"
              name="name"
              type="text"
              label="Nama lengkap"
              autoComplete="name"
              placeholder="Contoh: Budi Santoso"
              icon={User}
              value={form.name}
              focused={focusedField === "name"}
              error={fieldErrors.name}
              onFocus={() => setFocusedField("name")}
              onBlur={() => setFocusedField((p) => (p === "name" ? null : p))}
              onChange={handleChange}
            />

            <HoverInputField
              ref={emailRef}
              id="email"
              name="email"
              type="email"
              label="Email"
              autoComplete="email"
              placeholder="nama@email.com"
              icon={Mail}
              value={form.email}
              focused={focusedField === "email"}
              error={fieldErrors.email}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField((p) => (p === "email" ? null : p))}
              onChange={handleChange}
            />

            <HoverInputField
              ref={phoneRef}
              id="phone_whatsapp"
              name="phone_whatsapp"
              type="tel"
              inputMode="tel"
              label="Nomor WhatsApp (opsional)"
              placeholder="081234567890"
              hint="Membantu mitra menghubungi kamu saat koordinasi layanan."
              icon={Phone}
              value={form.phone_whatsapp}
              focused={focusedField === "phone_whatsapp"}
              error={fieldErrors.phone_whatsapp}
              onFocus={() => setFocusedField("phone_whatsapp")}
              onBlur={() =>
                setFocusedField((p) => (p === "phone_whatsapp" ? null : p))
              }
              onChange={handleChange}
            />

            <HoverInputField
              ref={passwordRef}
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              icon={Lock}
              value={form.password}
              focused={focusedField === "password"}
              error={fieldErrors.password}
              onFocus={() => setFocusedField("password")}
              onBlur={() =>
                setFocusedField((p) => (p === "password" ? null : p))
              }
              onChange={handleChange}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Lihat password"
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-full text-ink-500 transition-colors hover:bg-surface hover:text-ink-900 active:scale-90"
                >
                  {showPassword ? (
                    <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              }
            />

            <HoverInputField
              ref={confirmRef}
              id="password_confirmation"
              name="password_confirmation"
              type={showConfirm ? "text" : "password"}
              label="Konfirmasi password"
              autoComplete="new-password"
              placeholder="Ulangi password"
              icon={Lock}
              value={form.password_confirmation}
              focused={focusedField === "password_confirmation"}
              error={fieldErrors.password_confirmation}
              onFocus={() => setFocusedField("password_confirmation")}
              onBlur={() =>
                setFocusedField((p) =>
                  p === "password_confirmation" ? null : p,
                )
              }
              onChange={handleChange}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={
                    showConfirm
                      ? "Sembunyikan konfirmasi password"
                      : "Lihat konfirmasi password"
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-full text-ink-500 transition-colors hover:bg-surface hover:text-ink-900 active:scale-90"
                >
                  {showConfirm ? (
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
              className="mt-1"
            >
              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={isSubmitting}
                className="shadow-sm transition-shadow hover:shadow-float"
              >
                Buat akun Customer
              </Button>
            </motion.div>
          </motion.form>

          <OrDivider />
          <GoogleButton label="Daftar dengan Google" />
          {/* Tautan masuk & daftar mitra */}
          <div className="mt-6 flex flex-col gap-2.5 border-t border-line pt-5">
            <Link
              to="/login"
              className="group flex min-h-[44px] items-center justify-between rounded-2xl border border-line bg-canvas px-4 py-2.5 text-sm font-semibold text-ink-900 transition-all hover:-translate-y-0.5 hover:border-link/40 hover:bg-link-light/40 hover:text-link-dark active:scale-[0.98]"
            >
              <span>
                Sudah punya akun?{" "}
                <span className="font-bold text-link">Masuk di sini</span>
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
