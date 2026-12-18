import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  Camera,
  CheckCircle,
  ChevronLeft,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  X,
} from "lucide-react";
import {
  acceptOrderRequest,
  cancelByPartnerRequest,
  claimAbsentRequest,
  confirmCompleteRequest,
  getPartnerOrderRequest,
  openChatWithCustomerRequest,
  partnerArriveRequest,
  rejectOrderRequest,
  requestDurationChangeRequest,
  startWorkRequest,
  uploadPartnerProofRequest,
} from "../api";
import { useGeolocation } from "../../../hooks/useGeolocation";
import { useCountdown } from "../../../hooks/useCountdown";
import { useOrderRealtime } from "../../../hooks/useOrderRealtime";
import OrderStatusBadge from "../components/OrderStatusBadge";
import SlideToConfirm from "../components/SlideToConfirm";
import CameraCapture from "../components/CameraCapture";
import { formatRupiah, UNIT_LABELS } from "../../../lib/format";

const REJECT_REASONS = [
  { v: "unavailable", l: "Sedang tidak tersedia" },
  { v: "too_far", l: "Jarak terlalu jauh" },
  { v: "out_of_expertise", l: "Di luar keahlian" },
  { v: "schedule_conflict", l: "Jadwal bentrok" },
  { v: "other", l: "Alasan lain" },
];

