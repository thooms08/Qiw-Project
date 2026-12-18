import { useState } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { setPasswordRequest, updatePasswordRequest } from "../api";
import Alert from "../../../components/ui/Alert";

function strength(pwd) {
  let s = 0;
  if (pwd.length >= 8) s++;
  if (/[A-Z]/.test(pwd)) s++;
  if (/[0-9]/.test(pwd)) s++;
  if (/[^A-Za-z0-9]/.test(pwd)) s++;
  return s; // 0-4
}

const STRENGTH_LABEL = ["", "Lemah", "Cukup", "Kuat", "Sangat kuat"];
const STRENGTH_COLOR = ["", "bg-brand", "bg-accent", "bg-link", "bg-success"];

function PasswordInput({
  id,
  label,
  value,
  onChange,
  error,
  visible,
  onToggle,
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-ink-700">
        {label}{" "}
        <span className="text-brand" aria-hidden="true">
          *
        </span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          className={[
            "h-12 w-full rounded-btn border px-4 pr-11 text-base text-ink-900 transition-colors focus:outline-none focus:ring-2 focus:ring-link",
            error ? "border-danger" : "border-line bg-canvas focus:border-link",
          ].join(" ")}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-500 hover:text-ink-700"
          aria-label={visible ? "Sembunyikan" : "Tampilkan"}
        >
          {visible ? (
            <EyeOff size={18} strokeWidth={1.75} />
          ) : (
            <Eye size={18} strokeWidth={1.75} />
          )}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default function PasswordForm({ onSuccess, mode = "change" }) {
  const isSet = mode === "set";
  const [form, setForm] = useState({
    current_password: "",
    password: "",
    password_confirmation: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [saving, setSaving] = useState(false);
  const [show, setShow] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const change = (field) => (e) => {
    setForm((p) => ({ ...p, [field]: e.target.value }));
    setFieldErrors((p) => ({ ...p, [field]: undefined }));
    setGeneralError("");
  };

  const toggleShow = (key) => setShow((p) => ({ ...p, [key]: !p[key] }));

  const pwd = form.password;
  const str = strength(pwd);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError("");
    setFieldErrors({});

    const errors = {};
    if (!isSet && !form.current_password)
      errors.current_password = "Masukkan password saat ini.";
    if (!form.password) errors.password = "Masukkan password baru.";
    else if (form.password.length < 8)
      errors.password = "Password baru minimal 8 karakter.";
    if (form.password !== form.password_confirmation)
      errors.password_confirmation = "Konfirmasi password belum sama.";
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const { message } = isSet
        ? await setPasswordRequest({
            password: form.password,
            password_confirmation: form.password_confirmation,
          })
        : await updatePasswordRequest(form);
      setForm({
        current_password: "",
        password: "",
        password_confirmation: "",
      });
      onSuccess?.(message);
    } catch (err) {
      const status = err.response?.status;
      const serverErrors = err.response?.data?.errors;
      if (status === 422 && serverErrors) {
        const mapped = {};
        for (const [k, v] of Object.entries(serverErrors)) {
          mapped[k] = Array.isArray(v) ? v[0] : v;
        }
        setFieldErrors(mapped);
      } else if (status === 429) {
        setGeneralError("Terlalu banyak percobaan. Tunggu beberapa menit.");
      } else {
        setGeneralError(
          err.response?.data?.message ?? "Terjadi kendala. Coba lagi.",
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {generalError && <Alert variant="error">{generalError}</Alert>}

      {!isSet && (
        <PasswordInput
          id="cur-pwd"
          label="Password saat ini"
          value={form.current_password}
          onChange={change("current_password")}
          error={fieldErrors.current_password}
          visible={show.current}
          onToggle={() => toggleShow("current")}
        />
      )}

      <PasswordInput
        id="new-pwd"
        label="Password baru"
        value={form.password}
        onChange={change("password")}
        error={fieldErrors.password}
        visible={show.new}
        onToggle={() => toggleShow("new")}
      />

      {/* Indikator kekuatan */}
      {pwd && (
        <div className="flex flex-col gap-1">
          <div className="flex gap-1">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors ${i <= str ? STRENGTH_COLOR[str] : "bg-line"}`}
              />
            ))}
          </div>
          <p
            className={`text-xs font-semibold ${str <= 1 ? "text-brand" : str === 2 ? "text-accent-dark" : str === 3 ? "text-link" : "text-success"}`}
          >
            {STRENGTH_LABEL[str]}
          </p>
        </div>
      )}

      <PasswordInput
        id="confirm-pwd"
        label="Konfirmasi password baru"
        value={form.password_confirmation}
        onChange={change("password_confirmation")}
        error={fieldErrors.password_confirmation}
        visible={show.confirm}
        onToggle={() => toggleShow("confirm")}
      />

      <div className="flex items-center gap-2 rounded-btn bg-link-light px-3 py-2.5 text-xs font-medium text-link-dark">
        <ShieldCheck size={15} strokeWidth={2} aria-hidden="true" />
        {isSet
          ? "Setelah dibuat, kamu bisa masuk dengan Google maupun email dan password."
          : "Setelah berhasil, semua sesi di perangkat lain akan diakhiri."}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95 disabled:opacity-50 self-start"
      >
        {saving ? "Menyimpan..." : isSet ? "Buat password" : "Ubah password"}
      </button>
    </form>
  );
}
