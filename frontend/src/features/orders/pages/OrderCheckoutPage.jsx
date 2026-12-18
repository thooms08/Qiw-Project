import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Clock, ExternalLink, Info, MapPin } from "lucide-react";
import { getServiceRequest } from "../../catalog/api";
import { createOrderRequest, getOrderQuoteRequest } from "../api";
import { getProfileRequest } from "../../profile/api";
import PriceSummary from "../components/PriceSummary";
import Input from "../../../components/ui/Input";
import Alert from "../../../components/ui/Alert";
import MapPicker from "../../../components/ui/MapPicker";
import { formatRupiah, UNIT_LABELS } from "../../../lib/format";

const DEFAULT_MIN_DP = 10000;
const DEFAULT_MIN_ORDER_TOTAL_FOR_DP = 50000;

function generateRequestId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function buildQuoteFromService(
  service,
  unit,
  duration,
  paymentMethod,
  minDp = DEFAULT_MIN_DP,
  minOrderTotalForDp = DEFAULT_MIN_ORDER_TOTAL_FOR_DP,
) {
  if (!service?.price || !duration) return null;

  const rateMap = {
    minute: Number(service.price.per_minute ?? 0),
    hour: Number(service.price.per_hour ?? 0),
    day: Number(service.price.per_day ?? 0),
  };
  const rate = rateMap[unit] ?? Number(service.price.per_hour ?? 0);
  const subtotal = Math.ceil(rate * duration);
  const total = subtotal;
  const potentialDpAmount = Math.floor(total * 0.4);
  const dpAmount = paymentMethod === "xendit" ? potentialDpAmount : 0;
  const remainingAmount = total - dpAmount;
  const isDpAvailable =
    total >= minOrderTotalForDp && potentialDpAmount >= minDp;

  return {
    rate,
    price_unit: unit,
    duration,
    payment_method: paymentMethod,
    subtotal,
    total,
    dp_amount: dpAmount,
    remaining_amount: remainingAmount,
    minimum_dp: minDp,
    minimum_order_total_for_dp: minOrderTotalForDp,
    is_dp_available: isDpAvailable,
    is_total_valid: total > 0,
    is_dp_valid: paymentMethod !== "xendit" || isDpAvailable,
    eta: null,
  };
}

function getDpUnavailableMessage(quote) {
  if (quote.total < quote.minimum_order_total_for_dp) {
    return `DP hanya tersedia untuk total pesanan minimal ${formatRupiah(quote.minimum_order_total_for_dp)}. Pilih Tunai.`;
  }
  return `Minimal DP ${formatRupiah(quote.minimum_dp)} untuk pembayaran online. Pilih Tunai.`;
}

