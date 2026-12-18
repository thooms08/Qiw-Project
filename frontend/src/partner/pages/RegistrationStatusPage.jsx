import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  Check,
  CheckCircle,
  Clock,
  FileEdit,
  History,
  LogOut,
  XCircle,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import QiwLogo from "../../components/ui/QiwLogo";
import { getRegistrationRequest } from "../../features/register/api";

const STEP_LABELS = [
  { step: 1, label: "Pilih jenis pekerjaan" },
  { step: 2, label: "Akun Mitra aktif" },
  { step: 3, label: "Identitas & alamat KTP" },
  { step: 4, label: "Alamat domisili" },
  { step: 5, label: "Data fisik & keahlian" },
  { step: 6, label: "Unggah berkas wajib" },
  { step: 7, label: "Tinjau & kirim" },
];

const STATUS_CONFIG = {
  draft: {
    icon: FileEdit,
    iconBg: "bg-link-light text-link",
    badgeClass: "bg-link-light text-link-dark",
    badgeText: "Draft tersimpan",
    title: "Lanjutkan pendaftaran Mitra",
    message:
      "Selesaikan langkah yang tersisa agar akunmu bisa diverifikasi dan mulai menerima pesanan.",
  },
  pending: {
    icon: Clock,
    iconBg: "bg-accent-light text-accent-dark",
    badgeClass: "bg-accent-light text-accent-dark",
    badgeText: "Dalam peninjauan",
    title: "Menunggu verifikasi admin",
    message:
      "Pendaftaranmu sedang diperiksa tim QIW. Layananmu bisa langsung aktif setelah disetujui.",
  },
  approved: {
    icon: CheckCircle,
    iconBg: "bg-success/10 text-success",
    badgeClass: "bg-success/10 text-success",
    badgeText: "Terverifikasi",
    title: "Akun Mitra sudah aktif",
    message:
      "Selamat! Kamu sekarang dapat memasang layanan dan menerima pesanan pelanggan.",
  },
  rejected: {
    icon: XCircle,
    iconBg: "bg-brand-light text-danger",
    badgeClass: "bg-brand-light text-danger",
    badgeText: "Perlu perbaikan",
    title: "Pendaftaran perlu diperbaiki",
    message:
      "Periksa catatan dari tim verifikasi di bawah, lalu perbarui datamu dan kirim ulang.",
  },
};

