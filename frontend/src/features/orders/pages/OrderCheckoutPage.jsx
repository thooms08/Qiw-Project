import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ChevronLeft, ExternalLink, Info, MapPin } from 'lucide-react';
import { getServiceRequest } from '../../catalog/api';
import { createOrderRequest } from '../api';
import { useGeolocation } from '../../../hooks/useGeolocation';
import { useAuth } from '../../auth/AuthContext';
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

const CANCEL_REASONS = [
  { value: 'wrong_service', label: 'Salah pilih layanan' },
  { value: 'reschedule', label: 'Ingin ubah jadwal' },
  { value: 'price', label: 'Harga tidak sesuai' },
  { value: 'found_alternative', label: 'Menemukan alternatif lain' },
  { value: 'other', label: 'Alasan lain' },
];

export default function OrderCheckoutPage() {
  const { slug } = useParams();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { coords } = useGeolocation();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);

  // Form state
  const [unit, setUnit] = useState(sp.get('unit') || 'hour');
  const [duration, setDuration] = useState(Number(sp.get('duration')) || 1);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [scheduleType, setScheduleType] = useState('asap');
  const [scheduledAt, setScheduledAt] = useState('');
  const [tosAgreed, setTosAgreed] = useState(false);

  const [region, setRegion] = useState({ province: null, regency: null, district: null, village: null });
  const [addressDetail, setAddressDetail] = useState('');
  const [landmark, setLandmark] = useState('');
  const [notes, setNotes] = useState('');
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    getServiceRequest(slug, coords)
      .then(({ service: s }) => {
        setService(s);
        setUnit(s.price.base_unit);
        setDuration(Math.max(1, s.price.min_duration));
      })
      .catch(() => setError('Layanan tidak ditemukan.'))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (coords) { setLat(coords.lat); setLng(coords.lng); }
  }, [coords?.lat, coords?.lng]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tosAgreed) { setError('Setujui Syarat dan Ketentuan terlebih dahulu.'); return; }
    if (!lat || !lng) { setError('Titik lokasi wajib diisi. Aktifkan lokasi atau seret pin di peta.'); return; }
    if (!addressDetail.trim()) { setFieldErrors((p) => ({ ...p, location_address_detail: 'Alamat detail wajib diisi.' })); return; }
    if (!region.province?.code) { setError('Pilih provinsi lokasi pekerjaan.'); return; }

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
        setError('Periksa isian di bawah.');
      } else {
        setError(err.response?.data?.message ?? 'Gagal membuat pesanan. Coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="flex flex-col gap-4">
        {[1,2,3,4].map(i => <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />)}
      </div>
    </div>
  );

  if (!service) return (
    <div className="mx-auto max-w-2xl px-4 py-10 text-center">
      <p className="text-ink-500">{error || 'Layanan tidak ditemukan.'}</p>
      <button onClick={() => navigate(-1)} className="mt-4 text-sm font-semibold text-link hover:underline">Kembali</button>
    </div>
  );

  const minDuration = Math.max(1, service.price.min_duration);

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md">
        <button onClick={() => navigate(-1)} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink-700 hover:bg-line active:scale-95" aria-label="Kembali">
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className="text-base font-bold text-ink-900">Pesan Layanan</h1>
      </header>

      <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-2xl px-4 pb-32 pt-4">
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}

        {/* Info layanan & Mitra */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="text-base font-bold text-ink-900">{service.title}</p>
          <p className="mt-0.5 text-sm text-ink-500">{service.partner?.name}</p>
          {service.partner?.is_verified && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-link-light px-2 py-0.5 text-xs font-semibold text-link-dark">Mitra Terverifikasi</span>
          )}
        </div>

        {/* Durasi & satuan */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Durasi layanan</p>
          <SegmentedControl options={UNIT_OPTIONS} value={unit} onChange={setUnit} layoutId="checkout-unit" />
          <div className="mt-3 flex items-center gap-3">
            <button type="button" onClick={() => setDuration(d => Math.max(minDuration, d - 1))} className="h-11 w-11 rounded-btn bg-surface text-ink-700 text-xl font-bold hover:bg-line active:scale-95">-</button>
            <span className="flex-1 text-center text-lg font-bold tabular-nums text-ink-900">{duration} {UNIT_LABELS[unit]}</span>
            <button type="button" onClick={() => setDuration(d => Math.min(1440, d + 1))} className="h-11 w-11 rounded-btn bg-surface text-ink-700 text-xl font-bold hover:bg-line active:scale-95">+</button>
          </div>
        </div>

        {/* Rincian biaya */}
        <PriceSummary service={service} unit={unit} duration={duration} paymentMethod={paymentMethod} className="mb-4" />

        {/* Metode pembayaran */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Metode pembayaran</p>
          <div className="flex flex-col gap-2">
            {[
              { value: 'cash', label: 'Tunai', desc: 'Bayar lunas 100% tunai ke Mitra setelah selesai. Tanpa DP.' },
              { value: 'xendit', label: 'Bayar Langsung (DP)', desc: 'Bayar DP 40% via payment gateway. Sisa 60% tunai ke Mitra setelah selesai.' },
            ].map((opt) => (
              <button key={opt.value} type="button" onClick={() => setPaymentMethod(opt.value)}
                className={`flex items-start gap-3 rounded-2xl p-3 text-left transition-all ${paymentMethod === opt.value ? 'bg-link-light ring-2 ring-link' : 'bg-surface hover:bg-line'}`}>
                <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${paymentMethod === opt.value ? 'border-link bg-link' : 'border-ink-300 bg-canvas'}`} />
                <span>
                  <span className="block text-sm font-bold text-ink-900">{opt.label}</span>
                  <span className="text-xs text-ink-500">{opt.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Jadwal */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Jadwal</p>
          <div className="flex gap-2">
            {[{ value: 'asap', label: 'Secepatnya' }, { value: 'scheduled', label: 'Jadwalkan' }].map((o) => (
              <button key={o.value} type="button" onClick={() => setScheduleType(o.value)}
                className={`h-10 flex-1 rounded-btn text-sm font-semibold transition-all active:scale-95 ${scheduleType === o.value ? 'bg-link text-white' : 'bg-surface text-ink-700 hover:bg-line'}`}>
                {o.label}
              </button>
            ))}
          </div>
          {scheduleType === 'scheduled' && (
            <Input id="scheduled_at" type="datetime-local" label="Tanggal & jam" className="mt-3"
              value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)}
              error={fieldErrors.scheduled_at} />
          )}
        </div>

        {/* Alamat lokasi */}
        <div className="mb-4 rounded-2xl bg-canvas p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink-900">Lokasi pekerjaan</p>

          {/* Titik koordinat */}
          <div className="mb-3 flex items-center gap-2 rounded-btn bg-surface p-3">
            <MapPin size={16} className={lat ? 'text-success' : 'text-ink-300'} strokeWidth={2} aria-hidden="true" />
            <span className="text-sm text-ink-700">
              {lat ? `Koordinat: ${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Aktifkan lokasi untuk mendapat koordinat'}
            </span>
            {!lat && coords && (
              <button type="button" onClick={() => { setLat(coords.lat); setLng(coords.lng); }} className="ml-auto text-xs font-semibold text-link hover:underline">Pakai lokasiku</button>
            )}
          </div>

          <RegionSelect value={region} onChange={setRegion} errors={fieldErrors} prefix="location" />
          <div className="mt-3 flex flex-col gap-3">
            <Input id="address_detail" label="Alamat detail (jalan, nomor, RT/RW)" required
              value={addressDetail} onChange={(e) => setAddressDetail(e.target.value)}
              error={fieldErrors.location_address_detail} placeholder="Jl. Contoh No. 1 RT 001/002" />
            <Input id="landmark" label="Patokan (opsional)" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Di depan toko ABC" />
            <Input id="notes" label="Catatan untuk Mitra (opsional)" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Parkir di depan gerbang" />
          </div>
        </div>

        {/* Pengingat */}
        <div className="mb-4 flex items-start gap-2 rounded-2xl bg-link-light p-4 text-sm text-link-dark">
          <Info size={16} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>Jangan bertransaksi di luar aplikasi. Saat Mitra bekerja, kamu wajib memotret minimal 3 foto sebagai bukti.</p>
        </div>

        {/* Ruang kosong agar konten tidak tertutup sticky bar */}
        <div className="h-36" />

        {/* Sticky action bar: TOS + tombol pesan */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          {/* Checkbox Syarat & Ketentuan */}
          <label className="mb-3 flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={tosAgreed} onChange={(e) => setTosAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" required />
            <span className="text-sm text-ink-700">
              Saya telah membaca dan menyetujui{' '}
              <Link to="/syarat-ketentuan" target="_blank" className="font-semibold text-link hover:underline inline-flex items-center gap-0.5">
                Syarat dan Ketentuan <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
              </Link>.
            </span>
          </label>

          <button type="submit" disabled={submitting || !tosAgreed}
            className="h-14 w-full rounded-btn bg-brand text-base font-bold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50">
            {submitting ? 'Memproses...'
              : paymentMethod === 'xendit'
                ? `Pesan dan Bayar DP ${formatRupiah(Math.floor(({ minute: service.price.per_minute, hour: service.price.per_hour, day: service.price.per_day }[unit] ?? service.price.per_hour) * duration * 0.4))}`
                : 'Pesan (Bayar Tunai di Tempat)'}
          </button>
          {!tosAgreed && (
            <p className="mt-1.5 text-center text-xs text-ink-500">Setujui Syarat dan Ketentuan untuk melanjutkan</p>
          )}
        </div>
      </form>
    </div>
  );
}
