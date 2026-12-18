import { useCallback, useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { Eye } from "lucide-react";
import {
  getAdminRefundDetailRequest,
  getAdminRefundsRequest,
  markRefundDoneRequest,
  rejectAdminRefundRequest,
} from "../api";
import AdminStatusBadge from "../components/AdminStatusBadge";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatRupiah, formatWibDateTime } from "../../../lib/format";
import { useAuth } from "../../auth/AuthContext";
import { getEcho } from "../../../lib/echo";

const STATUS_TABS = [
  { key: "manual", label: "Perlu Proses Manual" },
  { key: "succeeded", label: "Selesai" },
  { key: "failed", label: "Gagal" },
  { key: "rejected", label: "Ditolak" },
  { key: "all", label: "Semua" },
];

export default function AdminRefundsPage() {
  const { user } = useAuth();
  const { refreshPendingCounts } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "manual";

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState("");

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [markDoneOpen, setMarkDoneOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [referenceValue, setReferenceValue] = useState("");
  const [noteValue, setNoteValue] = useState("");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getAdminRefundsRequest({ status, page, per_page: 20 })
      .then(setResult)
      .catch(() => setError("Gagal memuat daftar refund."))
      .finally(() => setLoading(false));
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [status]);
  useEffect(() => {
    if (!user?.id) return undefined;

    const channel = getEcho().private(`user.${user.id}`);
    const refreshOnManualRefund = (notification) => {
      if (notification.type === "refund_manual_pending") load();
    };
    channel.listen(".UserNotificationCreated", refreshOnManualRefund);

    return () => {
      channel.stopListening(".UserNotificationCreated", refreshOnManualRefund);
    };
  }, [user?.id, load]);

  const setStatus = (s) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("status", s);
      return next;
    });
  };

  const openDetail = async (id) => {
    setSelectedId(id);
    setMarkDoneOpen(false);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    setActionError("");
    try {
      setDetail(await getAdminRefundDetailRequest(id));
    } catch {
      setDetailError("Gagal memuat detail refund.");
    } finally {
      setDetailLoading(false);
    }
  };

  const openConfirmation = async (id) => {
    setReferenceValue("");
    setNoteValue("");
    await openDetail(id);
    setMarkDoneOpen(true);
  };

  const handleMarkDone = async (e) => {
    e.preventDefault();
    if (!referenceValue.trim() || referenceValue.trim().length < 3) {
      setActionError(
        "Nomor referensi transaksi wajib diisi minimal 3 karakter.",
      );
      return;
    }
    setSubmitting(true);
    setActionError("");
    try {
      await markRefundDoneRequest(
        selectedId,
        referenceValue.trim(),
        noteValue.trim() || undefined,
      );
      setMarkDoneOpen(false);
      setSelectedId(null);
      setDetail(null);
      setReferenceValue("");
      setNoteValue("");
      setMarkDoneOpen(false);
      setToast("Refund manual berhasil ditandai selesai.");
      load();
      refreshPendingCounts();
    } catch (err) {
      setActionError(
        err.response?.data?.errors?.admin_reference?.[0] ??
          err.response?.data?.message ??
          "Gagal menandai refund selesai.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 3) {
      setActionError("Alasan penolakan wajib diisi minimal 3 karakter.");
      return;
    }

    setSubmitting(true);
    setActionError("");
    try {
      await rejectAdminRefundRequest(rejectTarget.id, rejectReason.trim());
      setRejectTarget(null);
      setRejectReason("");
      setSelectedId(null);
      setDetail(null);
      setMarkDoneOpen(false);
      setToast("Refund ditolak dan alasan telah dikirim kepada Customer.");
      load();
      refreshPendingCounts();
    } catch (err) {
      setActionError(
        err.response?.data?.errors?.reason?.[0] ??
          err.response?.data?.message ??
          "Gagal menolak refund.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openRejection = (refund) => {
    setSelectedId(null);
    setDetail(null);
    setMarkDoneOpen(false);
    setRejectTarget(refund);
    setRejectReason("");
    setActionError("");
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Pengembalian Dana Manual
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Proses refund yang tidak dapat dilakukan otomatis via API Xendit.
        </p>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="flex items-center gap-1 self-start rounded-xl bg-surface p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatus(tab.key)}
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

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : !result?.data?.length ? (
        <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
          Tidak ada refund ditemukan.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Dibuat</th>
                  <th className="sticky right-0 bg-canvas px-4 py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((refund) => (
                  <tr key={refund.id} className="hover:bg-surface">
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-semibold text-ink-900">
                        {refund.order?.code ?? "-"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {refund.order?.customer_name ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-ink-900">
                      {formatRupiah(refund.amount)}
                    </td>
                    <td className="px-4 py-3 text-ink-700">
                      {refund.order?.payment_method === "xendit"
                        ? "Xendit"
                        : "Tunai"}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge
                        status={refund.status}
                        labelOverride={
                          refund.status === "rejected"
                            ? "Ditolak Admin"
                            : undefined
                        }
                      />
                      {refund.rejection_reason && (
                        <p className="mt-1 max-w-xs text-xs text-danger">
                          {refund.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink-500">
                      {formatWibDateTime(refund.created_at)}
                    </td>
                    <td className="sticky right-0 bg-canvas px-4 py-3 text-right">
                      <div className="flex min-w-56 justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          className="h-8 gap-1 px-2.5 text-xs"
                          onClick={() => openDetail(refund.id)}
                        >
                          <Eye size={14} /> Detail
                        </Button>
                        {refund.status === "manual" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openConfirmation(refund.id)}
                              disabled={submitting}
                              className="rounded-lg bg-green-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-50"
                            >
                              Konfirmasi
                            </button>
                            <button
                              type="button"
                              onClick={() => openRejection(refund)}
                              disabled={submitting}
                              className="rounded-lg bg-brand-light px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-red-100 disabled:opacity-50"
                            >
                              Tolak
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.meta && result.meta.last_page > 1 && (
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-ink-500 tabular-nums">
                Halaman {result.meta.current_page} dari {result.meta.last_page}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="secondary"
                  disabled={page >= result.meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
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
          onClick={() => {
            if (!submitting) {
              setSelectedId(null);
              setMarkDoneOpen(false);
            }
          }}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-canvas shadow-float sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">
                Detail Refund
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setMarkDoneOpen(false);
                }}
                className="text-xs font-semibold text-ink-500 hover:text-ink-900"
              >
                Tutup
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {detailLoading && (
                <div className="h-32 animate-pulse rounded-2xl bg-surface" />
              )}
              {detailError && <Alert variant="error">{detailError}</Alert>}
              {detail && (
                <div className="flex flex-col gap-4 text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Order
                      </p>
                      <p className="font-mono font-semibold text-ink-900">
                        {detail.order?.code ?? "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Status
                      </p>
                      <AdminStatusBadge status={detail.status} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Customer
                      </p>
                      <p className="text-ink-700">
                        {detail.order?.customer_name ?? "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Nominal
                      </p>
                      <p className="tabular-nums font-semibold text-ink-900">
                        {formatRupiah(detail.amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Metode pembayaran
                      </p>
                      <p className="text-ink-700">
                        {detail.payment_channel ??
                          (detail.order?.payment_method === "xendit"
                            ? "Xendit"
                            : "Tunai")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">
                        Alasan refund
                      </p>
                      <p className="text-ink-700">{detail.reason ?? "-"}</p>
                    </div>
                  </div>

                  {detail.admin_reference && (
                    <div className="rounded-btn bg-green-50 p-3">
                      <p className="text-xs font-semibold text-success">
                        Referensi transaksi manual
                      </p>
                      <p className="mt-1 font-mono text-sm text-success">
                        {detail.admin_reference}
                      </p>
                      {detail.admin_note && (
                        <p className="mt-1 text-xs text-ink-600">
                          {detail.admin_note}
                        </p>
                      )}
                      {detail.marked_done_at && (
                        <p className="mt-1 text-xs text-ink-500">
                          Ditandai: {formatWibDateTime(detail.marked_done_at)}
                        </p>
                      )}
                    </div>
                  )}

                  {detail.rejection_reason && (
                    <Alert variant="error">
                      Refund ditolak Admin: {detail.rejection_reason}
                    </Alert>
                  )}
                  {detail.failure_reason && (
                    <Alert variant="warning">{detail.failure_reason}</Alert>
                  )}

                  {detail.status === "manual" && (
                    <Alert variant="warning">
                      Proses pengembalian dana ini secara manual melalui
                      dashboard Xendit atau rekening bank, lalu tandai selesai
                      di bawah.
                    </Alert>
                  )}
                </div>
              )}
            </div>

            {detail?.status === "manual" && (
              <div className="border-t border-line p-4">
                {!markDoneOpen ? (
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      className="flex-1"
                      onClick={() => {
                        setActionError("");
                        setMarkDoneOpen(true);
                      }}
                    >
                      Konfirmasi Refund
                    </Button>
                    <Button
                      variant="secondary"
                      className="flex-1"
                      onClick={() => openRejection(detail)}
                    >
                      Tolak Refund
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleMarkDone}
                    className="flex flex-col gap-3"
                  >
                    <div>
                      <label className="text-xs font-semibold text-ink-700">
                        Nomor referensi transaksi{" "}
                        <span className="text-brand">*</span>
                      </label>
                      <input
                        type="text"
                        value={referenceValue}
                        onChange={(e) => setReferenceValue(e.target.value)}
                        placeholder="Nomor referensi dari dashboard Xendit / bank..."
                        disabled={submitting}
                        className="mt-1 w-full rounded-btn border border-line bg-canvas px-3 py-2 text-sm text-ink-900 placeholder:text-ink-300 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700">
                        Catatan (opsional)
                      </label>
                      <input
                        type="text"
                        value={noteValue}
                        onChange={(e) => setNoteValue(e.target.value)}
                        placeholder="Catatan tambahan..."
                        disabled={submitting}
                        className="mt-1 w-full rounded-btn border border-line bg-canvas px-3 py-2 text-sm text-ink-900 placeholder:text-ink-300 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
                      />
                    </div>
                    {actionError && (
                      <p className="rounded-btn bg-brand-light px-3 py-2 text-sm font-medium text-danger">
                        {actionError}
                      </p>
                    )}
                    <div className="flex gap-2.5">
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={submitting}
                        onClick={() => {
                          setMarkDoneOpen(false);
                          setActionError("");
                        }}
                      >
                        Batal
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        isLoading={submitting}
                        className="flex-1"
                      >
                        Konfirmasi Selesai
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/55 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting)
              setRejectTarget(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="refund-reject-title"
            onSubmit={handleReject}
            className="w-full max-w-md rounded-2xl bg-canvas p-5 shadow-float"
          >
            <h2
              id="refund-reject-title"
              className="text-lg font-extrabold text-ink-900"
            >
              Tolak refund manual
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Refund pesanan {rejectTarget.order?.code ?? "-"} sebesar{" "}
              {formatRupiah(rejectTarget.amount)} akan ditolak. Customer akan
              menerima alasan ini.
            </p>
            <textarea
              required
              minLength={3}
              maxLength={500}
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              className="mt-4 min-h-28 w-full rounded-btn border border-line bg-surface p-3 text-sm text-ink-900 focus:border-link focus:outline-none"
              placeholder="Tuliskan alasan penolakan..."
            />
            {actionError && (
              <Alert variant="error" className="mt-3">
                {actionError}
              </Alert>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={() => setRejectTarget(null)}
              >
                Batal
              </Button>
              <button
                type="submit"
                disabled={submitting || rejectReason.trim().length < 3}
                className="rounded-btn bg-danger px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {submitting ? "Memproses..." : "Tolak refund"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