export default function OrderCheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [customerLocation, setCustomerLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(true);

  const unit = service?.price.base_unit ?? "hour";
  const duration = Math.max(1, Number(service?.price.min_duration ?? 1));
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [scheduleType, setScheduleType] = useState("asap");
  const [scheduledAt, setScheduledAt] = useState("");
  const [notes, setNotes] = useState("");
  const [tosAgreed, setTosAgreed] = useState(false);

  const [backendQuote, setBackendQuote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const submittingRef = useRef(false);
  const clientRequestIdRef = useRef(null);
  const errorAlertRef = useRef(null);
  const scheduleSectionRef = useRef(null);

  useEffect(() => {
    let active = true;

    getServiceRequest(slug)
      .then(({ service: s }) => {
        if (!active) return;
        setService(s);
      })
      .catch(() => {
        if (active) setError("Layanan tidak ditemukan.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    setLocationLoading(true);
    getProfileRequest()
      .then((profile) => setCustomerLocation(profile?.location ?? null))
      .catch(() => setCustomerLocation(null))
      .finally(() => setLocationLoading(false));
  }, []);

  useEffect(() => {
    if (!service?.id || !duration) return undefined;

    const controller = new AbortController();

    getOrderQuoteRequest(
      {
        service_id: service.id,
        payment_method: paymentMethod,
      },
      controller.signal,
    )
      .then((data) => setBackendQuote(data))
      .catch((err) => {
        if (err.name !== "CanceledError" && err.code !== "ERR_CANCELED") {
          setBackendQuote(null);
        }
      });

    return () => controller.abort();
  }, [service?.id, unit, duration, paymentMethod]);

  const quote = useMemo(() => {
    const matchesCurrent =
      backendQuote &&
      backendQuote.price_unit === unit &&
      Number(backendQuote.duration) === Number(duration) &&
      backendQuote.payment_method === paymentMethod;

    if (matchesCurrent) return backendQuote;
    return buildQuoteFromService(
      service,
      unit,
      duration,
      paymentMethod,
      backendQuote?.minimum_dp ?? DEFAULT_MIN_DP,
      backendQuote?.minimum_order_total_for_dp ??
        DEFAULT_MIN_ORDER_TOTAL_FOR_DP,
    );
  }, [backendQuote, service, unit, duration, paymentMethod]);

  const scrollToTarget = (ref) => {
    if (!ref?.current) return;
    ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    if (!quote || !quote.is_total_valid) {
      setError("Harga layanan belum valid. Periksa satuan dan durasi.");
      scrollToTarget(errorAlertRef);
      return;
    }

    if (paymentMethod === "xendit" && !quote.is_dp_valid) {
      setError(getDpUnavailableMessage(quote));
      scrollToTarget(errorAlertRef);
      return;
    }

    if (scheduleType === "scheduled" && !scheduledAt) {
      setFieldErrors({ scheduled_at: "Pilih tanggal dan jam pelaksanaan." });
      setError("Pilih tanggal dan jam pelaksanaan.");
      scrollToTarget(scheduleSectionRef);
      return;
    }

    if (!customerLocation?.is_complete) {
      setError(
        "Lokasi profil kamu belum lengkap. Buka halaman Profil dan isi alamat serta titik lokasi terlebih dahulu.",
      );
      scrollToTarget(errorAlertRef);
      return;
    }

    if (!tosAgreed) {
      setFieldErrors({
        tos_agreed: "Setujui Syarat dan Ketentuan terlebih dahulu.",
      });
      setError("Setujui Syarat dan Ketentuan terlebih dahulu.");
      return;
    }

    if (!clientRequestIdRef.current) {
      clientRequestIdRef.current = generateRequestId();
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    setFieldErrors({});

    try {
      const payload = {
        service_id: service.id,
        payment_method: paymentMethod,
        schedule_type: scheduleType,
        scheduled_at: scheduleType === "scheduled" ? scheduledAt : null,
        location_notes: notes || null,
        tos_agreed: true,
        client_request_id: clientRequestIdRef.current,
      };

      const result = await createOrderRequest(payload);

      if (result.invoice_url) {
        window.location.href = result.invoice_url;
      } else {
        navigate(`/beranda/pesanan/${result.order_code}`);
      }
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se))
          m[k] = Array.isArray(v) ? v[0] : v;
        setFieldErrors(m);
        setError("Periksa kembali isian yang ditandai.");
        if (m.scheduled_at) scrollToTarget(scheduleSectionRef);
        else scrollToTarget(errorAlertRef);
      } else {
        setError(
          err.response?.data?.message ?? "Gagal membuat pesanan. Coba lagi.",
        );
        if (err.response?.data?.error_code === "location_incomplete") {
          setError(
            "Lokasi profil belum lengkap. Lengkapi di halaman Profil sebelum memesan.",
          );
        }
        scrollToTarget(errorAlertRef);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6">
        <div className="flex flex-col gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-surface"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <p className="text-ink-500">{error || "Layanan tidak ditemukan."}</p>
        <button
          onClick={() => navigate(-1)}
          className="mt-4 text-sm font-semibold text-link hover:underline"
        >
          Kembali
        </button>
      </div>
    );
  }

  const locationReady = !locationLoading && customerLocation?.is_complete;
  const priceReady = Boolean(quote && quote.is_total_valid);
  const dpValid = Boolean(quote && quote.is_dp_valid);
  const canSubmit =
    !submitting && priceReady && dpValid && tosAgreed && locationReady;

  let disabledHint = "";
  if (!locationReady && !locationLoading) {
    disabledHint = "Lokasi profil belum lengkap. Lengkapi di halaman Profil.";
  } else if (!priceReady) {
    disabledHint = "Menunggu perhitungan biaya layanan.";
  } else if (paymentMethod === "xendit" && !dpValid) {
    disabledHint = getDpUnavailableMessage(quote);
  } else if (!tosAgreed) {
    disabledHint = "Setujui Syarat dan Ketentuan untuk melanjutkan.";
  }

  const submitLabel = (() => {
    if (submitting) return "Memproses...";
    if (!locationReady && !locationLoading) return "Lokasi belum lengkap";
    if (!priceReady) return "Menghitung biaya...";
    if (paymentMethod === "xendit")
      return `Pesan dan Bayar DP ${formatRupiah(quote.dp_amount)}`;
    return "Pesan (Bayar Tunai di Tempat)";
  })();

  const payNowText = (() => {
    if (!priceReady) return "Menghitung...";
    if (paymentMethod === "xendit") return formatRupiah(quote.dp_amount);
    return "Bayar tunai di tempat";
  })();

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 hover:bg-line active:scale-95"
          aria-label="Kembali"
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className="text-base font-bold text-ink-900">Pesan Layanan</h1>
      </header>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mx-auto max-w-2xl px-4 pb-8 pt-4"
      >
        <div ref={errorAlertRef}>
          {error && (
            <Alert variant="error" className="mb-4">
              {error}
            </Alert>
          )}
        </div>

        {/* Info layanan & Mitra */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="text-base font-bold text-ink-900">{service.title}</p>
          <p className="mt-0.5 text-sm text-ink-500">{service.partner?.name}</p>
          {service.partner?.is_verified && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-link-light px-2 py-0.5 text-xs font-semibold text-link-dark">
              Mitra Terverifikasi
            </span>
          )}
        </div>

        {/* Durasi awal yang ditetapkan Mitra */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="text-sm font-bold text-ink-900">
            Durasi awal pengerjaan
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-ink-900">
            {duration} {UNIT_LABELS[unit]}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink-500">
            Durasi dan tarif awal ditetapkan Mitra. Jika perlu tambahan waktu,
            Mitra akan mengajukan biaya melalui aplikasi dan kamu dapat
            menyetujui atau menolaknya.
          </p>
        </div>

        {/* Rincian biaya */}
        <PriceSummary
          service={service}
          unit={unit}
          duration={duration}
          paymentMethod={paymentMethod}
          quote={quote}
          className="mb-4"
        />

        {/* ETA perkiraan tiba */}
        {quote?.eta && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl bg-canvas p-4 shadow-sm">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-link-light">
              <Clock
                size={16}
                strokeWidth={1.75}
                className="text-link"
                aria-hidden="true"
              />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-900">
                Perkiraan Mitra tiba {quote.eta.label} setelah pesanan diterima
              </p>
              <p className="mt-0.5 text-xs text-ink-500">
                Jarak estimasi {quote.eta.distance_km} km. Ini perkiraan dan
                dapat berubah.
              </p>
            </div>
          </div>
        )}

        {/* Metode pembayaran */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">
            Metode pembayaran
          </p>
          <div className="flex flex-col gap-2">
            {[
              {
                value: "cash",
                label: "Tunai",
                desc: "Bayar lunas 100% tunai ke Mitra setelah selesai. Tanpa DP.",
              },
              {
                value: "xendit",
                label: "Bayar Langsung (DP)",
                desc: "Bayar DP 40% via payment gateway. Sisa 60% tunai ke Mitra setelah selesai.",
              },
            ].map((opt) => {
              const dpUnavailable =
                opt.value === "xendit" && priceReady && !quote.is_dp_available;
              const description = dpUnavailable
                ? getDpUnavailableMessage(quote)
                : opt.desc;

              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={dpUnavailable}
                  onClick={() => {
                    clientRequestIdRef.current = null;
                    setPaymentMethod(opt.value);
                  }}
                  className={`flex items-start gap-3 rounded-2xl p-3 text-left transition-all ${
                    dpUnavailable
                      ? "cursor-not-allowed bg-surface opacity-60"
                      : paymentMethod === opt.value
                        ? "bg-link-light ring-2 ring-link"
                        : "bg-surface hover:bg-line"
                  }`}
                >
                  <span
                    className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${paymentMethod === opt.value ? "border-link bg-link" : "border-ink-300 bg-canvas"}`}
                  />
                  <span>
                    <span className="block text-sm font-bold text-ink-900">
                      {opt.label}
                    </span>
                    <span className="text-xs text-ink-500">{description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Jadwal */}
        <div
          ref={scheduleSectionRef}
          className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm"
        >
          <p className="mb-3 text-sm font-bold text-ink-900">Jadwal</p>
          <div className="flex gap-2">
            {[
              { value: "asap", label: "Secepatnya" },
              { value: "scheduled", label: "Jadwalkan" },
            ].map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setScheduleType(o.value)}
                className={`h-10 flex-1 rounded-btn text-sm font-semibold transition-all active:scale-95 ${scheduleType === o.value ? "bg-link text-white" : "bg-surface text-ink-700 hover:bg-line"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {scheduleType === "scheduled" && (
            <Input
              id="scheduled_at"
              type="datetime-local"
              label="Tanggal & jam"
              className="mt-3"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              error={fieldErrors.scheduled_at}
            />
          )}
        </div>

        {/* Lokasi pengiriman — pratinjau dari profil */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-ink-900">Lokasi pekerjaan</p>
            <Link
              to="/beranda/profil"
              className="text-xs font-semibold text-link hover:underline"
            >
              Ubah di Profil
            </Link>
          </div>

          {locationLoading ? (
            <div className="h-14 animate-pulse rounded-btn bg-surface" />
          ) : customerLocation?.is_complete ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-start gap-2 rounded-btn bg-green-50 p-3">
                <MapPin
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-success"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-900">
                    {customerLocation.address_detail}
                    {customerLocation.landmark
                      ? ` (${customerLocation.landmark})`
                      : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500">
                    {[
                      customerLocation.village_name,
                      customerLocation.district_name,
                      customerLocation.regency_name,
                      customerLocation.province_name,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-400">
                    Koordinat: {customerLocation.latitude?.toFixed(5)},{" "}
                    {customerLocation.longitude?.toFixed(5)}
                  </p>
                </div>
              </div>

              {/* Mini-map read-only — konfirmasi visual titik lokasi */}
              {customerLocation.latitude != null &&
                customerLocation.longitude != null && (
                  <MapPicker
                    lat={customerLocation.latitude}
                    lng={customerLocation.longitude}
                    onChange={null}
                    height="200px"
                    disabled
                  />
                )}
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-btn bg-brand-light p-3">
              <MapPin
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0 text-danger"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-danger">
                  Lokasi belum diisi
                </p>
                <p className="mt-0.5 text-xs text-ink-700">
                  Kamu perlu melengkapi alamat dan titik lokasi di halaman
                  Profil sebelum bisa memesan.
                </p>
                <Link
                  to="/beranda/profil"
                  className="mt-2 inline-block rounded-btn bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
                >
                  Lengkapi sekarang
                </Link>
              </div>
            </div>
          )}

          {/* Catatan opsional untuk Mitra */}
          {customerLocation?.is_complete && (
            <Input
              id="notes"
              label="Catatan untuk Mitra (opsional)"
              className="mt-3"
              value={notes}
              error={fieldErrors.location_notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Parkir di depan gerbang, bell tidak berbunyi, dll."
            />
          )}
        </div>

        {/* Pengingat */}
        <div className="mb-4 flex items-start gap-2 rounded-2xl bg-link-light p-4 text-sm text-link-dark">
          <Info
            size={16}
            strokeWidth={2}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <p>
            Jangan bertransaksi di luar aplikasi. Biaya tambahan hanya berlaku
            setelah kamu menyetujui permintaan di aplikasi. Saat Mitra bekerja,
            kamu wajib memotret minimal 3 foto sebagai bukti.
          </p>
        </div>

        {/* Ruang kosong agar konten terakhir tidak tertutup bilah aksi fixed */}
        <div className="h-48 sm:h-44" aria-hidden="true" />

        {/* Bilah aksi fixed */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 shadow-float backdrop-blur-md">
          <div className="mx-auto max-w-2xl px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
            <div className="mb-2 flex items-center justify-between text-xs sm:text-sm">
              <span className="text-ink-500">
                Total {priceReady ? formatRupiah(quote.total) : "-"}
              </span>
              <span className="font-bold tabular-nums text-ink-900">
                {paymentMethod === "xendit"
                  ? `Bayar sekarang: ${payNowText}`
                  : payNowText}
              </span>
            </div>

            <label className="mb-2.5 flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={tosAgreed}
                onChange={(e) => setTosAgreed(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
                required
              />
              <span className="text-xs leading-snug text-ink-700 sm:text-sm">
                Saya telah membaca dan menyetujui{" "}
                <Link
                  to="/syarat-ketentuan"
                  target="_blank"
                  className="inline-flex items-center gap-0.5 font-semibold text-link hover:underline"
                >
                  Syarat dan Ketentuan{" "}
                  <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
                </Link>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={!canSubmit}
              className="h-12 w-full rounded-btn bg-brand text-sm font-bold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50 sm:h-14 sm:text-base"
            >
              {submitLabel}
            </button>

            {disabledHint && !submitting && (
              <p className="mt-1.5 text-center text-xs text-ink-500">
                {disabledHint}
              </p>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