export default function RegistrationStatusPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [registration, setRegistration] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRegistrationRequest()
      .then(setRegistration)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const status = registration?.status ?? "draft";
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const Icon = cfg.icon;

  const hasServiceType = Boolean(registration?.service_type?.id);
  const resumeStep = !hasServiceType
    ? 1
    : Math.max(3, Math.min(7, registration?.current_step ?? 3));

  const completedCount = STEP_LABELS.filter((item) => {
    if (item.step === 1) return hasServiceType;
    if (item.step === 2) return true;
    return item.step < resumeStep;
  }).length;
  const progressPct = Math.round((completedCount / STEP_LABELS.length) * 100);

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent"
          aria-label="Memuat..."
        />
        <p className="mt-3 text-sm font-medium text-ink-500">
          Memuat status pendaftaran...
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas sm:bg-surface">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-line bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-ink-900 hover:text-ink-900"
          >
            <QiwLogo className="h-10 w-10 shadow-sm" />
            <div>
              <span className="block text-sm font-extrabold leading-none text-ink-900">
                Mitra QIW
              </span>
              <span className="mt-0.5 block text-xs text-ink-500">
                Pendaftaran Mitra
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {user && (
              <div className="min-w-0 text-right">
                <p className="truncate text-xs font-bold text-ink-900">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-ink-500">
                  {user.email}
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-5 pb-10 sm:px-6 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          className="mx-auto w-full max-w-lg sm:rounded-3xl sm:border sm:border-line sm:bg-canvas sm:p-7 sm:shadow-sm"
        >
          {/* Header status datar & ringkas tanpa kotak bersarang */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${cfg.iconBg}`}
              >
                <Icon size={22} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${cfg.badgeClass}`}
              >
                {cfg.badgeText}
              </span>
            </div>

            {(status === "draft" || status === "rejected") && (
              <span className="text-xs font-bold text-ink-500">
                {completedCount}/{STEP_LABELS.length} selesai
              </span>
            )}
          </div>

          <div className="mt-4">
            <h1 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
              {cfg.title}
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-ink-500">
              {cfg.message}
            </p>
          </div>

          {/* Alasan penolakan */}
          {status === "rejected" && registration?.rejection_reason && (
            <div className="mt-4 rounded-2xl border border-danger/20 bg-brand-light p-3.5">
              <p className="text-xs font-bold uppercase tracking-wide text-danger">
                Catatan admin
              </p>
              <p className="mt-1 text-sm text-ink-900">
                {registration.rejection_reason}
              </p>
            </div>
          )}

          {/* Riwayat penolakan sebelumnya */}
          {status === "rejected" &&
            registration?.rejection_history?.length > 0 && (
              <div className="mt-3 rounded-2xl bg-surface p-3.5">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-500">
                  Riwayat penolakan sebelumnya (
                  {registration.rejection_history.length}x)
                </p>
                <ul className="mt-2 space-y-1.5">
                  {registration.rejection_history.map((item, i) => (
                    <li key={i} className="text-xs text-ink-600">
                      <span className="font-semibold">{i + 1}.</span>{" "}
                      {item.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {/* Perkiraan waktu verifikasi (hanya untuk pending) */}
          {status === "pending" && registration?.verification && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-accent-light p-4">
              <Clock
                size={18}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-accent-dark"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-accent-dark">
                  Perkiraan waktu verifikasi
                </p>
                <p className="text-sm text-ink-700">
                  {registration.verification.min_days ===
                  registration.verification.max_days
                    ? `${registration.verification.min_days} hari kerja`
                    : `${registration.verification.min_days} sampai ${registration.verification.max_days} hari kerja`}{" "}
                  setelah pendaftaran dikirim.
                </p>
              </div>
            </div>
          )}

          {/* Timeline progres langkah langsung di atas canvas tanpa border bertumpuk */}
          {(status === "draft" || status === "rejected") && (
            <div className="mt-5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-300"
                  style={{ width: `${Math.max(12, progressPct)}%` }}
                />
              </div>

              <ol className="mt-4 divide-y divide-line border-y border-line">
                {STEP_LABELS.map((item) => {
                  const isDone =
                    item.step === 2 ||
                    (item.step === 1
                      ? hasServiceType && resumeStep > 1
                      : item.step < resumeStep);
                  const isCurrent = item.step === resumeStep;

                  return (
                    <li
                      key={item.step}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={[
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                            isDone
                              ? "bg-success text-white"
                              : isCurrent
                                ? "bg-brand text-white ring-4 ring-brand-light"
                                : "bg-surface text-ink-500",
                          ].join(" ")}
                        >
                          {isDone ? (
                            <Check
                              size={12}
                              strokeWidth={2.75}
                              aria-hidden="true"
                            />
                          ) : (
                            item.step
                          )}
                        </span>
                        <span
                          className={[
                            "truncate",
                            isCurrent
                              ? "font-bold text-ink-900"
                              : isDone
                                ? "font-medium text-ink-700"
                                : "text-ink-500",
                          ].join(" ")}
                        >
                          {item.label}
                        </span>
                      </div>

                      {isCurrent && (
                        <span className="shrink-0 rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-bold text-brand">
                          Berikutnya
                        </span>
                      )}
                      {isDone && (
                        <span className="shrink-0 text-xs font-semibold text-success">
                          Selesai
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Ringkasan pendaftaran untuk pending/approved/rejected */}
          {registration && registration.status !== "draft" && (
            <dl className="mt-5 divide-y divide-line border-y border-line">
              <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <dt className="text-ink-500">Nama</dt>
                <dd className="text-right font-semibold text-ink-900">
                  {registration.full_name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <dt className="text-ink-500">NIK</dt>
                <dd className="text-right font-semibold text-ink-900">
                  {registration.nik_masked ?? "****"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <dt className="text-ink-500">Jenis pekerjaan</dt>
                <dd className="text-right font-semibold text-ink-900">
                  {registration.service_type?.name ?? "-"}
                </dd>
              </div>
              {registration.submitted_at && (
                <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <dt className="text-ink-500">Tanggal kirim</dt>
                  <dd className="text-right font-semibold text-ink-900">
                    {new Date(registration.submitted_at).toLocaleDateString(
                      "id-ID",
                      {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      },
                    )}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {/* Aksi */}
          <div className="mt-6 flex flex-col gap-2.5">
            {(status === "draft" || status === "rejected") && (
              <button
                type="button"
                onClick={() => navigate("/daftar-mitra")}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-brand text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98]"
              >
                <span>Lanjutkan pendaftaran</span>
                <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            {status === "approved" && (
              <button
                type="button"
                onClick={() => navigate("/partner")}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-brand text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98]"
              >
                <span>Buka dasbor Mitra</span>
                <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-btn text-sm font-semibold text-ink-500 transition-colors hover:bg-surface hover:text-ink-900 active:scale-[0.98]"
            >
              <LogOut size={16} strokeWidth={1.85} aria-hidden="true" />
              <span>Keluar dari akun</span>
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
