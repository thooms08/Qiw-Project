import { useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import Input from "../../../components/ui/Input";
import Alert from "../../../components/ui/Alert";
import { registerPartnerRequest } from "../api";
import { useAuth } from "../../auth/AuthContext";
import { focusFirstInvalidField, mapValidationErrors } from "../../../lib/form";

export default function Step2Account({ onNext }) {
  const { login } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef(null);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
    setFieldErrors((p) => ({ ...p, [name]: undefined }));
    setGeneralError("");
  };

  const validate = () => {
    const errs = {};
    if (!form.email.trim()) errs.email = "Email wajib diisi.";
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
      errs.email = "Format email belum benar.";
    if (!form.password) errs.password = "Password wajib diisi.";
    else if (form.password.length < 8)
      errs.password = "Password minimal 8 karakter.";
    if (form.password !== form.password_confirmation)
      errs.password_confirmation = "Konfirmasi password belum sama.";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      focusFirstInvalidField(formRef);
      return;
    }

    setSubmitting(true);
    try {
      const data = await registerPartnerRequest({
        name: form.name.trim() || undefined,
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      login(data.user, data.token);
      onNext(data.registration);
    } catch (err) {
      const status = err.response?.status;
      const mapped = status === 422 ? mapValidationErrors(err) : null;
      if (mapped) {
        setFieldErrors(mapped);
        focusFirstInvalidField(formRef);
      } else if (!err.response) {
        setGeneralError(
          "Tidak bisa terhubung ke server. Periksa koneksi internet kamu.",
        );
      } else if (status === 429) {
        setGeneralError(
          "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.",
        );
      } else {
        setGeneralError(
          "Terjadi kendala saat membuat akun. Coba lagi dalam beberapa saat.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-5 sm:gap-6"
    >
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          Buat akun Mitra
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Email dan password ini dipakai untuk masuk ke akun Mitra QIW.
        </p>
      </div>

      {generalError && <Alert variant="error">{generalError}</Alert>}

      <div className="flex flex-col gap-4">
        <Input
          id="name"
          name="name"
          label="Nama tampilan (opsional)"
          placeholder="Contoh: Joko Servis AC"
          value={form.name}
          onChange={change}
          error={fieldErrors.name}
        />
        <Input
          id="email"
          name="email"
          type="email"
          label="Email"
          placeholder="nama@email.com"
          required
          autoComplete="email"
          value={form.email}
          onChange={change}
          error={fieldErrors.email}
        />
        <div className="flex flex-col gap-1">
          <label
            htmlFor="password"
            className="text-sm font-semibold text-ink-700"
          >
            Password{" "}
            <span className="text-brand" aria-hidden="true">
              *
            </span>
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              required
              value={form.password}
              onChange={change}
              className={[
                "h-12 w-full rounded-btn border px-4 pr-12 text-base text-ink-900 transition-colors",
                "focus:outline-none focus:ring-2 focus:ring-link",
                fieldErrors.password
                  ? "border-danger"
                  : "border-line focus:border-link",
              ].join(" ")}
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-surface hover:text-ink-700"
              aria-label={
                showPass ? "Sembunyikan password" : "Tampilkan password"
              }
            >
              {showPass ? (
                <EyeOff size={18} strokeWidth={1.75} />
              ) : (
                <Eye size={18} strokeWidth={1.75} />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p className="text-sm text-danger">{fieldErrors.password}</p>
          ) : (
            <p className="text-xs text-ink-500">
              Minimal 8 karakter dengan kombinasi huruf dan angka.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="password_confirmation"
            className="text-sm font-semibold text-ink-700"
          >
            Konfirmasi password{" "}
            <span className="text-brand" aria-hidden="true">
              *
            </span>
          </label>
          <div className="relative">
            <input
              id="password_confirmation"
              name="password_confirmation"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Ulangi password"
              required
              value={form.password_confirmation}
              onChange={change}
              className={[
                "h-12 w-full rounded-btn border px-4 pr-12 text-base text-ink-900 transition-colors",
                "focus:outline-none focus:ring-2 focus:ring-link",
                fieldErrors.password_confirmation
                  ? "border-danger"
                  : "border-line focus:border-link",
              ].join(" ")}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-surface hover:text-ink-700"
              aria-label={
                showConfirm
                  ? "Sembunyikan konfirmasi password"
                  : "Tampilkan konfirmasi password"
              }
            >
              {showConfirm ? (
                <EyeOff size={18} strokeWidth={1.75} />
              ) : (
                <Eye size={18} strokeWidth={1.75} />
              )}
            </button>
          </div>
          {fieldErrors.password_confirmation && (
            <p className="text-sm text-danger">
              {fieldErrors.password_confirmation}
            </p>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-brand text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
      >
        <span>{submitting ? "Membuat akun..." : "Buat akun dan lanjut"}</span>
        {!submitting && (
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
        )}
      </button>
    </form>
  );
}
