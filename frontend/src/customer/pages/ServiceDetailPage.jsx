import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BadgeCheck,
  Briefcase,
  CalendarClock,
  ChevronLeft,
  Clock,
  Info,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  PlayCircle,
  Plus,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { getServiceRequest, getReviewsRequest } from '../../features/catalog/api';
import { startConversationRequest } from '../../features/chat/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import ServiceImage from '../../features/catalog/components/ServiceImage';
import StarRating from '../../features/catalog/components/StarRating';
import VerifiedBadge from '../../features/catalog/components/VerifiedBadge';
import { DetailSkeleton } from '../../features/catalog/components/Skeletons';
import EmptyState from '../../features/catalog/components/EmptyState';
import SegmentedControl from '../../components/ui/SegmentedControl';
import { formatRupiah, UNIT_LABELS, formatDistance } from '../../lib/format';

const UNITS = [
  { value: 'minute', label: 'Menit' },
  { value: 'hour', label: 'Jam' },
  { value: 'day', label: 'Hari' },
];

const POLICIES = [
  {
    icon: ShieldCheck,
    title: 'Biaya tambahan wajib disetujui lewat aplikasi',
    body: 'Mitra tidak boleh menagih biaya tambahan di luar aplikasi tanpa persetujuanmu. Semua perubahan biaya muncul sebagai penawaran yang bisa kamu terima atau tolak.',
  },
  {
    icon: CalendarClock,
    title: 'Kebijakan pembatalan',
    body: 'Pembatalan sebelum mitra mulai bekerja tidak dikenakan biaya. Setelah pekerjaan dimulai, biaya untuk durasi yang sudah berjalan tetap berlaku.',
  },
];

