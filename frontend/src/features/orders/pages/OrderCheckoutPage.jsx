import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Clock, ExternalLink, Info, MapPin } from 'lucide-react';
import { getServiceRequest } from '../../catalog/api';
import { createOrderRequest, getOrderQuoteRequest } from '../api';
import { useGeolocation } from '../../../hooks/useGeolocation';
import PriceSummary from '../components/PriceSummary';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import Input from '../../../components/ui/Input';
import Alert from '../../../components/ui/Alert';
import { formatRupiah, UNIT_LABELS } from '../../../lib/format';
import RegionSelect from '../../profile/components/RegionSelect';

const UNIT_OPTIONS = [
  { value: 'minute', label: 'Menit' },
  { value: 'hour', label: 'Jam' },
  { value: 'day', label: 'Hari' },
];

const DEFAULT_MIN_DP = 10000;

function generateRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Hitung pratinjau biaya menggunakan rumus identik dengan backend.
 * Dipakai sambil menunggu konfirmasi endpoint /orders/quote agar tidak pernah menampilkan Rp 0.
 */
function buildQuoteFromService(service, unit, duration, paymentMethod, minDp = DEFAULT_MIN_DP) {
  if (!service?.price || !duration) return null;

  const rateMap = {
    minute: Number(service.price.per_minute ?? 0),
    hour: Number(service.price.per_hour ?? 0),
    day: Number(service.price.per_day ?? 0),
  };
  const rate = rateMap[unit] ?? Number(service.price.per_hour ?? 0);
  const subtotal = Math.ceil(rate * duration);
  const total = subtotal;
  const dpAmount = paymentMethod === 'xendit' ? Math.floor(total * 0.4) : 0;
  const remainingAmount = total - dpAmount;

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
    is_total_valid: total > 0,
    is_dp_valid: paymentMethod !== 'xendit' || (dpAmount > 0 && dpAmount >= minDp),
  };
}

