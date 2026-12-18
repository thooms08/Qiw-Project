import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  Camera,
  CheckCircle,
  ChevronLeft,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Star,
  X,
} from "lucide-react";
import {
  cancelOrderRequest,
  continuePaymentRequest,
  customerAtLocationRequest,
  deleteReviewRequest,
  getOrderRequest,
  respondToDurationChangeRequest,
  submitReviewRequest,
  switchToDpRequest,
  updateReviewRequest,
  uploadCustomerProofRequest,
  verifyPaymentRequest,
} from "../api";
import { startConversationRequest } from "../../chat/api";
import { useGeolocation } from "../../../hooks/useGeolocation";
import { useCountdown } from "../../../hooks/useCountdown";
import { useOrderRealtime } from "../../../hooks/useOrderRealtime";
import OrderStatusBadge from "../components/OrderStatusBadge";
import CameraCapture from "../components/CameraCapture";
import { formatRupiah, UNIT_LABELS } from "../../../lib/format";

export default function CustomerOrderDetailPage() {
  const { code } = useParams();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const { coords } = useGeolocation();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelText, setCancelText] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [switchDpOpen, setSwitchDpOpen] = useState(false);
  const [switchingDp, setSwitchingDp] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [verifyTimeoutReached, setVerifyTimeoutReached] = useState(false);
  const [manualChecking, setManualChecking] = useState(false);

  const intervalRef = useRef(null);
  const verifyTimeoutRef = useRef(null);

  const load = useCallback(() => {
    getOrderRequest(code)
      .then((data) => {
        setOrder(data);
        if (
          data.payment_status === "paid" ||
          data.payment_status === "refunded"
        ) {
          setVerifyingPayment(false);
          setVerifyTimeoutReached(false);
          if (verifyTimeoutRef.current) clearTimeout(verifyTimeoutRef.current);
        }
      })
      .catch(() =>
        setError("Pesanan tidak ditemukan atau tidak dapat diakses."),
      )
      .finally(() => setLoading(false));
  }, [code]);

  useEffect(() => {
    load();
    intervalRef.current = window.setInterval(load, 15000);
    return () => {
      window.clearInterval(intervalRef.current);
      if (verifyTimeoutRef.current) clearTimeout(verifyTimeoutRef.current);
    };
  }, [load]);

  useOrderRealtime(code, load);
  useEffect(() => {
    const payStatus = sp.get("payment");
    if (payStatus === "success") {
      setVerifyingPayment(true);
      setVerifyTimeoutReached(false);
      showToast("Pembayaran diterima. Memverifikasi...");
      verifyPaymentRequest(code)
        .then((res) => {
          if (res.paid) {
            setVerifyingPayment(false);
            load();
          }
        })
        .catch(() => {});
      verifyTimeoutRef.current = setTimeout(
        () => setVerifyTimeoutReached(true),
        60000,
      );
    }
    if (payStatus === "failed") {
      showToast("Pembayaran tidak berhasil. Coba lagi.");
    }
  }, []);

  const handleManualVerify = async () => {
    setManualChecking(true);
    try {
      const res = await verifyPaymentRequest(code);
      if (res.paid) {
        setVerifyingPayment(false);
        setVerifyTimeoutReached(false);
        load();
        showToast("Pembayaran terkonfirmasi!");
      } else {
        showToast(
          "Pembayaran belum terkonfirmasi. Coba tunggu atau hubungi bantuan.",
        );
      }
    } catch {
      showToast("Gagal memeriksa status pembayaran.");
    } finally {
      setManualChecking(false);
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 5000);
  };

  const handleCancel = async () => {
    if (!cancelReason) return;
    setCancelling(true);
    try {
      const { message } = await cancelOrderRequest(code, {
        reason_code: cancelReason,
        reason_text: cancelReason === "other" ? cancelText : null,
      });
      showToast(message);
      setCancelOpen(false);
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Gagal membatalkan.");
    } finally {
      setCancelling(false);
    }
  };

  const handleUploadProof = async (file) => {
    setUploading(true);
    setCameraOpen(false);
    try {
      const result = await uploadCustomerProofRequest(
        code,
        file,
        coords,
        setUploadProgress,
      );
      showToast(
        `Foto terunggah (${result.count}/3${result.count >= 3 ? " - syarat terpenuhi" : ""}).`,
      );
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Gagal mengunggah foto.");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleContinuePayment = async () => {
    try {
      const { invoice_url } = await continuePaymentRequest(code);
      window.location.href = invoice_url;
    } catch (err) {
      showToast(
        err.response?.data?.message ?? "Gagal memuat halaman pembayaran.",
      );
    }
  };

  const handleSwitchToDp = async () => {
    setSwitchingDp(true);
    try {
      const result = await switchToDpRequest(code);
      setSwitchDpOpen(false);
      if (result.invoice_url) {
        window.location.href = result.invoice_url;
      } else {
        showToast(result.message ?? "Metode diubah ke DP.");
        load();
      }
    } catch (err) {
      showToast(
        err.response?.data?.message ?? "Gagal mengubah metode pembayaran.",
      );
    } finally {
      setSwitchingDp(false);
    }
  };

  const handleOpenChat = async () => {
    if (!order?.partner?.id) return;
    try {
      const conv = await startConversationRequest({
        partner_id: order.partner.id,
        service_id: order.service_id,
      });
      navigate(`/beranda/chat/${conv.uuid}`);
    } catch {
      showToast("Gagal membuka chat.");
    }
  };

  const etaCountdown = useCountdown(order?.eta_arrival_at ?? null);
  const waitCountdown = useCountdown(order?.waiting_timeout_at ?? null);

  const [confirmingAtLocation, setConfirmingAtLocation] = useState(false);
  const [respondingDuration, setRespondingDuration] = useState(false);

  const [reviewRating, setReviewRating] = useState(0);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewErrors, setReviewErrors] = useState({});
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingReview, setEditingReview] = useState(false);
  const [editRating, setEditRating] = useState(0);
  const [editComment, setEditComment] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const handleSubmitReview = async () => {
    setReviewErrors({});
    if (!reviewRating) {
      setReviewErrors({
        rating: "Pilih rating bintang (1 sampai 5) terlebih dahulu.",
      });
      return;
    }
    setSubmittingReview(true);
    try {
      await submitReviewRequest(code, {
        rating: reviewRating,
        comment: reviewComment || null,
      });
      showToast("Ulasan berhasil dikirim.");
      load();
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se))
          m[k] = Array.isArray(v) ? v[0] : v;
        setReviewErrors(m);
      } else {
        setReviewErrors({
          general: err.response?.data?.message ?? "Gagal mengirim ulasan.",
        });
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleEditReview = async () => {
    setReviewErrors({});
    if (!editRating) {
      setReviewErrors({
        rating: "Pilih rating bintang (1 sampai 5) terlebih dahulu.",
      });
      return;
    }
    setSavingEdit(true);
    try {
      await updateReviewRequest(order.review.id, {
        rating: editRating,
        comment: editComment || null,
      });
      setEditingReview(false);
      showToast("Ulasan diperbarui.");
      load();
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se))
          m[k] = Array.isArray(v) ? v[0] : v;
        setReviewErrors(m);
      } else {
        setReviewErrors({
          general: err.response?.data?.message ?? "Gagal memperbarui ulasan.",
        });
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteReview = async () => {
    try {
      await deleteReviewRequest(order.review.id);
      setDeleteConfirm(false);
      showToast("Ulasan dihapus.");
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Gagal menghapus ulasan.");
    }
  };

  const handleCustomerAtLocation = async () => {
    setConfirmingAtLocation(true);
    try {
      await customerAtLocationRequest(code);
      showToast("Konfirmasi diterima. Mitra akan segera menemui kamu.");
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Gagal mengonfirmasi.");
    } finally {
      setConfirmingAtLocation(false);
    }
  };

  const handleDurationDecision = async (decision) => {
    setRespondingDuration(true);
    try {
      const result = await respondToDurationChangeRequest(code, decision);
      showToast(result.message);
      load();
    } catch (err) {
      showToast(
        err.response?.data?.message ?? "Gagal menyimpan keputusan durasi.",
      );
    } finally {
      setRespondingDuration(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4 px-4 py-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    );
  }
  if (error)
    return (
      <div className="px-4 py-10 text-center text-sm text-ink-500">{error}</div>
    );

  const showEta = order?.status === "on_the_way" && order?.eta_arrival_at;
  const proofCount = order.customer_proofs_count ?? 0;
  const isFinal = ["completed", "cancelled", "rejected", "expired"].includes(
    order.status,
  );
  const canUploadProof = order.status === "in_progress" && proofCount < 10;
  const canCancel = ["waiting_payment", "waiting_confirmation"].includes(
    order.status,
  );
  const dpPaid = order.dp_paid === true;

  const hasActiveInvoice =
    order.payment_method === "xendit" &&
    order.status === "waiting_payment" &&
    !dpPaid &&
    !verifyingPayment &&
    order.payment?.status === "pending" &&
    order.payment?.invoice_url;
  const canShowSwitchToDp =
    order.payment_method === "cash" &&
    ["waiting_confirmation", "on_the_way", "in_progress"].includes(
      order.status,
    );
  const minimumOrderTotalForDp = Number(
    order.minimum_order_total_for_dp ?? 50000,
  );
  const canSwitchToDp = Number(order.total) >= minimumOrderTotalForDp;

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md">
        <button
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 hover:bg-line active:scale-95"
          aria-label="Kembali"
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className="text-base font-bold text-ink-900">Detail Pesanan</h1>
      </header>

      <div className="mx-auto max-w-2xl space-y-4 px-4 pb-32 pt-4">
        {/* Ringkasan status */}
        <div className="rounded-2xl bg-canvas p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-ink-900">
                {order.service_title}
              </p>
              <p className="mt-0.5 text-xs text-ink-500">{order.code}</p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>
          <div className="mt-3 flex flex-col gap-1 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-500">Mitra</span>
              <span className="font-semibold">{order.partner?.name}</span>
            </div>{" "}
            <div className="flex justify-between">
              <span className="text-ink-500">Durasi</span>
              <span className="font-semibold">
                {order.duration}{" "}
                {UNIT_LABELS[order.price_unit] ?? order.price_unit}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-500">Total</span>
              <span className="font-bold text-ink-900">
                {formatRupiah(order.total)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-500">Bayar</span>
              <span className="font-semibold">
                {order.payment_method === "xendit"
                  ? `DP ${formatRupiah(order.dp_amount)} + Sisa ${formatRupiah(order.remaining_amount)} tunai`
                  : "Lunas tunai ke Mitra"}
              </span>
            </div>
          </div>
        </div>

        {/* Alasan penolakan Mitra — tampil sopan ke Customer */}
        {order.partner_rejection_reason && (
          <div className="flex items-start gap-3 rounded-2xl bg-brand-light p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-danger">
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-danger">
                Mitra tidak dapat menerima pesanan ini
              </p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-700">
                {order.partner_rejection_reason}
              </p>
              <p className="mt-1 text-xs text-ink-500">
                Kamu tidak dikenakan biaya apa pun. Silakan pesan Mitra lain.
              </p>
            </div>
          </div>
        )}

        {/* Panel ETA saat Mitra dalam perjalanan */}
        {showEta && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Clock
                size={16}
                strokeWidth={1.75}
                className="text-link"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-ink-900">
                Mitra sedang menuju lokasimu
              </p>
            </div>
            {etaCountdown.isExpired ? (
              <div className="rounded-btn bg-accent-light px-3 py-2 text-xs font-semibold text-accent-dark">
                Mitra seharusnya sudah tiba. Jika belum ada, hubungi Mitra lewat
                chat.
              </div>
            ) : (
              <>
                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tabular-nums tracking-tight text-link">
                    {etaCountdown.label}
                  </span>
                  <span className="text-xs text-ink-500">
                    perkiraan sisa waktu
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface">
                  <motion.div
                    className="h-full rounded-full bg-link"
                    initial={{ width: "100%" }}
                    animate={{
                      width: order.eta_minutes_stored
                        ? `${Math.min(100, (etaCountdown.totalSeconds / (order.eta_minutes_stored * 60)) * 100)}%`
                        : "50%",
                    }}
                    transition={{ duration: 1, ease: "linear" }}
                  />
                </div>
              </>
            )}
            <p className="mt-2 text-xs text-ink-400">
              Perkiraan dapat berubah. Hubungi Mitra bila ada kendala.
            </p>
          </div>
        )}

        {/* Panel Mitra sudah tiba */}
        {order.status === "partner_arrived" && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm border-2 border-accent-muted">
            <div className="mb-3 flex items-center gap-2">
              <MapPin
                size={16}
                strokeWidth={2}
                className="text-accent-dark"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-ink-900">
                Mitra sudah tiba di lokasimu!
              </p>
            </div>

            {order.customer_at_location ? (
              <div className="rounded-btn bg-green-50 px-3 py-2 text-xs font-semibold text-success">
                Kamu sudah mengonfirmasi keberadaanmu. Mitra dapat memulai
                setelah durasi disepakati.
                {order.duration_change_request?.status === "rejected" &&
                  " Durasi awal tetap berlaku."}
                {order.duration_change_request?.status === "expired" &&
                  " Waktu persetujuan tambahan habis; durasi awal tetap berlaku."}
              </div>
            ) : order.customer_absent_claimed ? (
              <div className="rounded-btn bg-brand-light px-3 py-2 text-xs font-semibold text-danger">
                Mitra sudah mengajukan klaim bahwa kamu tidak ada di lokasi.
                Pesanan sedang diproses pembatalan.
              </div>
            ) : (
              <>
                {waitCountdown.isExpired ? (
                  <div className="mb-3 rounded-btn bg-accent-light px-3 py-2 text-xs font-semibold text-accent-dark">
                    Waktu tunggu sudah habis. Mitra dapat mengajukan klaim.
                    Segera tekan tombol di bawah bila kamu ada di lokasi.
                  </div>
                ) : (
                  <div className="mb-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold tabular-nums text-accent-dark">
                        {waitCountdown.label}
                      </span>
                      <span className="text-xs text-ink-500">
                        sisa waktu tunggu
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface">
                      <motion.div
                        className="h-full rounded-full bg-accent-muted"
                        animate={{
                          width: order.waiting_timeout_at
                            ? `${Math.min(100, Math.max(0, (waitCountdown.totalSeconds / (15 * 60)) * 100))}%`
                            : "50%",
                        }}
                        transition={{ duration: 1, ease: "linear" }}
                      />
                    </div>
                  </div>
                )}

                {/* Info kompensasi */}
                {order.payment_method === "xendit" && order.dp_amount > 0 && (
                  <div className="mb-3 rounded-btn bg-link-light px-3 py-2 text-xs text-link-dark">
                    Jika kamu tidak hadir dan Mitra mengajukan klaim, sebagian
                    DP dapat dikompensasi ke Mitra.
                  </div>
                )}
                {order.payment_method === "cash" && (
                  <div className="mb-3 rounded-btn bg-surface px-3 py-2 text-xs text-ink-700">
                    Order tunai: bila Mitra mengajukan klaim, pesanan dibatalkan
                    tanpa kompensasi.
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCustomerAtLocation}
                  disabled={confirmingAtLocation}
                  className="h-11 w-full rounded-btn bg-brand font-semibold text-sm text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
                >
                  {confirmingAtLocation
                    ? "Mengonfirmasi..."
                    : "Saya sudah di lokasi"}
                </button>
              </>
            )}
          </div>
        )}

        {order.status === "waiting_duration_approval" &&
          order.duration_change_request?.status === "pending" && (
            <div className="rounded-2xl border-2 border-accent-muted bg-canvas p-4 shadow-sm">
              <div className="mb-2 flex items-center gap-2">
                <Clock
                  size={17}
                  strokeWidth={2}
                  className="text-accent-dark"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-ink-900">
                  Mitra mengajukan tambahan durasi
                </p>
              </div>
              <p className="text-xs leading-relaxed text-ink-600">
                Pekerjaan belum dimulai. Setujui atau tolak permintaan ini
                sebelum waktu habis.
              </p>
              <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-ink-500">Durasi awal</span>
                  <span className="font-semibold">
                    {order.duration}{" "}
                    {UNIT_LABELS[order.price_unit] ?? order.price_unit}
                  </span>
                </div>
                <div className="mt-1 flex justify-between gap-3">
                  <span className="text-ink-500">Tambahan durasi</span>
                  <span className="font-semibold">
                    {order.duration_change_request.extra_duration}{" "}
                    {UNIT_LABELS[order.price_unit] ?? order.price_unit}
                  </span>
                </div>
                <div className="mt-1 flex justify-between gap-3">
                  <span className="text-ink-500">Durasi baru</span>
                  <span className="font-semibold">
                    {order.duration +
                      order.duration_change_request.extra_duration}{" "}
                    {UNIT_LABELS[order.price_unit] ?? order.price_unit}
                  </span>
                </div>
                <div className="mt-1 flex justify-between gap-3">
                  <span className="text-ink-500">Biaya tambahan</span>
                  <span className="font-semibold">
                    {formatRupiah(order.duration_change_request.extra_amount)}
                  </span>
                </div>
                <div className="mt-2 border-t border-line pt-2">
                  <div className="flex justify-between gap-3 font-bold">
                    <span>Total baru</span>
                    <span>
                      {formatRupiah(
                        order.duration_change_request.proposed_total,
                      )}
                    </span>
                  </div>
                  {order.payment_method === "xendit" && (
                    <div className="mt-1 flex justify-between gap-3 text-xs font-semibold text-accent-dark">
                      <span>Sisa tunai setelah DP</span>
                      <span>
                        {formatRupiah(
                          order.duration_change_request
                            .proposed_remaining_amount,
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              {order.duration_change_request.expires_at && (
                <p className="mt-2 text-xs text-ink-500">
                  Beri keputusan sebelum{" "}
                  {new Date(
                    order.duration_change_request.expires_at,
                  ).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  . Jika tidak, durasi awal tetap berlaku.
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleDurationDecision("reject")}
                  disabled={respondingDuration}
                  className="h-11 flex-1 rounded-btn border border-line text-sm font-semibold text-ink-700 disabled:opacity-50"
                >
                  {respondingDuration ? "Menyimpan..." : "Tolak"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDurationDecision("approve")}
                  disabled={respondingDuration}
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  {respondingDuration ? "Menyimpan..." : "Setujui tambahan"}
                </button>
              </div>
            </div>
          )}

        {/* Panel status pembayaran DP */}
        {order.payment_method === "xendit" && !isFinal && (
          <div className="flex flex-col gap-2">
            {/* DP sudah dibayar */}
            {dpPaid && (
              <div className="rounded-2xl bg-canvas p-4 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-success/15">
                    <CheckCircle
                      size={16}
                      strokeWidth={2}
                      className="text-success"
                      aria-hidden="true"
                    />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-ink-900">
                      DP sudah dibayar
                    </p>
                    <p className="text-xs text-ink-500">
                      {formatRupiah(order.dp_amount)} terkonfirmasi
                    </p>
                  </div>
                </div>
                <div className="mt-3 rounded-btn bg-accent-light px-3 py-2 text-xs font-semibold text-accent-dark">
                  Sisa {formatRupiah(order.remaining_amount)} dibayar tunai ke
                  Mitra setelah pekerjaan selesai. Metode tidak dapat diubah.
                </div>
              </div>
            )}

            {/* Memverifikasi pembayaran */}
            {verifyingPayment && !dpPaid && (
              <div className="flex items-start gap-3 rounded-2xl bg-link-light p-4">
                <Clock
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-link"
                  aria-hidden="true"
                />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-link-dark">
                    Memverifikasi pembayaran...
                  </p>
                  <p className="text-xs text-link-dark/70">
                    Mohon tunggu, sedang mengonfirmasi pembayaranmu.
                  </p>
                  {verifyTimeoutReached && (
                    <button
                      type="button"
                      onClick={handleManualVerify}
                      disabled={manualChecking}
                      className="mt-2 h-9 w-full rounded-btn bg-link text-sm font-semibold text-white hover:bg-link-hover disabled:opacity-50 active:scale-95"
                    >
                      {manualChecking
                        ? "Memeriksa..."
                        : "Cek ulang status pembayaran"}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Tombol lanjutkan pembayaran */}
            {hasActiveInvoice && (
              <button
                onClick={handleContinuePayment}
                className="h-12 w-full rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95"
              >
                Lanjutkan Pembayaran DP
              </button>
            )}
          </div>
        )}

        {/* Foto bukti */}
        {canUploadProof && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm">
            <p className="mb-2 text-sm font-bold text-ink-900">
              Foto bukti pelaksanaan ({proofCount}/3
              {proofCount >= 3 ? " - terpenuhi" : ""})
            </p>
            <p className="mb-3 text-xs text-ink-500">
              Minimal 3 foto saat Mitra sedang bekerja. Pastikan Mitra bersedia
              difoto.
            </p>
            {uploading ? (
              <div className="flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <span className="text-xs text-ink-500">{uploadProgress}%</span>
              </div>
            ) : (
              <button
                onClick={() => setCameraOpen(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95"
              >
                <Camera size={18} strokeWidth={2} aria-hidden="true" />
                Ambil Foto
              </button>
            )}
          </div>
        )}

        {/* Aksi bawah */}
        <div className="flex flex-col gap-2">
          <button
            onClick={handleOpenChat}
            className="flex h-12 items-center justify-center gap-2 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line active:scale-95"
          >
            <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
            Chat dengan Mitra
          </button>

          {canCancel && (
            <button
              onClick={() => setCancelOpen(true)}
              className="h-11 rounded-btn border border-line text-sm font-semibold text-danger hover:bg-brand-light active:scale-95"
            >
              Batalkan Pesanan
            </button>
          )}

          {canShowSwitchToDp && (
            <div className="flex flex-col gap-1">
              <button
                disabled={!canSwitchToDp}
                onClick={() => setSwitchDpOpen(true)}
                className="flex h-11 items-center justify-center gap-2 rounded-btn border border-link bg-link-light text-sm font-semibold text-link-dark hover:bg-link/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Ubah ke Bayar DP (40%)
              </button>
              {!canSwitchToDp && (
                <p className="text-center text-xs text-ink-500">
                  DP tersedia untuk total pesanan minimal{" "}
                  {formatRupiah(minimumOrderTotalForDp)}. Gunakan tunai.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Panel ulasan — tampil bila order selesai */}
        {order.status === "completed" && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm">
            {order.review ? (
              /* Ulasan sudah ada */
              <>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-ink-900">Ulasanmu</p>
                  {!editingReview && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReview(true);
                          setEditRating(order.review.rating);
                          setEditComment(order.review.comment ?? "");
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-btn text-ink-500 hover:bg-surface hover:text-link-dark"
                        aria-label="Edit ulasan"
                      >
                        <Star size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>

                {editingReview ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setEditRating(s)}
                          className="p-0.5 transition-transform active:scale-90"
                          aria-label={`${s} bintang`}
                        >
                          <Star
                            size={26}
                            strokeWidth={1.75}
                            className={
                              s <= editRating
                                ? "fill-accent text-accent"
                                : "text-line"
                            }
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={editComment}
                      onChange={(e) => setEditComment(e.target.value)}
                      rows={3}
                      maxLength={1000}
                      placeholder="Komentar (opsional)..."
                      className="w-full rounded-btn bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => setEditingReview(false)}
                        disabled={savingEdit}
                        className="h-9 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line disabled:opacity-50"
                      >
                        Batal
                      </button>
                      <button
                        onClick={handleEditReview}
                        disabled={savingEdit || !editRating}
                        className="h-9 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                      >
                        {savingEdit ? "Menyimpan..." : "Simpan"}
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(true)}
                        disabled={savingEdit}
                        className="h-9 w-9 flex items-center justify-center rounded-btn bg-brand-light text-danger hover:bg-danger hover:text-white disabled:opacity-50"
                        aria-label="Hapus ulasan"
                      >
                        <Star size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1 mb-2">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={20}
                          strokeWidth={1.75}
                          className={
                            s <= order.review.rating
                              ? "fill-accent text-accent"
                              : "text-line"
                          }
                          aria-hidden="true"
                        />
                      ))}
                      <span className="ml-2 text-sm font-semibold text-ink-900">
                        {order.review.rating}/5
                      </span>
                      {order.review.edited_at && (
                        <span className="ml-1 text-xs text-ink-400 italic">
                          (diedit)
                        </span>
                      )}
                    </div>
                    {order.review.comment && (
                      <p className="text-sm text-ink-700">
                        {order.review.comment}
                      </p>
                    )}

                    {/* Balasan Mitra */}
                    {order.review.reply && (
                      <div className="mt-3 rounded-btn bg-surface p-3">
                        <p className="text-xs font-semibold text-ink-500">
                          Balasan Mitra
                        </p>
                        <p className="mt-1 text-sm text-ink-700">
                          {order.review.reply.reply}
                        </p>
                        {order.review.reply.edited_at && (
                          <p className="mt-0.5 text-xs text-ink-400 italic">
                            (diedit)
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            ) : order.can_review ? (
              /* Form tulis ulasan */
              <>
                <p className="mb-1 text-sm font-bold text-ink-900">
                  Beri ulasan untuk pesanan ini
                </p>
                <p className="mb-3 text-xs text-ink-500">
                  Ulasanmu membantu Customer lain memilih Mitra terbaik.
                </p>
                {/* Bintang */}
                <div className="mb-3 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setReviewRating(s)}
                      onMouseEnter={() => setReviewHover(s)}
                      onMouseLeave={() => setReviewHover(0)}
                      className="p-0.5 transition-transform active:scale-90"
                      aria-label={`${s} bintang`}
                    >
                      <Star
                        size={28}
                        strokeWidth={1.75}
                        className={
                          s <= (reviewHover || reviewRating)
                            ? "fill-accent text-accent"
                            : "text-line"
                        }
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                  {reviewRating > 0 && (
                    <span className="ml-2 text-sm font-semibold text-ink-900">
                      {reviewRating}/5
                    </span>
                  )}
                </div>
                {reviewErrors.rating && (
                  <p
                    role="alert"
                    className="mb-2 text-xs font-medium text-danger"
                  >
                    {reviewErrors.rating}
                  </p>
                )}
                {/* Komentar opsional */}
                <textarea
                  value={reviewComment}
                  onChange={(e) => {
                    setReviewComment(e.target.value);
                    setReviewErrors((p) => ({ ...p, comment: undefined }));
                  }}
                  rows={3}
                  aria-invalid={reviewErrors.comment ? "true" : undefined}
                  placeholder="Ceritakan pengalamanmu (opsional)..."
                  className={`mb-2 w-full rounded-btn px-3 py-2 text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link ${
                    reviewErrors.comment
                      ? "border border-danger bg-brand-light/40"
                      : "bg-surface"
                  }`}
                />
                {reviewErrors.comment && (
                  <p
                    role="alert"
                    className="mb-2 text-xs font-medium text-danger"
                  >
                    {reviewErrors.comment}
                  </p>
                )}
                {reviewErrors.general && (
                  <p
                    role="alert"
                    className="mb-2 text-xs font-medium text-danger"
                  >
                    {reviewErrors.general}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleSubmitReview}
                  disabled={!reviewRating || submittingReview}
                  className="h-11 w-full rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover active:scale-95 disabled:opacity-50"
                >
                  {submittingReview ? "Mengirim..." : "Kirim Ulasan"}
                </button>
              </>
            ) : null}
          </div>
        )}

        {/* Lokasi */}
        {order.location && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm">
            <p className="mb-2 text-sm font-bold text-ink-900">
              Lokasi pekerjaan
            </p>
            <p className="text-sm text-ink-700">
              {order.location.address_detail ||
                `${order.location.regency_name}, ${order.location.province_name}`}
            </p>
            {order.location.latitude && (
              <a
                href={`https://www.google.com/maps?q=${order.location.latitude},${order.location.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline"
              >
                Buka di Google Maps{" "}
                <ExternalLink size={13} strokeWidth={2} aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {/* Pengembalian dana */}
        {order.refund && (
          <div
            className={`rounded-2xl p-4 ${
              order.refund.status === "succeeded"
                ? "bg-success/10"
                : order.refund.status === "manual"
                  ? "bg-accent-light"
                  : "bg-surface"
            }`}
          >
            <p className="text-sm font-bold text-ink-900">
              Status pengembalian dana
            </p>
            <p className="mt-1 text-sm text-ink-700">
              {order.refund.status === "succeeded" &&
                `${formatRupiah(order.refund.amount)} berhasil dikembalikan.`}
              {order.refund.status === "manual" &&
                "Dana sedang diproses tim QIW. Harap tunggu beberapa hari kerja."}
              {order.refund.status === "pending" &&
                "Pengembalian dana sedang diproses."}
              {order.refund.status === "failed" &&
                "Pengembalian dana gagal. Sedang dicoba ulang."}
            </p>
          </div>
        )}
      </div>

      {/* Dialog ubah ke DP */}
      <AnimatePresence>
        {switchDpOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center"
          >
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="flex max-h-[85dvh] w-full flex-col rounded-t-3xl bg-canvas p-6 md:mx-auto md:max-w-sm md:rounded-2xl"
            >
              <div className="overflow-y-auto">
                <p className="mb-2 text-lg font-bold text-ink-900">
                  Ubah ke Bayar DP?
                </p>
                <p className="mb-4 text-sm text-ink-500">
                  Metode DP: bayar 40% sekarang, 60% dibayar tunai ke Mitra
                  setelah pekerjaan selesai. Setelah DP dibayar, metode tidak
                  dapat diubah.
                </p>
                <div className="mb-4 flex flex-col gap-1.5 rounded-2xl bg-surface p-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-ink-500">Total biaya</span>
                    <span className="tabular-nums font-semibold">
                      {formatRupiah(order.total)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-500">DP sekarang (40%)</span>
                    <span className="tabular-nums font-bold text-ink-900">
                      {formatRupiah(Math.floor(order.total * 0.4))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-500">
                      Sisa ke Mitra setelah selesai
                    </span>
                    <span className="tabular-nums font-semibold text-accent-dark">
                      {formatRupiah(
                        order.total - Math.floor(order.total * 0.4),
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 gap-2 border-t border-line pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-3">
                <button
                  onClick={() => setSwitchDpOpen(false)}
                  className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
                >
                  Batal
                </button>
                <button
                  onClick={handleSwitchToDp}
                  disabled={switchingDp}
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  {switchingDp ? "Memproses..." : "Bayar DP Sekarang"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialog batalkan */}
      <AnimatePresence>
        {cancelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center"
          >
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="w-full rounded-t-3xl bg-canvas p-6 md:mx-auto md:max-w-sm md:rounded-2xl"
            >
              <p className="mb-4 text-lg font-bold text-ink-900">
                Batalkan pesanan?
              </p>
              {order.payment?.status === "paid" && (
                <div className="mb-4 rounded-btn bg-link-light p-3 text-sm text-link-dark">
                  Dana DP akan dikembalikan dalam beberapa hari kerja.
                </div>
              )}
              <div className="mb-4 flex flex-col gap-2">
                {[
                  { v: "wrong_service", l: "Salah pilih layanan" },
                  { v: "reschedule", l: "Ingin ubah jadwal" },
                  { v: "price", l: "Harga tidak sesuai" },
                  { v: "found_alternative", l: "Menemukan alternatif" },
                  { v: "other", l: "Alasan lain" },
                ].map((r) => (
                  <button
                    key={r.v}
                    type="button"
                    onClick={() => setCancelReason(r.v)}
                    className={`h-10 rounded-btn text-sm font-semibold transition-all ${
                      cancelReason === r.v
                        ? "bg-ink-900 text-white"
                        : "bg-surface text-ink-700 hover:bg-line"
                    }`}
                  >
                    {r.l}
                  </button>
                ))}
              </div>
              {cancelReason === "other" && (
                <textarea
                  value={cancelText}
                  onChange={(e) => setCancelText(e.target.value)}
                  rows={3}
                  placeholder="Tuliskan alasanmu..."
                  className="mb-4 w-full rounded-btn border border-line bg-canvas px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-link"
                />
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => setCancelOpen(false)}
                  className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
                >
                  Batal
                </button>
                <button
                  onClick={handleCancel}
                  disabled={
                    !cancelReason ||
                    cancelling ||
                    (cancelReason === "other" && !cancelText)
                  }
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  {cancelling ? "Memproses..." : "Konfirmasi"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialog konfirmasi hapus ulasan */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center"
          onClick={() => setDeleteConfirm(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-canvas p-6 shadow-float md:mx-auto md:max-w-sm md:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-2 text-lg font-bold text-ink-900">Hapus ulasan?</p>
            <p className="mb-5 text-sm text-ink-500">
              Ulasan yang dihapus tidak dapat dipulihkan dan tidak akan dihitung
              dalam rating Mitra.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteConfirm(false)}
                className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteReview}
                className="h-11 flex-1 rounded-btn bg-danger text-sm font-semibold text-white hover:bg-danger/90"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog kamera */}
      <AnimatePresence>
        {cameraOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col bg-ink-900"
          >
            <div className="flex shrink-0 items-center gap-3 px-4 py-3">
              <button
                onClick={() => setCameraOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white"
                aria-label="Tutup"
              >
                <X size={20} strokeWidth={2} aria-hidden="true" />
              </button>
              <p className="text-sm font-semibold text-white">
                Foto bukti ({proofCount}/3 sudah diunggah)
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <CameraCapture
                onCapture={handleUploadProof}
                onCancel={() => setCameraOpen(false)}
                hint="Pastikan Mitra terlihat sedang bekerja di foto."
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900 px-5 py-3 text-sm font-medium text-white shadow-float"
            role="status"
          >
            <CheckCircle size={15} strokeWidth={2} aria-hidden="true" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
