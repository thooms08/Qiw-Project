import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import {
  approveRegistrationRequest,
  getAdminRegistrationDetailRequest,
  rejectRegistrationRequest,
} from "../api";
import AdminMediaViewer from "../components/AdminMediaViewer";
import AdminStatusBadge from "../components/AdminStatusBadge";
import ConfirmActionDialog from "../components/ConfirmActionDialog";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatWibDateTime } from "../../../lib/format";

const FILE_GROUPS = [
  { key: "ktp", title: "Foto KTP" },
  { key: "selfie", title: "Foto Wajah (Selfie)" },
  { key: "proof_photo", title: "Foto Bukti Pekerjaan" },
  { key: "proof_video", title: "Video Bukti Pekerjaan" },
  { key: "certificate", title: "Sertifikasi Keahlian" },
];

function formatAddress(addr) {
  if (!addr) return "-";
  return (
    [
      addr.address_detail,
      addr.village_name,
      addr.district_name,
      addr.regency_name,
      addr.province_name,
      addr.postal_code,
    ]
      .filter(Boolean)
      .join(", ") || "-"
  );
}

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export default function AdminRegistrationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [reg, setReg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminRegistrationDetailRequest(id)
      .then(setReg)
      .catch(() =>
        setError("Detail pendaftaran tidak ditemukan atau gagal dimuat."),
      )
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async () => {
    setSubmitting(true);
    setActionError("");
    try {
      const res = await approveRegistrationRequest(id);
      setApproveOpen(false);
      setToast(res.message ?? "Pendaftaran Mitra disetujui.");
      load();
    } catch (err) {
      setActionError(
        err.response?.data?.message ?? "Gagal menyetujui pendaftaran.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (reason) => {
    setSubmitting(true);
    setActionError("");
    try {
      const res = await rejectRegistrationRequest(id, reason);
      setRejectOpen(false);
      setToast(res.message ?? "Pendaftaran Mitra ditolak.");
      load();
    } catch (err) {
      const serverMsg =
        err.response?.data?.errors?.reason?.[0] ??
        err.response?.data?.message ??
        "Gagal menolak pendaftaran.";
      setActionError(serverMsg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <div className="h-8 w-48 animate-pulse rounded-btn bg-canvas" />
        <div className="h-48 animate-pulse rounded-2xl bg-canvas" />
        <div className="h-64 animate-pulse rounded-2xl bg-canvas" />
      </div>
    );
  }

  if (error || !reg) {
    return (
      <div className="flex flex-col gap-4">
        <Button
          variant="ghost"
          onClick={() => navigate("/admin/verifikasi-mitra")}
          className="self-start px-0"
        >
          <ArrowLeft size={18} /> Kembali ke daftar
        </Button>
        <Alert variant="error">{error || "Data tidak tersedia."}</Alert>
      </div>
    );
  }

  const isPending = reg.status === "pending";

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/admin/verifikasi-mitra")}
            aria-label="Kembali ke daftar pendaftaran"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-ink-700 shadow-sm hover:bg-line active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-ink-900">
                {reg.full_name}
              </h1>
              <AdminStatusBadge status={reg.status} />
            </div>
            <p className="mt-0.5 text-xs text-ink-500">
              Dikirim {formatWibDateTime(reg.submitted_at)}
            </p>
          </div>
        </div>

        {isPending && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="destructive"
              onClick={() => {
                setActionError("");
                setRejectOpen(true);
              }}
            >
              Tolak
            </Button>
            <Button
              variant="primary"
              disabled={!reg.checklist?.all_met}
              onClick={() => {
                setActionError("");
                setApproveOpen(true);
              }}
            >
              Setujui Mitra
            </Button>
          </div>
        )}
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}

      {reg.status === "rejected" && reg.rejection_reason && (
        <Alert variant="error">Alasan penolakan: {reg.rejection_reason}</Alert>
      )}

      {reg.reviewed_at && (
        <div className="rounded-2xl bg-canvas p-4 text-sm text-ink-700 shadow-sm">
          Ditinjau pada{" "}
          <span className="font-semibold text-ink-900">
            {formatWibDateTime(reg.reviewed_at)}
          </span>
          {reg.reviewed_by_name ? ` oleh ${reg.reviewed_by_name}` : ""}.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left & center: Identitas + Alamat + Data Fisik */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <section className="rounded-2xl bg-canvas p-5 shadow-sm">
            <h2 className="text-base font-extrabold tracking-tight text-ink-900">
              Identitas KTP
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-ink-500">
                  Nama Lengkap
                </dt>
                <dd className="mt-0.5 font-semibold text-ink-900">
                  {reg.full_name || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-500">
                  NIK Lengkap
                </dt>
                <dd className="mt-0.5 font-mono font-bold text-ink-900">
                  {reg.nik || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-500">
                  Tempat, Tanggal Lahir
                </dt>
                <dd className="mt-0.5 text-ink-900">
                  {[reg.birth_place, reg.birth_date]
                    .filter(Boolean)
                    .join(", ") || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-500">
                  Jenis Kelamin
                </dt>
                <dd className="mt-0.5 text-ink-900">
                  {reg.gender === "L"
                    ? "Laki-laki"
                    : reg.gender === "P"
                      ? "Perempuan"
                      : "-"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold text-ink-500">
                  Bidang Layanan & Tingkat
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-link-light px-2.5 py-1 text-xs font-semibold text-link-dark">
                    Tingkat {reg.service_type?.risk_label ?? "-"}
                  </span>
                  <span className="font-semibold text-ink-900">
                    {reg.service_type?.category_name} - {reg.service_type?.name}
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl bg-canvas p-5 shadow-sm">
            <h2 className="text-base font-extrabold tracking-tight text-ink-900">
              Alamat KTP & Domisili
            </h2>
            <div className="mt-4 flex flex-col gap-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-ink-500">
                  Alamat Sesuai KTP
                </p>
                <p className="mt-1 leading-relaxed text-ink-900">
                  {formatAddress(reg.ktp)}
                </p>
              </div>
              <div className="border-t border-line pt-4">
                <p className="text-xs font-semibold text-ink-500">
                  Alamat Domisili Saat Ini
                </p>
                <p className="mt-1 leading-relaxed text-ink-900">
                  {reg.domicile_same_as_ktp
                    ? "Sama dengan alamat KTP"
                    : formatAddress(reg.domicile)}
                </p>
              </div>
            </div>
          </section>

          {reg.physical_answers && reg.physical_answers.length > 0 && (
            <section className="rounded-2xl bg-canvas p-5 shadow-sm">
              <h2 className="text-base font-extrabold tracking-tight text-ink-900">
                Jawaban Data Fisik & Kesiapan
              </h2>
              <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                {reg.physical_answers.map((item) => (
                  <div key={item.key} className="rounded-xl bg-surface p-3">
                    <dt className="text-xs font-semibold text-ink-500">
                      {item.label}
                    </dt>
                    <dd className="mt-1 font-semibold text-ink-900">
                      {typeof item.answer === "boolean"
                        ? item.answer
                          ? "Ya"
                          : "Tidak"
                        : String(item.answer ?? "-")}
                      {item.unit ? ` ${item.unit}` : ""}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>

        {/* Right column: Checklist persyaratan */}
        <div className="flex flex-col gap-6">
          <section className="rounded-2xl bg-canvas p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold tracking-tight text-ink-900">
                Daftar Periksa Syarat
              </h2>
              <span className="rounded-full bg-link-light px-2.5 py-1 text-xs font-semibold text-link-dark">
                {reg.checklist?.risk_label ?? "-"}
              </span>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              {(reg.checklist?.items ?? []).map((item) => (
                <div
                  key={item.key}
                  className={`flex items-start justify-between gap-3 rounded-xl p-3 ${
                    item.met ? "bg-green-50" : "bg-brand-light"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {item.met ? (
                      <CheckCircle2
                        size={18}
                        className="mt-0.5 shrink-0 text-success"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        size={18}
                        className="mt-0.5 shrink-0 text-danger"
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-ink-900">
                        {item.label}
                      </p>
                      <p className="text-xs text-ink-600">
                        Terunggah: {item.actual} / min. {item.required}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {!reg.checklist?.all_met && isPending && (
              <p className="mt-3 text-xs font-medium text-danger">
                Persyaratan minimum belum terpenuhi sehingga pendaftaran tidak
                dapat disetujui.
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Berkas & Dokumen */}
      <section className="rounded-2xl bg-canvas p-5 shadow-sm">
        <h2 className="text-base font-extrabold tracking-tight text-ink-900">
          Berkas Pendaftaran (Penyimpanan Privat)
        </h2>
        <div className="mt-4 flex flex-col gap-6">
          {FILE_GROUPS.map((group) => {
            const groupFiles = (reg.files ?? []).filter(
              (f) => f.kind === group.key,
            );
            if (groupFiles.length === 0) return null;

            return (
              <div key={group.key} className="flex flex-col gap-3">
                <h3 className="text-sm font-bold text-ink-700">
                  {group.title} ({groupFiles.length})
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {groupFiles.map((file, idx) => (
                    <div key={file.id} className="flex flex-col gap-2">
                      <AdminMediaViewer
                        fileUrl={file.file_url}
                        mime={file.mime}
                        label={`${group.title} ${idx + 1}`}
                      />
                      <p className="text-xs text-ink-500">
                        {formatBytes(file.size)}
                        {file.duration_seconds
                          ? ` - Durasi ${file.duration_seconds} detik`
                          : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dialog konfirmasi Setujui */}
      <ConfirmActionDialog
        open={approveOpen}
        onClose={() => !submitting && setApproveOpen(false)}
        onConfirm={handleApprove}
        title="Setujui pendaftaran Mitra?"
        description={`Akun ${reg.full_name} akan diaktifkan sebagai Mitra terverifikasi, muncul di katalog, dan dapat menerima pesanan.`}
        confirmLabel="Ya, Setujui Mitra"
        confirmVariant="primary"
        loading={submitting}
        serverError={actionError}
      />

      {/* Dialog konfirmasi Tolak */}
      <ConfirmActionDialog
        open={rejectOpen}
        onClose={() => !submitting && setRejectOpen(false)}
        onConfirm={handleReject}
        title="Tolak pendaftaran Mitra"
        description="Alasan penolakan akan ditampilkan langsung kepada calon Mitra dengan sopan."
        confirmLabel="Tolak Pendaftaran"
        confirmVariant="destructive"
        requireReason
        reasonLabel="Alasan penolakan"
        reasonPlaceholder="Contoh: Foto KTP buram atau sertifikasi keahlian belum sesuai bidang yang dipilih."
        loading={submitting}
        serverError={actionError}
      />
    </div>
  );
}