export default function OrderCheckoutPage() {
  const { slug } = useParams();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const { coords } = useGeolocation();

  const paramUnit = sp.get('unit');
  const initialUnit = ['minute', 'hour', 'day'].includes(paramUnit) ? paramUnit : 'hour';
  const paramDuration = Number(sp.get('duration'));
  const initialDuration = Number.isInteger(paramDuration) && paramDuration >= 1 ? paramDuration : 1;

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);

  // Form state
  const [unit, setUnit] = useState(initialUnit);
  const [duration, setDuration] = useState(initialDuration);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [scheduleType, setScheduleType] = useState('asap');
  const [scheduledAt, setScheduledAt] = useState('');
  const [tosAgreed, setTosAgreed] = useState(false);

  const [region, setRegion] = useState({ province: null, regency: null, district: null, village: null });
  const [addressDetail, setAddressDetail] = useState('');
  const [landmark, setLandmark] = useState('');
  const [notes, setNotes] = useState('');
  const [manualCoords, setManualCoords] = useState(null);

  const lat = manualCoords?.lat ?? coords?.lat ?? null;
  const lng = manualCoords?.lng ?? coords?.lng ?? null;

  // Quote state (sumber kebenaran tunggal dari backend)
  const [backendQuote, setBackendQuote] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const submittingRef = useRef(false);
  const clientRequestIdRef = useRef(null);

  // Refs untuk scroll otomatis saat validasi gagal
  const errorAlertRef = useRef(null);
  const scheduleSectionRef = useRef(null);
  const locationSectionRef = useRef(null);
  const regionSectionRef = useRef(null);
  const addressDetailRef = useRef(null);

  useEffect(() => {
    let active = true;
    const requestedUnit = sp.get('unit');
    const requestedDuration = Number(sp.get('duration'));

    getServiceRequest(slug)
      .then(({ service: s }) => {
        if (!active) return;
        setService(s);
        const hasValidUnit = ['minute', 'hour', 'day'].includes(requestedUnit);
        const hasValidDuration = Number.isInteger(requestedDuration) && requestedDuration >= 1;
        setUnit(hasValidUnit ? requestedUnit : s.price.base_unit);
        setDuration(hasValidDuration ? requestedDuration : Math.max(1, s.price.min_duration));
      })
      .catch(() => {
        if (active) setError('Layanan tidak ditemukan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, sp]);

  // Sinkronkan ringkasan biaya dengan backend setiap parameter berubah
  useEffect(() => {
    if (!service?.id || !duration) return undefined;

    const controller = new AbortController();

    getOrderQuoteRequest(
      {
        service_id: service.id,
        price_unit: unit,
        duration,
        payment_method: paymentMethod,
        // Kirim koordinat customer bila tersedia untuk kalkulasi ETA
        ...(lat && lng ? { customer_lat: lat, customer_lng: lng } : {}),
      },
      controller.signal
    )
      .then((data) => {
        setBackendQuote(data);
      })
      .catch((err) => {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setBackendQuote(null);
        }
      });

    return () => controller.abort();
  }, [service?.id, unit, duration, paymentMethod, lat, lng]);

  const quote = useMemo(() => {
    const matchesCurrent =
      backendQuote &&
      backendQuote.price_unit === unit &&
      Number(backendQuote.duration) === Number(duration) &&
      backendQuote.payment_method === paymentMethod;

    if (matchesCurrent) return backendQuote;
    return buildQuoteFromService(service, unit, duration, paymentMethod, backendQuote?.minimum_dp ?? DEFAULT_MIN_DP);
  }, [backendQuote, service, unit, duration, paymentMethod]);

  const scrollToTarget = (ref, focus = false) => {
    if (!ref?.current) return;
    ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (focus && typeof ref.current.focus === 'function') {
      window.setTimeout(() => ref.current?.focus({ preventScroll: true }), 250);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    if (!quote || !quote.is_total_valid) {
      setError('Harga layanan belum valid. Periksa satuan dan durasi.');
      scrollToTarget(errorAlertRef);
      return;
    }

    if (paymentMethod === 'xendit' && !quote.is_dp_valid) {
      setError(`Minimal DP Rp ${quote.minimum_dp.toLocaleString('id-ID')} untuk pembayaran online. Tambah durasi atau pilih Tunai.`);
      scrollToTarget(errorAlertRef);
      return;
    }

    if (scheduleType === 'scheduled' && !scheduledAt) {
      setFieldErrors({ scheduled_at: 'Pilih tanggal dan jam pelaksanaan.' });
      setError('Pilih tanggal dan jam pelaksanaan.');
      scrollToTarget(scheduleSectionRef);
      return;
    }

    if (!lat || !lng) {
      setFieldErrors({});
      setError('Titik lokasi wajib diisi. Aktifkan lokasi perangkat kamu.');
      scrollToTarget(locationSectionRef);
      return;
    }

    if (!region.province?.code || !region.regency?.code) {
      const nextErr = {};
      if (!region.province?.code) nextErr.location_province_code = 'Pilih provinsi lokasi pekerjaan.';
      if (!region.regency?.code) nextErr.location_regency_code = 'Pilih kabupaten/kota lokasi pekerjaan.';
      setFieldErrors(nextErr);
      setError('Lengkapi provinsi dan kota/kabupaten lokasi pekerjaan.');
      scrollToTarget(regionSectionRef);
      return;
    }

    if (!addressDetail.trim()) {
      setFieldErrors({ location_address_detail: 'Alamat detail wajib diisi.' });
      setError('Alamat detail wajib diisi.');
      scrollToTarget(addressDetailRef, true);
      return;
    }

    if (!tosAgreed) {
      setError('Setujui Syarat dan Ketentuan terlebih dahulu.');
      return;
    }

    if (!clientRequestIdRef.current) {
      clientRequestIdRef.current = generateRequestId();
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    setFieldErrors({});

    try {
      const payload = {
        service_id: service.id,
        payment_method: paymentMethod,
        duration,
        price_unit: unit,
        schedule_type: scheduleType,
        scheduled_at: scheduleType === 'scheduled' ? scheduledAt : null,
        location_province_code: region.province?.code,
        location_province_name: region.province?.name,
        location_regency_code: region.regency?.code ?? '',
        location_regency_name: region.regency?.name ?? '',
        location_district_code: region.district?.code ?? null,
        location_district_name: region.district?.name ?? null,
        location_village_code: region.village?.code ?? null,
        location_village_name: region.village?.name ?? null,
        location_address_detail: addressDetail,
        location_landmark: landmark || null,
        location_notes: notes || null,
        location_latitude: lat,
        location_longitude: lng,
        tos_agreed: true,
        client_request_id: clientRequestIdRef.current,
      };

      const result = await createOrderRequest(payload);

      if (result.invoice_url) {
        window.location.href = result.invoice_url;
      } else {
        navigate(`/pesanan/${result.order_code}`);
      }
    } catch (err) {
      const se = err.response?.data?.errors;
      if (se) {
        const m = {};
        for (const [k, v] of Object.entries(se)) m[k] = Array.isArray(v) ? v[0] : v;
        setFieldErrors(m);
        setError('Periksa kembali isian yang ditandai.');

        if (m.scheduled_at) scrollToTarget(scheduleSectionRef);
        else if (m.location_latitude || m.location_longitude) scrollToTarget(locationSectionRef);
        else if (m.location_province_code || m.location_regency_code) scrollToTarget(regionSectionRef);
        else if (m.location_address_detail) scrollToTarget(addressDetailRef, true);
        else scrollToTarget(errorAlertRef);
      } else {
        setError(err.response?.data?.message ?? 'Gagal membuat pesanan. Coba lagi.');
        window.setTimeout(() => scrollToTarget(errorAlertRef), 50);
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
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <p className="text-ink-500">{error || 'Layanan tidak ditemukan.'}</p>
        <button onClick={() => navigate(-1)} className="mt-4 text-sm font-semibold text-link hover:underline">
          Kembali
        </button>
      </div>
    );
  }

  const minDuration = Math.max(1, service.price.min_duration);
  const priceReady = Boolean(quote && quote.is_total_valid);
  const dpValid = Boolean(quote && quote.is_dp_valid);
  const canSubmit = !submitting && priceReady && dpValid && tosAgreed;

  let disabledHint = '';
  if (!priceReady) {
    disabledHint = 'Menunggu perhitungan biaya layanan.';
  } else if (paymentMethod === 'xendit' && !dpValid) {
    disabledHint = `Minimal DP Rp ${quote.minimum_dp.toLocaleString('id-ID')} untuk pembayaran online. Tambah durasi atau pilih Tunai.`;
  } else if (!tosAgreed) {
    disabledHint = 'Setujui Syarat dan Ketentuan untuk melanjutkan.';
  }

  const submitLabel = (() => {
    if (submitting) return 'Memproses...';
    if (!priceReady) return 'Menghitung biaya...';
    if (paymentMethod === 'xendit') return `Pesan dan Bayar DP ${formatRupiah(quote.dp_amount)}`;
    return 'Pesan (Bayar Tunai di Tempat)';
  })();

  const payNowText = (() => {
    if (!priceReady) return 'Menghitung...';
    if (paymentMethod === 'xendit') return formatRupiah(quote.dp_amount);
    return 'Bayar tunai di tempat';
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

      <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-2xl px-4 pb-8 pt-4">
        <div ref={errorAlertRef}>
          {error && <Alert variant="error" className="mb-4">{error}</Alert>}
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

        {/* Durasi & satuan */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Durasi layanan</p>
          <SegmentedControl
            options={UNIT_OPTIONS}
            value={unit}
            onChange={(nextUnit) => {
              clientRequestIdRef.current = null;
              setUnit(nextUnit);
            }}
            layoutId="checkout-unit"
          />
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                clientRequestIdRef.current = null;
                setDuration((d) => Math.max(minDuration, d - 1));
              }}
              className="h-11 w-11 rounded-btn bg-surface text-xl font-bold text-ink-700 hover:bg-line active:scale-95"
              aria-label="Kurangi durasi"
            >
              -
            </button>
            <span className="flex-1 text-center text-lg font-bold tabular-nums text-ink-900">
              {duration} {UNIT_LABELS[unit]}
            </span>
            <button
              type="button"
              onClick={() => {
                clientRequestIdRef.current = null;
                setDuration((d) => Math.min(1440, d + 1));
              }}
              className="h-11 w-11 rounded-btn bg-surface text-xl font-bold text-ink-700 hover:bg-line active:scale-95"
              aria-label="Tambah durasi"
            >
              +
            </button>
          </div>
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
              <Clock size={16} strokeWidth={1.75} className="text-link" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-900">
                Perkiraan Mitra tiba {quote.eta.label} setelah pesanan diterima
              </p>
              <p className="mt-0.5 text-xs text-ink-500">
                Jarak estimasi {quote.eta.distance_km} km. Ini perkiraan dan dapat berubah.
              </p>
            </div>
          </div>
        )}

        {/* Metode pembayaran */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Metode pembayaran</p>
          <div className="flex flex-col gap-2">
            {[
              { value: 'cash', label: 'Tunai', desc: 'Bayar lunas 100% tunai ke Mitra setelah selesai. Tanpa DP.' },
              { value: 'xendit', label: 'Bayar Langsung (DP)', desc: 'Bayar DP 40% via payment gateway. Sisa 60% tunai ke Mitra setelah selesai.' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  clientRequestIdRef.current = null;
                  setPaymentMethod(opt.value);
                }}
                className={`flex items-start gap-3 rounded-2xl p-3 text-left transition-all ${
                  paymentMethod === opt.value ? 'bg-link-light ring-2 ring-link' : 'bg-surface hover:bg-line'
                }`}
              >
                <span
                  className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${
                    paymentMethod === opt.value ? 'border-link bg-link' : 'border-ink-300 bg-canvas'
                  }`}
                />
                <span>
                  <span className="block text-sm font-bold text-ink-900">{opt.label}</span>
                  <span className="text-xs text-ink-500">{opt.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Jadwal */}
        <div ref={scheduleSectionRef} className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Jadwal</p>
          <div className="flex gap-2">
            {[
              { value: 'asap', label: 'Secepatnya' },
              { value: 'scheduled', label: 'Jadwalkan' },
            ].map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setScheduleType(o.value)}
                className={`h-10 flex-1 rounded-btn text-sm font-semibold transition-all active:scale-95 ${
                  scheduleType === o.value ? 'bg-link text-white' : 'bg-surface text-ink-700 hover:bg-line'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {scheduleType === 'scheduled' && (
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

        {/* Alamat lokasi */}
        <div ref={locationSectionRef} className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Lokasi pekerjaan</p>

          {/* Titik koordinat */}
          <div className="mb-3 flex items-center gap-2 rounded-btn bg-surface p-3">
            <MapPin size={16} className={lat ? 'text-success' : 'text-ink-300'} strokeWidth={2} aria-hidden="true" />
            <span className="text-sm text-ink-700">
              {lat ? `Koordinat: ${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Aktifkan lokasi untuk mendapat koordinat'}
            </span>
            {!lat && coords && (
              <button
                type="button"
                onClick={() => setManualCoords({ lat: coords.lat, lng: coords.lng })}
                className="ml-auto text-xs font-semibold text-link hover:underline"
              >
                Pakai lokasiku
              </button>
            )}
          </div>

          <div ref={regionSectionRef}>
            <RegionSelect value={region} onChange={setRegion} errors={fieldErrors} prefix="location" />
          </div>
          <div className="mt-3 flex flex-col gap-3">
            <Input
              ref={addressDetailRef}
              id="address_detail"
              label="Alamat detail (jalan, nomor, RT/RW)"
              required
              value={addressDetail}
              onChange={(e) => setAddressDetail(e.target.value)}
              error={fieldErrors.location_address_detail}
              placeholder="Jl. Contoh No. 1 RT 001/002"
            />
            <Input
              id="landmark"
              label="Patokan (opsional)"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Di depan toko ABC"
            />
            <Input
              id="notes"
              label="Catatan untuk Mitra (opsional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Parkir di depan gerbang"
            />
          </div>
        </div>

        {/* Pengingat */}
        <div className="mb-4 flex items-start gap-2 rounded-2xl bg-link-light p-4 text-sm text-link-dark">
          <Info size={16} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>Jangan bertransaksi di luar aplikasi. Saat Mitra bekerja, kamu wajib memotret minimal 3 foto sebagai bukti.</p>
        </div>

        {/* Ruang kosong agar konten terakhir tidak tertutup bilah aksi fixed */}
        <div className="h-48 sm:h-44" aria-hidden="true" />

        {/* Bilah aksi tetap menempel di bawah layar (mobile, tablet, dan desktop) */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 shadow-float backdrop-blur-md">
          <div className="mx-auto max-w-2xl px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
            {/* Ringkasan nominal yang dibayar sekarang */}
            <div className="mb-2 flex items-center justify-between text-xs sm:text-sm">
              <span className="text-ink-500">
                Total {priceReady ? formatRupiah(quote.total) : '-'}
              </span>
              <span className="font-bold tabular-nums text-ink-900">
                {paymentMethod === 'xendit' ? `Bayar sekarang: ${payNowText}` : payNowText}
              </span>
            </div>

            {/* Checkbox Syarat & Ketentuan */}
            <label className="mb-2.5 flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={tosAgreed}
                onChange={(e) => setTosAgreed(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
                required
              />
              <span className="text-xs leading-snug text-ink-700 sm:text-sm">
                Saya telah membaca dan menyetujui{' '}
                <Link
                  to="/syarat-ketentuan"
                  target="_blank"
                  className="inline-flex items-center gap-0.5 font-semibold text-link hover:underline"
                >
                  Syarat dan Ketentuan <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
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
              <p className="mt-1.5 text-center text-xs text-ink-500">{disabledHint}</p>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