export default function PartnerOrderDetailPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { coords } = useGeolocation();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectText, setRejectText] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelText, setCancelText] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [proofUploaded, setProofUploaded] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [durationModalOpen, setDurationModalOpen] = useState(false);
  const [wantsExtraDuration, setWantsExtraDuration] = useState(false);
  const [extraDuration, setExtraDuration] = useState("1");
  const [arriving, setArriving] = useState(false);
  const [claiming, setClaiming] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  const load = useCallback(() => {
    getPartnerOrderRequest(code, coords)
      .then(setOrder)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [code, coords?.lat]);

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  useOrderRealtime(code, load);

  const handle = async (fn, msg) => {
    try {
      await fn();
      showToast(msg);
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Terjadi kesalahan.");
    }
  };

  const etaCountdown = useCountdown(order?.eta_arrival_at ?? null);
  const waitCountdown = useCountdown(order?.waiting_timeout_at ?? null);

  if (loading)
    return (
      <div className="flex flex-col gap-4 px-4 py-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    );
  if (!order)
    return (
      <div className="px-4 py-10 text-center text-sm text-ink-500">
        Pesanan tidak ditemukan.
      </div>
    );

  const hasPartnerProof = proofUploaded || order.partner_proof_uploaded;
  const hasCustomerProofs = (order.customer_proofs_count ?? 0) >= 3;
  const canConfirmCompletion = hasPartnerProof && hasCustomerProofs;

  const handleProofCapture = async (file) => {
    setUploading(true);
    setCameraOpen(false);
    try {
      await uploadPartnerProofRequest(code, file, coords);
      setProofUploaded(true);
      showToast("Foto konfirmasi berhasil diunggah.");
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Gagal mengunggah foto.");
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmComplete = async () => {
    if (!hasPartnerProof) {
      showToast("Upload foto konfirmasi terlebih dahulu.");
      return;
    }
    if (!hasCustomerProofs) {
      showToast(
        "Customer harus mengunggah minimal 3 foto bukti terlebih dahulu.",
      );
      return;
    }
    try {
      const { message } = await confirmCompleteRequest(code);
      showToast(message);
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Gagal mengonfirmasi.");
    }
  };

  const handleOpenChat = async () => {
    try {
      const { uuid } = await openChatWithCustomerRequest(code);
      navigate(`/partner/chat/${uuid}`);
    } catch {
      showToast("Gagal membuka chat.");
    }
  };

  const handleArrive = async () => {
    if (!coords) {
      showToast("Aktifkan lokasi perangkat untuk menekan tombol ini.");
      return;
    }
    setArriving(true);
    try {
      const res = await partnerArriveRequest(code, coords);
      showToast(res.message ?? "Berhasil. Waktu tunggu dimulai.");
      load();
    } catch (err) {
      showToast(
        err.response?.data?.message ??
          "Gagal. Pastikan kamu berada dekat lokasi order.",
      );
    } finally {
      setArriving(false);
    }
  };

  const handleClaimAbsent = async () => {
    if (!coords) {
      showToast("Aktifkan lokasi perangkat untuk mengajukan klaim.");
      return;
    }
    setClaiming(true);
    try {
      const res = await claimAbsentRequest(code, coords);
      showToast(res.message ?? "Klaim diajukan.");
      load();
    } catch (err) {
      showToast(err.response?.data?.message ?? "Gagal mengajukan klaim.");
    } finally {
      setClaiming(false);
    }
  };

  const handleStartOrRequestDuration = async () => {
    const additional = Number(extraDuration);
    if (
      wantsExtraDuration &&
      (!Number.isInteger(additional) || additional < 1 || additional > 1440)
    ) {
      showToast("Masukkan tambahan durasi antara 1 sampai 1.440 satuan.");
      return;
    }

    setStarting(true);
    try {
      if (wantsExtraDuration) {
        await requestDurationChangeRequest(code, additional);
        showToast(
          "Permintaan tambahan durasi dikirim. Tunggu keputusan Customer.",
        );
      } else {
        const result = await startWorkRequest(code, coords);
        showToast(result.message ?? "Pekerjaan dimulai.");
      }
      setDurationModalOpen(false);
      setWantsExtraDuration(false);
      load();
    } catch (err) {
      showToast(
        err.response?.data?.message ?? "Gagal memproses durasi pekerjaan.",
      );
    } finally {
      setStarting(false);
    }
  };

  const isCashInfo = order.dp_paid;

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md">
        <button
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 hover:bg-line"
          aria-label="Kembali"
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className="text-base font-bold text-ink-900">Detail Pesanan</h1>
      </header>

      <div className="mx-auto max-w-2xl px-4 pb-32 pt-4 space-y-4">
        <div className="rounded-2xl bg-canvas p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-ink-900">
                {order.service_title}
              </p>
              <p className="text-xs text-ink-500 mt-0.5">{order.code}</p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>
          <div className="mt-3 flex flex-col gap-1 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-500">Customer</span>
              <span className="font-semibold">{order.customer?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-500">Durasi</span>
              <span className="font-semibold">
                {order.duration}{" "}
                {UNIT_LABELS[order.price_unit] ?? order.price_unit}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-500">Total</span>
              <span className="font-bold">{formatRupiah(order.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-500">Pemasukan bersih</span>
              <span className="font-bold text-success">
                {formatRupiah(order.partner_net)}
              </span>
            </div>
            {order.eta && (
              <div className="mt-2 rounded-btn bg-surface p-2 text-xs text-ink-700">
                ETA: {order.eta.label} ({order.eta.distance_km} km) - perkiraan
              </div>
            )}
          </div>
        </div>

        {/* Panel ETA saat dalam perjalanan */}
        {order.status === "on_the_way" && order.eta_arrival_at && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Clock
                size={16}
                strokeWidth={1.75}
                className="text-link"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-ink-900">
                Perkiraan waktu tiba
              </p>
            </div>
            {etaCountdown.isExpired ? (
              <div className="rounded-btn bg-accent-light px-3 py-2 text-xs font-semibold text-accent-dark">
                Kamu seharusnya sudah tiba. Hubungi Customer bila ada kendala.
              </div>
            ) : (
              <>
                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tabular-nums tracking-tight text-link">
                    {etaCountdown.label}
                  </span>
                  <span className="text-xs text-ink-500">
                    sisa waktu perjalanan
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
            {order.eta && (
              <p className="mt-2 text-xs text-ink-400">
                Jarak estimasi {order.eta.distance_km} km. Perkiraan dapat
                berubah.
              </p>
            )}
          </div>
        )}

        {/* Lokasi (hanya tampil setelah diterima) */}
        {order.location?.address_detail && (
          <div className="rounded-2xl bg-canvas p-4 shadow-sm">
            <p className="text-sm font-bold text-ink-900 mb-2">
              Lokasi pekerjaan
            </p>
            <p className="text-sm text-ink-700">
              {order.location.address_detail}
            </p>
            {order.location.landmark && (
              <p className="text-xs text-ink-500">
                Patokan: {order.location.landmark}
              </p>
            )}
            {order.location.notes && (
              <p className="text-xs text-ink-500">
                Catatan: {order.location.notes}
              </p>
            )}
            {order.location.maps_url && (
              <a
                href={order.location.maps_url}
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

        {/* Aksi */}
        <div className="flex flex-col gap-2">
          {order.status === "waiting_confirmation" && (
            <>
              <button
                onClick={async () => {
                  setAccepting(true);
                  await handle(
                    () => acceptOrderRequest(code),
                    "Pesanan diterima. Menuju lokasi.",
                  );
                  setAccepting(false);
                }}
                disabled={accepting}
                className="h-12 rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                {accepting ? "Memproses..." : "Terima Pesanan"}
              </button>
              <button
                onClick={() => setRejectOpen(true)}
                className="h-11 rounded-btn border border-line text-sm font-semibold text-danger hover:bg-brand-light"
              >
                Tolak Pesanan
              </button>
            </>
          )}

          {order.status === "on_the_way" && (
            <>
              <button
                onClick={handleArrive}
                disabled={arriving}
                className="h-12 rounded-btn bg-brand font-semibold text-sm text-white hover:bg-brand-hover disabled:opacity-50"
              >
                {arriving ? "Memproses..." : "Saya Sudah Tiba di Lokasi"}
              </button>
              {!coords && (
                <p className="text-center text-xs text-ink-500">
                  Aktifkan lokasi perangkat untuk menekan tombol ini.
                </p>
              )}
              <button
                onClick={() => setCancelOpen(true)}
                className="h-10 rounded-btn border border-line text-sm font-semibold text-danger hover:bg-brand-light"
              >
                Batalkan (ada kendala)
              </button>
            </>
          )}

          {order.status === "partner_arrived" && (
            <div className="rounded-2xl bg-canvas p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <MapPin
                  size={16}
                  strokeWidth={2}
                  className="text-brand"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-ink-900">
                  Kamu sudah tiba — menunggu Customer
                </p>
              </div>

              {order.customer_at_location ? (
                <div className="rounded-btn bg-green-50 px-3 py-2 text-xs font-semibold text-success">
                  Customer sudah mengonfirmasi keberadaannya. Mulai pekerjaan
                  sekarang!
                  {order.duration_change_request?.status === "rejected" &&
                    " Customer menolak tambahan waktu; durasi awal tetap berlaku."}
                  {order.duration_change_request?.status === "expired" &&
                    " Waktu persetujuan habis; durasi awal tetap berlaku."}
                </div>
              ) : order.customer_absent_claimed ? (
                <div className="rounded-btn bg-brand-light px-3 py-2 text-xs font-semibold text-danger">
                  Klaim sudah diajukan. Pesanan sedang diproses pembatalan.
                </div>
              ) : (
                <>
                  {/* Hitung mundur */}
                  <div>
                    {waitCountdown.isExpired ? (
                      <p className="text-sm font-semibold text-danger">
                        Waktu tunggu sudah habis. Kamu dapat mengajukan klaim.
                      </p>
                    ) : (
                      <>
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
                              width: `${Math.min(100, Math.max(0, (waitCountdown.totalSeconds / (15 * 60)) * 100))}%`,
                            }}
                            transition={{ duration: 1, ease: "linear" }}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Info kompensasi */}
                  {order.payment_method === "xendit" && order.dp_amount > 0 && (
                    <div className="rounded-btn bg-link-light px-3 py-2 text-xs text-link-dark">
                      Jika Customer tidak hadir dan klaim diterima, kamu
                      mendapat kompensasi sebagian DP. Klaim hanya dapat
                      diajukan dari dalam radius lokasi.
                    </div>
                  )}
                  {order.payment_method === "cash" && (
                    <div className="rounded-btn bg-surface px-3 py-2 text-xs text-ink-700">
                      Order tunai: pembatalan tanpa kompensasi.
                    </div>
                  )}

                  <p className="text-xs font-semibold text-danger">
                    ⚠ Klaim yang tidak benar dapat dikenai sanksi penangguhan
                    akun.
                  </p>

                  <button
                    type="button"
                    onClick={handleClaimAbsent}
                    disabled={claiming || !waitCountdown.isExpired}
                    className="h-11 w-full rounded-btn bg-danger font-semibold text-sm text-white hover:bg-danger/90 active:scale-[0.98] disabled:opacity-50"
                  >
                    {claiming
                      ? "Memproses..."
                      : waitCountdown.isExpired
                        ? "Customer Tidak Ada di Lokasi"
                        : `Klaim aktif setelah ${waitCountdown.label}`}
                  </button>
                  {!coords && (
                    <p className="text-center text-xs text-ink-500">
                      Aktifkan lokasi perangkat untuk mengajukan klaim.
                    </p>
                  )}
                </>
              )}

              {/* Tombol mulai pekerjaan (bila Customer sudah konfirmasi) */}
              {order.customer_at_location && (
                <button
                  onClick={() => {
                    setWantsExtraDuration(false);
                    setDurationModalOpen(true);
                  }}
                  className="h-12 w-full rounded-btn bg-link font-semibold text-sm text-white hover:bg-link-hover disabled:opacity-50"
                >
                  Mulai pekerjaan
                </button>
              )}
              <button
                onClick={() => setCancelOpen(true)}
                className="h-10 w-full rounded-btn border border-line text-xs font-semibold text-danger hover:bg-brand-light"
              >
                Batalkan (ada kendala)
              </button>
            </div>
          )}

          {order.status === "waiting_duration_approval" &&
            order.duration_change_request?.status === "pending" && (
              <div className="rounded-2xl border-2 border-accent-muted bg-canvas p-4 shadow-sm">
                <p className="text-sm font-bold text-ink-900">
                  Menunggu persetujuan Customer
                </p>
                <p className="mt-1 text-xs text-ink-600">
                  Pekerjaan belum dimulai. Kamu belum dapat memulai sampai
                  Customer menyetujui atau menolak tambahan durasi.
                </p>
                <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-ink-500">Tambahan</span>
                    <span className="font-semibold">
                      {order.duration_change_request.extra_duration}{" "}
                      {UNIT_LABELS[order.price_unit] ?? order.price_unit}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between gap-3">
                    <span className="text-ink-500">Biaya tambahan</span>
                    <span className="font-semibold">
                      {formatRupiah(order.duration_change_request.extra_amount)}
                    </span>
                  </div>
                </div>
              </div>
            )}

          {order.status === "in_progress" && (
            <div className="rounded-2xl bg-canvas p-4 shadow-sm space-y-3">
              <p className="text-sm font-bold text-ink-900">
                Konfirmasi selesai
              </p>
              <div className="rounded-btn bg-link-light p-3 text-sm text-link-dark">
                Pastikan kamu menerima <strong>{isCashInfo}</strong> dari
                Customer. Konfirmasi selesai aktif setelah Customer mengunggah
                minimal 3 foto bukti dan Mitra mengunggah foto konfirmasi.
              </div>
              {!hasPartnerProof && !order.partner_confirmed && (
                <button
                  onClick={() => setCameraOpen(true)}
                  disabled={uploading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-btn bg-brand font-semibold text-white hover:bg-brand-hover active:scale-95 disabled:opacity-50"
                >
                  <Camera size={16} strokeWidth={2} aria-hidden="true" />
                  {uploading
                    ? "Mengunggah..."
                    : "Foto Customer sebagai Konfirmasi"}
                </button>
              )}
              {!hasCustomerProofs && (
                <p className="text-xs font-medium text-ink-500">
                  Bukti Customer: {order.customer_proofs_count ?? 0}/3 foto
                </p>
              )}
              <SlideToConfirm
                label="Geser untuk selesai"
                onConfirm={handleConfirmComplete}
                disabled={!canConfirmCompletion || order.partner_confirmed}
              />
            </div>
          )}

          <button
            onClick={handleOpenChat}
            className="flex h-11 items-center justify-center gap-2 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
          >
            <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
            Chat dengan Customer
          </button>
        </div>
      </div>

      {/* Dialog pengaturan durasi awal atau tambahan */}
      <AnimatePresence>
        {durationModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/50"
          >
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="w-full rounded-t-3xl bg-canvas p-6"
            >
              <p className="text-lg font-bold text-ink-900">
                Pilih durasi sebelum mulai
              </p>
              <p className="mt-1 text-sm text-ink-500">
                Tentukan apakah durasi awal cukup atau perlu mengajukan tambahan
                waktu kepada Customer.
              </p>
              <label className="mt-4 flex items-start gap-3 rounded-xl bg-surface p-3">
                <input
                  type="radio"
                  name="work-duration-choice"
                  checked={!wantsExtraDuration}
                  onChange={() => setWantsExtraDuration(false)}
                  className="mt-0.5 h-4 w-4 accent-brand"
                />
                <span className="text-sm text-ink-800">
                  <strong className="block">Gunakan durasi awal</strong>
                  {order.duration}{" "}
                  {UNIT_LABELS[order.price_unit] ?? order.price_unit} ·{" "}
                  {formatRupiah(order.total)}
                </span>
              </label>
              <label className="mt-2 flex items-start gap-3 rounded-xl bg-surface p-3">
                <input
                  type="radio"
                  name="work-duration-choice"
                  checked={wantsExtraDuration}
                  onChange={() => setWantsExtraDuration(true)}
                  className="mt-0.5 h-4 w-4 accent-brand"
                />
                <span className="text-sm font-semibold text-ink-800">
                  Ajukan tambahan durasi kepada Customer
                </span>
              </label>
              {wantsExtraDuration && (
                <div className="mt-3">
                  <label
                    htmlFor="extra-duration"
                    className="mb-1 block text-sm font-semibold text-ink-700"
                  >
                    Tambahan durasi (
                    {UNIT_LABELS[order.price_unit] ?? order.price_unit})
                  </label>
                  <input
                    id="extra-duration"
                    type="number"
                    min="1"
                    max="1440"
                    step="1"
                    value={extraDuration}
                    onChange={(event) => setExtraDuration(event.target.value)}
                    className="h-11 w-full rounded-btn border border-line bg-canvas px-3 text-sm font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-link"
                  />
                  <p className="mt-2 text-sm text-ink-600">
                    Tambahan biaya:{" "}
                    <strong>
                      {formatRupiah(
                        order.price_amount * (Number(extraDuration) || 0),
                      )}
                    </strong>
                  </p>
                  <p className="mt-1 text-xs text-ink-500">
                    Pekerjaan hanya dimulai jika Customer menyetujui. Jika
                    ditolak atau permintaan kedaluwarsa, durasi awal tetap
                    berlaku.
                  </p>
                </div>
              )}
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDurationModalOpen(false);
                    setWantsExtraDuration(false);
                  }}
                  className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleStartOrRequestDuration}
                  disabled={starting}
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  {starting
                    ? "Memproses..."
                    : wantsExtraDuration
                      ? "Kirim permintaan ke Customer"
                      : "Mulai pekerjaan"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialog tolak */}
      <AnimatePresence>
        {rejectOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/50"
          >
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="w-full rounded-t-3xl bg-canvas p-6"
            >
              <p className="text-lg font-bold text-ink-900 mb-4">
                Tolak pesanan?
              </p>
              <div className="flex flex-col gap-2 mb-4">
                {REJECT_REASONS.map((r) => (
                  <button
                    key={r.v}
                    onClick={() => setRejectReason(r.v)}
                    className={`h-10 rounded-btn text-sm font-semibold ${rejectReason === r.v ? "bg-ink-900 text-white" : "bg-surface text-ink-700 hover:bg-line"}`}
                  >
                    {r.l}
                  </button>
                ))}
              </div>
              {rejectReason === "other" && (
                <textarea
                  value={rejectText}
                  onChange={(e) => setRejectText(e.target.value)}
                  rows={3}
                  placeholder="Tuliskan alasan..."
                  className="w-full rounded-btn border border-line bg-canvas px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-link"
                />
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => setRejectOpen(false)}
                  className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    setRejecting(true);
                    await handle(
                      () =>
                        rejectOrderRequest(code, {
                          reason_code: rejectReason,
                          reason_text: rejectText || null,
                        }),
                      "Pesanan ditolak.",
                    );
                    setRejecting(false);
                    setRejectOpen(false);
                  }}
                  disabled={
                    !rejectReason ||
                    rejecting ||
                    (rejectReason === "other" && !rejectText)
                  }
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  {rejecting ? "Memproses..." : "Tolak"}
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
            className="fixed inset-0 z-50 flex items-end bg-ink-900/50"
          >
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="w-full rounded-t-3xl bg-canvas p-6"
            >
              <p className="text-lg font-bold text-ink-900 mb-2">
                Batalkan karena kendala?
              </p>
              <p className="text-sm text-ink-500 mb-4">
                DP Customer akan dikembalikan otomatis.
              </p>
              <textarea
                value={cancelText}
                onChange={(e) => setCancelText(e.target.value)}
                rows={3}
                placeholder="Jelaskan kendala yang dialami..."
                className="w-full rounded-btn border border-line bg-canvas px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-link"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setCancelOpen(false)}
                  className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    setCancelling(true);
                    await handle(
                      () => cancelByPartnerRequest(code, cancelText),
                      "Pesanan dibatalkan.",
                    );
                    setCancelling(false);
                    setCancelOpen(false);
                  }}
                  disabled={!cancelText || cancelling}
                  className="h-11 flex-1 rounded-btn bg-brand text-sm font-semibold text-white disabled:opacity-50"
                >
                  {cancelling ? "Memproses..." : "Konfirmasi"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialog kamera */}
      <AnimatePresence>
        {cameraOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-ink-900 flex flex-col"
          >
            <div className="flex shrink-0 items-center gap-3 px-4 py-3">
              <button
                onClick={() => setCameraOpen(false)}
                className="h-10 w-10 flex items-center justify-center rounded-full bg-white/10 text-white"
                aria-label="Tutup"
              >
                <X size={20} strokeWidth={2} aria-hidden="true" />
              </button>
              <p className="text-sm font-semibold text-white">
                Foto Customer sebagai konfirmasi selesai
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <CameraCapture
                onCapture={handleProofCapture}
                onCancel={() => setCameraOpen(false)}
                hint="Pastikan wajah Customer terlihat. Minta persetujuan Customer sebelum memotret."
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