export default function ServiceDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { coords } = useGeolocation();
  const reduceMotion = useReducedMotion();

  const [detail, setDetail] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error | notfound
  const [isOpeningChat, setIsOpeningChat] = useState(false);

  // Kalkulator
  const [unit, setUnit] = useState('hour');
  const [duration, setDuration] = useState(1);
  const [activePhoto, setActivePhoto] = useState(0);

  // Ulasan (pagination)
  const [reviews, setReviews] = useState([]);
  const [reviewsMeta, setReviewsMeta] = useState(null);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Toast placeholder
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    setStatus('loading');
    getServiceRequest(slug, coords)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        setStatus('ready');
        // Default satuan mengikuti tarif dasar layanan
        setUnit(data.service.price.base_unit);
        setDuration(Math.max(1, data.service.price.min_duration));
        setReviews(data.reviews.list);
        setReviewsMeta({ total: data.reviews.total, page: 1, hasMore: data.reviews.total_loaded < data.reviews.total });
      })
      .catch((err) => {
        if (!active) return;
        if (err.response?.status === 404) setStatus('notfound');
        else setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [slug, coords?.lat, coords?.lng]);

  const service = detail?.service;
  const partner = detail?.partner;

  const estimate = useMemo(() => {
    if (!service) return 0;
    const rate = unit === 'minute'
      ? service.price.per_minute
      : unit === 'day'
        ? service.price.per_day
        : service.price.per_hour;
    return rate * duration;
  }, [service, unit, duration]);

  const loadMoreReviews = async () => {
    if (!service) return;
    setLoadingReviews(true);
    try {
      const nextPage = (reviewsMeta?.page ?? 1) + 1;
      const data = await getReviewsRequest(service.slug, nextPage);
      setReviews((prev) => [...prev, ...data.data]);
      setReviewsMeta({
        total: data.meta.total,
        page: data.meta.current_page,
        hasMore: data.meta.has_more,
      });
    } finally {
      setLoadingReviews(false);
    }
  };

  const changeDuration = (delta) => {
    if (!service) return;
    // Durasi diminta dalam satuan aktif; batas bawah = min durasi dalam satuan dasar
    const minInUnit = Math.ceil(service.price.min_duration * unitFactor(service.price.base_unit) / unitFactor(unit));
    setDuration((prev) => Math.max(minInUnit, Math.min(60, prev + delta)));
  };

  // Buka / mulai percakapan dengan mitra layanan ini
  const openChat = async () => {
    if (!service || !detail?.partner?.id || isOpeningChat) return;
    setIsOpeningChat(true);
    try {
      const conversation = await startConversationRequest({
        partner_id: detail.partner.id,
        service_id: service.id,
      });
      navigate(`/chat/${conversation.uuid}`);
    } catch {
      setToast('Gagal membuka chat. Coba lagi sebentar.');
      window.setTimeout(() => setToast(''), 3000);
    } finally {
      setIsOpeningChat(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-5xl px-0 pb-24 md:px-6 lg:px-8">
        <DetailSkeleton />
      </div>
    );
  }

  if (status === 'notfound') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 lg:px-8">
        <EmptyState
          title="Layanan tidak ditemukan"
          description="Layanan ini mungkin sudah dihapus atau sedang tidak tersedia."
          action={
            <Link
              to="/katalog"
              className="inline-flex h-11 items-center rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
            >
              Kembali ke katalog
            </Link>
          }
        />
      </div>
    );
  }

  if (status === 'error' || !service || !partner) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 md:px-6 lg:px-8">
        <EmptyState
          title="Gagal memuat layanan"
          description="Periksa koneksi internet kamu, lalu coba lagi."
          action={
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
            >
              Coba lagi
            </button>
          }
        />
      </div>
    );
  }

  const photos = service.photos?.length ? service.photos : [service.photo];
  const gallery = photos;

  return (
    <div className="mx-auto max-w-5xl pb-32 md:pb-8">
      {/* Galeri */}
      <div className="relative">
        <button
          type="button"
          aria-label="Kembali"
          onClick={() => window.history.back()}
          className="absolute left-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-canvas/90 shadow-sm transition-transform active:scale-95"
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="aspect-[16/10] w-full overflow-hidden md:rounded-t-2xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePhoto}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
              className="h-full w-full"
            >
              <ServiceImage
                src={gallery[activePhoto]}
                alt={`${service.title} - foto ${activePhoto + 1}`}
                className="h-full w-full"
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="no-scrollbar absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 overflow-x-auto rounded-full bg-ink-900/60 px-2 py-1.5">
          {gallery.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setActivePhoto(index)}
              aria-label={`Lihat foto ${index + 1}`}
              className={`h-2.5 w-2.5 rounded-full transition-colors ${
                index === activePhoto ? 'bg-white' : 'bg-white/40'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="px-4 py-5 md:px-6 lg:px-8">
        {/* Ringkasan */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-link-light px-2.5 py-1 text-xs font-semibold text-link-dark">
            {service.category?.name}
          </span>
          <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink-700">
            {service.type?.name}
          </span>
          {partner.is_verified && <VerifiedBadge />}
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-900 md:text-3xl">
          {service.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
          <span className="flex items-center gap-1.5">
            <Star size={15} className="fill-accent text-accent-muted" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-semibold text-ink-900">
              {service.rating.avg.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
            </span>
            ({service.rating.reviews} ulasan)
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin size={15} strokeWidth={1.75} aria-hidden="true" />
            {service.area}
            {service.distance_km !== null && service.distance_km !== undefined && (
              <span className="font-semibold text-ink-700">
                ({formatDistance(service.distance_km)} dari kamu)
              </span>
            )}
          </span>
        </div>

        <p className="mt-4 text-base leading-relaxed text-ink-700">
          {service.description}
        </p>

        {/* Video bukti kerja */}
        {service.video_url && (
          <div className="mt-5 rounded-2xl bg-surface p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-ink-900">
              <PlayCircle size={18} strokeWidth={1.75} aria-hidden="true" />
              Video bukti pekerjaan mitra
            </p>
            <video
              controls
              preload="none"
              poster={photos[0]}
              className="mt-3 aspect-video w-full rounded-xl bg-ink-900"
              src={service.video_url}
            >
              Browser kamu tidak mendukung pemutaran video.
            </video>
          </div>
        )}

        {/* Kalkulator estimasi biaya */}
        <section
          aria-labelledby="kalkulator"
          className="mt-6 rounded-2xl border border-line bg-canvas p-5"
        >
          <h2 id="kalkulator" className="text-lg font-bold text-ink-900">
            Estimasi biaya
          </h2>
          <p className="mt-0.5 text-sm text-ink-500">
            Pilih satuan dan durasi, lihat total sebelum memesan.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SegmentedControl
              options={UNITS}
              value={unit}
              onChange={(value) => {
                setUnit(value);
                const minInUnit = Math.ceil(
                  (service.price.min_duration * unitFactor(service.price.base_unit)) / unitFactor(value)
                );
                setDuration((prev) => Math.max(minInUnit, prev));
              }}
              layoutId="detail-unit"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Kurangi durasi"
                onClick={() => changeDuration(-1)}
                className="flex h-10 w-10 items-center justify-center rounded-btn bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95"
              >
                <Minus size={18} strokeWidth={2} aria-hidden="true" />
              </button>
              <span className="min-w-16 text-center text-lg font-bold tabular-nums text-ink-900">
                {duration} {UNIT_LABELS[unit]}
              </span>
              <button
                type="button"
                aria-label="Tambah durasi"
                onClick={() => changeDuration(1)}
                className="flex h-10 w-10 items-center justify-center rounded-btn bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95"
              >
                <Plus size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {UNITS.map((option) => (
              <span
                key={option.value}
                className="rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-ink-700"
              >
                {formatRupiah(
                  option.value === 'minute'
                    ? service.price.per_minute
                    : option.value === 'day'
                      ? service.price.per_day
                      : service.price.per_hour
                )}{' '}
                / {UNIT_LABELS[option.value]}
              </span>
            ))}
          </div>

          <div className="mt-4 flex items-end justify-between rounded-xl bg-link-light p-4">
            <div>
              <p className="text-sm font-semibold text-ink-700">Total estimasi</p>
              <p className="text-sm text-ink-500">
                {duration} {UNIT_LABELS[unit]} kerja
              </p>
            </div>
            <p className="text-2xl font-extrabold tabular-nums text-link-dark">
              {formatRupiah(estimate)}
            </p>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-500">
            <Info size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
            Estimasi dihitung dari tarif dasar Rp {Math.round(service.price.base_amount).toLocaleString('id-ID')} per {UNIT_LABELS[service.price.base_unit]}.
            Biaya final dikonfirmasi sebelum pesanan dibuat.
          </p>
        </section>

        {/* Profil mitra */}
        <section aria-labelledby="mitra" className="mt-6">
          <h2 id="mitra" className="text-lg font-bold text-ink-900">Mitra pelaksana</h2>
          <div className="mt-3 rounded-2xl bg-surface p-5">
            <div className="flex items-center gap-4">
              <ServiceImage
                src={partner.photo}
                alt={partner.name}
                className="h-14 w-14 rounded-full"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-base font-bold text-ink-900">{partner.name}</p>
                  {partner.is_verified && (
                    <BadgeCheck size={18} strokeWidth={1.75} className="shrink-0 text-link" aria-label="Terverifikasi" />
                  )}
                </div>
                <p className="text-sm text-ink-500">{partner.city}</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-700">{partner.bio}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <PartnerStat icon={Package} label="Pekerjaan selesai" value={`${partner.completed_jobs}x`} />
              <PartnerStat icon={Clock} label="Pengalaman" value={`${partner.experience_years} tahun`} />
              <PartnerStat icon={Star} label="Rating" value={service.rating.avg.toLocaleString('id-ID', { maximumFractionDigits: 1 })} />
            </div>
            {partner.certificates?.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-500">
                  Sertifikasi
                </p>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {partner.certificates.map((cert, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm text-ink-700">
                      <ShieldCheck size={15} strokeWidth={1.75} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                      <span>
                        <span className="font-semibold">{cert.title}</span>
                        {cert.description ? ` - ${cert.description}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Kebijakan */}
        <section aria-labelledby="kebijakan" className="mt-6">
          <h2 id="kebijakan" className="text-lg font-bold text-ink-900">
            Kebijakan penting
          </h2>
          <div className="mt-3 flex flex-col gap-3">
            {POLICIES.map((policy) => (
              <div key={policy.title} className="flex gap-3 rounded-2xl bg-link-light p-4">
                <policy.icon size={20} strokeWidth={1.75} className="shrink-0 text-link-dark" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-ink-900">{policy.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-700">{policy.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Ulasan */}
        <section aria-labelledby="ulasan" className="mt-6">
          <h2 id="ulasan" className="text-lg font-bold text-ink-900">
            Ulasan pelanggan
          </h2>

          <div className="mt-3 rounded-2xl bg-surface p-5">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tabular-nums text-ink-900">
                  {detail.reviews.avg.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
                </span>
                <Star size={20} className="fill-accent text-accent-muted" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div className="min-w-40 flex-1">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = detail.reviews.distribution[String(star)] ?? 0;
                  const total = Math.max(1, detail.reviews.total);
                  return (
                    <div key={star} className="flex items-center gap-2">
                      <span className="w-3 text-xs font-semibold tabular-nums text-ink-500">{star}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-accent-muted"
                          style={{ width: `${(count / total) * 100}%` }}
                        />
                      </div>
                      <span className="w-6 text-right text-xs tabular-nums text-ink-500">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <ul className="mt-5 flex flex-col divide-y divide-line border-t border-line">
              {reviews.map((review) => (
                <li key={review.id} className="py-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink-900">{review.author}</p>
                    <span className="text-xs text-ink-500">{review.date}</span>
                  </div>
                  <StarRating value={review.rating} size="sm" />
                  {review.comment && (
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-700">{review.comment}</p>
                  )}
                </li>
              ))}
            </ul>

            {reviewsMeta?.hasMore && (
              <button
                type="button"
                onClick={loadMoreReviews}
                disabled={loadingReviews}
                className="mt-2 h-11 w-full rounded-btn bg-canvas text-sm font-semibold text-link transition-colors hover:bg-link-light disabled:opacity-50"
              >
                {loadingReviews ? 'Memuat...' : 'Muat ulasan lainnya'}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Sticky action bar (placeholder fitur pemesanan) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas/90 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:static lg:mx-auto lg:max-w-5xl lg:border-0 lg:px-8 lg:pt-0">
        <div className="mx-auto flex max-w-5xl items-center gap-3 lg:justify-end">
          <p className="hidden text-sm text-ink-500 lg:block">
            Estimasi: <span className="font-bold text-ink-900">{formatRupiah(estimate)}</span>
          </p>
          <button
            type="button"
            onClick={openChat}
            disabled={isOpeningChat}
            className="flex h-12 items-center gap-2 rounded-btn bg-ink-900 px-4 text-sm font-semibold text-white transition-all hover:bg-ink-700 active:scale-[0.98] disabled:opacity-50"
          >
            <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
            {isOpeningChat ? 'Membuka...' : 'Chat Mitra'}
          </button>
          <button
            type="button"
            onClick={() => {
              setToast('Fitur pemesanan akan hadir di pembaruan berikutnya.');
              window.setTimeout(() => setToast(''), 3000);
            }}
            className="h-12 flex-1 rounded-btn bg-brand px-6 text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98] lg:flex-none"
          >
            Pesan sekarang
          </button>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-sm items-center gap-2 rounded-full bg-ink-900 px-4 py-3 text-sm font-medium text-white shadow-float"
            role="status"
          >
            <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Faktor konversi satuan (konsisten dengan backend). */
function unitFactor(unit) {
  return { minute: 1, hour: 60, day: 1440 }[unit] ?? 60;
}

function PartnerStat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-canvas p-3">
      <Icon size={16} strokeWidth={1.75} className="text-link" aria-hidden="true" />
      <p className="mt-1.5 text-base font-bold text-ink-900">{value}</p>
      <p className="text-xs text-ink-500">{label}</p>
    </div>
  );
}
