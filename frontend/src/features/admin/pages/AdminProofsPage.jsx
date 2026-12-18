import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye } from "lucide-react";
import {
  approveProofRequest,
  getAdminProofDetailRequest,
  getAdminProofsRequest,
  getAdminRegistrationProofFilesRequest,
  rejectProofRequest,
} from "../api";
import AdminMediaViewer from "../components/AdminMediaViewer";
import AdminStatusBadge from "../components/AdminStatusBadge";
import ConfirmActionDialog from "../components/ConfirmActionDialog";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatWibDateTime } from "../../../lib/format";

const STATUS_TABS = [
  { key: "pending", label: "Menunggu" },
  { key: "approved", label: "Disetujui" },
  { key: "rejected", label: "Ditolak" },
  { key: "all", label: "Semua" },
];

const KIND_LABELS = {
  proof_photo: "Foto Bukti",
  proof_video: "Video Bukti",
  certificate: "Sertifikat",
};

export default function AdminProofsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const source =
    searchParams.get("source") === "registration" ? "registration" : "additional";
  const status = searchParams.get("status") || "pending";
  const kind = searchParams.get("kind") || "";
  const q = searchParams.get("q") || "";

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  // Detail drawer
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(() => {
    const params = {
      kind: kind || undefined,
      q: q || undefined,
      page,
      per_page: 15,
    };
    const request =
      source === "registration"
        ? getAdminRegistrationProofFilesRequest(params)
        : getAdminProofsRequest({ ...params, status });
    request
      .then((data) => {
        setResult(data);
        setError("");
      })
      .catch(() =>
        setError(
          source === "registration"
            ? "Gagal memuat bukti dari pendaftaran Mitra."
            : "Gagal memuat daftar bukti tambahan.",
        ),
      )
      .finally(() => setLoading(false));
  }, [source, status, kind, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (proofOrId) => {
    const registrationProof = source === "registration";
    const id = registrationProof ? proofOrId.id : proofOrId;
    setSelectedId(id);
    setDetail(null);
    setDetailError("");
    setDetailLoading(!registrationProof);
    setActionError("");
    if (registrationProof) {
      setDetail(proofOrId);
      return;
    }

    try {
      const d = await getAdminProofDetailRequest(id);
      setDetail(d);
    } catch {
      setDetailError("Gagal memuat detail bukti.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApprove = async () => {
    setSubmitting(true);
    setActionError("");
    try {
      await approveProofRequest(selectedId);
      setApproveOpen(false);
      setSelectedId(null);
      setDetail(null);
      setToast("Bukti tambahan disetujui.");
      setLoading(true);
      load();
    } catch (err) {
      setActionError(err.response?.data?.message ?? "Gagal menyetujui bukti.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (reason) => {
    setSubmitting(true);
    setActionError("");
    try {
      await rejectProofRequest(selectedId, reason);
      setRejectOpen(false);
      setSelectedId(null);
      setDetail(null);
      setToast("Bukti tambahan ditolak.");
      setLoading(true);
      load();
    } catch (err) {
      setActionError(
        err.response?.data?.errors?.reason?.[0] ??
          err.response?.data?.message ??
          "Gagal menolak bukti.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const setParam = (key, value) => {
    setPage(1);
    setLoading(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          {source === "registration"
            ? "Bukti Pendaftaran Mitra"
            : "Bukti Tambahan Mitra"}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          {source === "registration"
            ? "Lihat bukti pekerjaan dan sertifikasi dari pendaftaran Mitra yang telah disetujui."
            : "Tinjau foto bukti, video, dan sertifikasi tambahan yang diajukan Mitra."}
        </p>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="flex flex-wrap gap-2">
        {[
          { key: "additional", label: "Bukti Tambahan" },
          { key: "registration", label: "Bukti Pendaftaran" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() =>
              setParam("source", item.key === "additional" ? "" : item.key)
            }
            className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
              source === item.key
                ? "bg-ink-900 text-white"
                : "bg-canvas text-ink-700 hover:bg-line"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Filter baris */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Tab status */}
        {source === "additional" && (
          <div className="flex items-center gap-1 rounded-xl bg-surface p-1">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setParam("status", tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  status === tab.key
                    ? "bg-canvas text-ink-900 shadow-sm"
                    : "text-ink-500 hover:text-ink-900"
                }`}
              >
                {tab.label}
                {result?.counts && tab.key !== "all" && (
                  <span className="ml-1.5 tabular-nums text-ink-400">
                    ({result.counts[tab.key] ?? 0})
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Filter jenis */}
        <select
          value={kind}
          onChange={(e) => setParam("kind", e.target.value)}
          className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
        >
          <option value="">Semua jenis</option>
          {Object.entries(KIND_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        {/* Pencarian nama */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = new FormData(e.target).get("q");
            setParam("q", val);
          }}
          className="flex items-center gap-2"
        >
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama Mitra..."
            className="h-9 w-44 rounded-btn border border-line bg-canvas px-3 text-sm placeholder:text-ink-300 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
          />
          <Button
            type="submit"
            variant="secondary"
            className="h-9 px-3 text-xs"
          >
            Cari
          </Button>
        </form>
      </div>

      {/* Tabel */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : !result?.data?.length ? (
        <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
          {source === "registration"
            ? "Tidak ada bukti pendaftaran dari Mitra yang disetujui."
            : "Tidak ada bukti tambahan ditemukan."}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Nama Mitra</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3">
                    {source === "registration" ? "Asal Bukti" : "Judul"}
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Dikirim</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((proof) => (
                  <tr key={proof.id} className="hover:bg-surface">
                    <td className="px-4 py-3 font-semibold text-ink-900">
                      {proof.partner_name ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {KIND_LABELS[proof.kind] ?? proof.kind}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {proof.title ??
                        (source === "registration"
                          ? "Bukti saat pendaftaran"
                          : "-")}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge
                        status={proof.review_status}
                        labelOverride={
                          source === "registration"
                            ? "Pendaftaran disetujui"
                            : undefined
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-ink-500">
                      {formatWibDateTime(proof.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        className="h-8 gap-1 px-2.5 text-xs"
                        onClick={() =>
                          openDetail(
                            source === "registration" ? proof : proof.id,
                          )
                        }
                      >
                        <Eye size={14} /> Detail
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {result.meta && result.meta.last_page > 1 && (
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-ink-500 tabular-nums">
                Halaman {result.meta.current_page} dari {result.meta.last_page}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => p - 1);
                  }}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="secondary"
                  disabled={page >= result.meta.last_page}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => p + 1);
                  }}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Drawer detail */}
      {selectedId !== null && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-ink-900/45 sm:items-center sm:p-4"
          onClick={() => !submitting && setSelectedId(null)}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-canvas shadow-float sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">
                {source === "registration"
                  ? "Detail Bukti Pendaftaran"
                  : "Detail Bukti Tambahan"}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-xs font-semibold text-ink-500 hover:text-ink-900"
              >
                Tutup
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {detailLoading && (
                <div className="flex flex-col gap-3">
                  <div className="h-6 w-1/2 animate-pulse rounded bg-surface" />
                  <div className="h-48 animate-pulse rounded-2xl bg-surface" />
                </div>
              )}
              {detailError && <Alert variant="error">{detailError}</Alert>}
              {detail && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Mitra
                      </p>
                      <p className="font-semibold text-ink-900">
                        {detail.partner_name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Jenis
                      </p>
                      <p className="text-ink-900">
                        {KIND_LABELS[detail.kind] ?? detail.kind}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Status
                      </p>
                      <AdminStatusBadge
                        status={detail.review_status}
                        labelOverride={
                          source === "registration"
                            ? "Pendaftaran disetujui"
                            : undefined
                        }
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Dikirim
                      </p>
                      <p className="text-ink-700">
                        {formatWibDateTime(detail.created_at)}
                      </p>
                    </div>
                    {detail.rejection_reason && (
                      <div className="col-span-2">
                        <p className="text-xs font-semibold text-ink-500">
                          Alasan penolakan
                        </p>
                        <p className="mt-1 rounded-btn bg-brand-light p-2 text-sm text-danger">
                          {detail.rejection_reason}
                        </p>
                      </div>
                    )}
                  </div>

                  {detail.file_url && (
                    <AdminMediaViewer
                      fileUrl={detail.file_url}
                      mime={detail.mime}
                      label={detail.title ?? detail.kind}
                    />
                  )}

                  {detail.duration_seconds && (
                    <p className="text-xs text-ink-500">
                      Durasi: {detail.duration_seconds} detik
                    </p>
                  )}
                </div>
              )}
            </div>

            {detail?.review_status === "pending" && (
              <div className="border-t border-line p-4">
                {actionError && (
                  <p className="mb-3 rounded-btn bg-brand-light px-3 py-2 text-sm font-medium text-danger">
                    {actionError}
                  </p>
                )}
                <div className="flex gap-2.5">
                  <Button
                    variant="destructive"
                    className="flex-1"
                    onClick={() => {
                      setActionError("");
                      setRejectOpen(true);
                    }}
                  >
                    Tolak
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={() => {
                      setActionError("");
                      setApproveOpen(true);
                    }}
                  >
                    Setujui
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmActionDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={handleApprove}
        title="Setujui bukti tambahan?"
        description="Bukti ini akan berstatus disetujui dan tampil di profil publik Mitra."
        confirmLabel="Setujui"
        confirmVariant="primary"
        loading={submitting}
        serverError={actionError}
      />

      <ConfirmActionDialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        onConfirm={handleReject}
        title="Tolak bukti tambahan"
        description="Berikan alasan yang jelas agar Mitra dapat memperbaiki dan mengajukan ulang."
        confirmLabel="Tolak"
        confirmVariant="destructive"
        requireReason
        reasonLabel="Alasan penolakan"
        loading={submitting}
        serverError={actionError}
      />
    </div>
  );
}
