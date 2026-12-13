import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BadgeCheck,
  Banknote,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Landmark,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  PlayCircle,
  Plus,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { getServiceRequest, getReviewsRequest } from '../../features/catalog/api';
import { sendTextRequest, startConversationRequest } from '../../features/chat/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import ServiceImage from '../../features/catalog/components/ServiceImage';
import StarRating from '../../features/catalog/components/StarRating';
import VerifiedBadge from '../../features/catalog/components/VerifiedBadge';
import { DetailSkeleton } from '../../features/catalog/components/Skeletons';
import EmptyState from '../../features/catalog/components/EmptyState';
import SegmentedControl from '../../components/ui/SegmentedControl';
import BottomSheet from '../../components/ui/BottomSheet';
import { formatRupiah, UNIT_LABELS, formatDistance } from '../../lib/format';

const UNITS = [
  { value: 'hour', label: 'Per jam' },
  { value: 'day', label: 'Per hari' },
];

const PAYMENT_OPTIONS = [
  { id: 'cash', label: 'Tunai (Cash)', sublabel: 'Bayar langsung ke mitra', icon: Banknote },
  { id: 'transfer', label: 'Transfer Bank', sublabel: 'BCA, BRI, Mandiri, BNI', icon: Landmark },
  { id: 'ewallet', label: 'E-Wallet / QRIS', sublabel: 'GoPay, OVO, DANA, ShopeePay', icon: Smartphone },
];

const REVIEW_PREVIEW_COUNT = 3;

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
  const [status, setStatus] = useState('loading');
  const [isOpeningChat, setIsOpeningChat] = useState(false);

  const [unit, setUnit] = useState('hour');
  const [duration, setDuration] = useState(1);
  const [activePhoto, setActivePhoto] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');

  const [orderSheetOpen, setOrderSheetOpen] = useState(false);
  const [orderNote, setOrderNote] = useState('');
  const [isSendingOrder, setIsSendingOrder] = useState(false);

  const [reviews, setReviews] = useState([]);
  const [reviewsMeta, setReviewsMeta] = useState(null);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [viewer, setViewer] = useState(null); // { photos: string[], index: number }
  const [policyOpen, setPolicyOpen] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setStatus('loading');
      setActivePhoto(0);
      setShowAllReviews(false);
      setViewer(null);
      getServiceRequest(slug, coords)
        .then((data) => {
          if (!active) return;
          setDetail(data);
          setStatus('ready');
          const baseUnit = data.service.price.base_unit;
          const initialUnit = baseUnit === 'day' ? 'day' : 'hour';
          const initialDuration =
            baseUnit === 'minute'
              ? Math.max(1, Math.ceil(data.service.price.min_duration / 60))
              : Math.max(1, data.service.price.min_duration);
          setUnit(initialUnit);
          setDuration(initialDuration);
          setReviews(data.reviews.list);
          setReviewsMeta({
            total: data.reviews.total,
            withPhotos: data.reviews.with_photos ?? 0,
            hasMore: data.reviews.total > data.reviews.list.length,
          });
        })
        .catch((err) => {
          if (!active) return;
          if (err.response?.status === 404) setStatus('notfound');
          else setStatus('error');
        });
    });
    return () => {
      active = false;
    };
  }, [slug, coords]);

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
    if (!service || loadingReviews) return;
    setLoadingReviews(true);
    try {
      const data = await getReviewsRequest(service.slug, { skip: reviews.length, limit: 10 });
      setReviews((prev) => [...prev, ...data.data]);
      setReviewsMeta((prev) => ({
        ...prev,
        total: data.meta.total,
        hasMore: data.meta.has_more,
      }));
    } finally {
      setLoadingReviews(false);
    }
  };

  const handleShowAllReviews = async () => {
    setShowAllReviews(true);
    if (reviewsMeta?.hasMore && reviews.length <= REVIEW_PREVIEW_COUNT) {
      await loadMoreReviews();
    }
  };

  const changeDuration = (delta) => {
    if (!service) return;
    const minInUnit = Math.ceil(service.price.min_duration * unitFactor(service.price.base_unit) / unitFactor(unit));
    setDuration((prev) => Math.max(minInUnit, Math.min(60, prev + delta)));
  };

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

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
      showToast('Gagal membuka chat. Coba lagi sebentar.');
    } finally {
      setIsOpeningChat(false);
    }
  };

  const submitOrderRequest = async () => {
    if (!service || !detail?.partner?.id || isSendingOrder) return;
    setIsSendingOrder(true);
    try {
      const conversation = await startConversationRequest({
        partner_id: detail.partner.id,
        service_id: service.id,
      });
      const paymentLabel = PAYMENT_OPTIONS.find((p) => p.id === paymentMethod)?.label ?? 'Tunai';
      const noteLine = orderNote.trim() ? `\nCatatan: ${orderNote.trim()}` : '';
      const message =
        `Halo ${partner.name}, saya ingin memesan layanan "${service.title}".\n` +
        `Durasi: ${duration} ${UNIT_LABELS[unit]}\n` +
        `Estimasi biaya: ${formatRupiah(estimate)}\n` +
        `Metode bayar: ${paymentLabel}` +
        noteLine;

      await sendTextRequest(conversation.uuid, message);
      setOrderSheetOpen(false);
      navigate(`/chat/${conversation.uuid}`);
    } catch {
      showToast('Gagal mengirim permintaan pesanan. Coba lagi.');
    } finally {
      setIsSendingOrder(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-6xl px-0 pb-24 md:px-6 lg:px-8">
        <DetailSkeleton />
      </div>
    );
  }

  if (status === 'notfound') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-6 lg:px-8">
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
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-6 lg:px-8">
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
  const mediaItems = [
    ...photos.map((src, index) => ({
      id: `photo-${index}`,
      type: 'photo',
      src,
      alt: `${service.title} - foto ${index + 1}`,
    })),
    ...(service.video_url
      ? [
          {
            id: 'video',
            type: 'video',
            src: service.video_url,
            poster: photos[0],
            alt: `${service.title} - video bukti kerja`,
          },
        ]
      : []),
  ];
  const currentMedia = mediaItems[activePhoto] ?? mediaItems[0];
  const visibleReviews = showAllReviews ? reviews : reviews.slice(0, REVIEW_PREVIEW_COUNT);
  const baseUnit = service.price.base_unit;
  const baseRate = baseUnit === 'day' ? service.price.per_day : service.price.per_hour;
  const baseRateUnit = baseUnit === 'day' ? 'day' : 'hour';

  const calculatorBlock = (
    <section aria-labelledby="kalkulator" className="rounded-2xl bg-canvas p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="kalkulator" className="text-lg font-bold tracking-tight text-ink-900">
            Estimasi biaya
          </h2>
          <p className="mt-0.5 text-xs text-ink-500 sm:text-sm">
            Pilih satuan dan durasi sebelum memesan.
          </p>
        </div>
        {service.is_featured && (
          <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-dark">
            Unggulan
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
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
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Kurangi durasi"
            onClick={() => changeDuration(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-btn bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95"
          >
            <Minus size={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <span className="min-w-16 text-center text-base font-bold tabular-nums text-ink-900">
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
            className="rounded-full bg-surface px-3 py-1.5 text-xs font-semibold tabular-nums text-ink-700"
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
          <p className="text-xs text-ink-500">
            {duration} {UNIT_LABELS[unit]} kerja
          </p>
        </div>
        <p className="text-2xl font-extrabold tabular-nums text-link-dark">
          {formatRupiah(estimate)}
        </p>
      </div>

      <p className="mt-2.5 flex items-start gap-1.5 text-xs text-ink-500">
        <Info size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
        Tarif dasar {formatRupiah(service.price.base_unit === 'day' ? service.price.per_day : service.price.per_hour)} per{' '}
        {service.price.base_unit === 'day' ? 'hari' : 'jam'}. Biaya final disepakati sebelum pekerjaan dimulai.
      </p>

      <div className="mt-4 border-t border-line pt-4">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-500">
          Metode pembayaran
        </p>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {PAYMENT_OPTIONS.map((option) => {
            const active = paymentMethod === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setPaymentMethod(option.id)}
                className={[
                  'relative flex flex-col items-center gap-1 rounded-xl p-2.5 text-center transition-colors active:scale-95',
                  active ? 'text-white' : 'bg-surface text-ink-700 hover:bg-line',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId="detail-payment-pill"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 34 }
                    }
                    className="absolute inset-0 rounded-xl bg-ink-900"
                    aria-hidden="true"
                  />
                )}
                <option.icon size={17} strokeWidth={1.75} className="relative z-10" aria-hidden="true" />
                <span className="relative z-10 text-xs font-semibold leading-tight">
                  {option.id === 'cash' ? 'Tunai' : option.id === 'transfer' ? 'Transfer' : 'E-Wallet'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 hidden gap-2.5 lg:flex">
        <button
          type="button"
          onClick={openChat}
          disabled={isOpeningChat}
          className="flex h-12 items-center justify-center gap-2 rounded-btn bg-link-light px-4 text-sm font-semibold text-link-dark transition-all hover:bg-link-soft active:scale-95 disabled:opacity-50"
        >
          <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
          {isOpeningChat ? 'Membuka...' : 'Chat Mitra'}
        </button>
        <button
          type="button"
          onClick={() => navigate(`/pesan/${service.slug}?unit=${unit}&duration=${duration}`)}
          className="h-12 flex-1 rounded-btn bg-brand px-5 text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
        >
          Pesan sekarang
        </button>
      </div>
    </section>
  );

  return (
    <div className="min-h-full bg-surface pb-32 lg:pb-12">
      <div className="mx-auto max-w-6xl px-0 md:px-6 md:pt-6 lg:px-8">
        <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <div className="overflow-hidden bg-canvas md:rounded-2xl md:shadow-sm">
              <div className="relative">
                <button
                  type="button"
                  aria-label="Kembali"
                  onClick={() => window.history.back()}
                  className="absolute left-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-canvas/90 shadow-sm transition-transform active:scale-95"
                >
                  <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
                </button>

                <div className="aspect-[16/10] w-full overflow-hidden bg-surface">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentMedia?.id ?? activePhoto}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.18 }}
                      className="h-full w-full"
                    >
                      {currentMedia?.type === 'video' ? (
                        <video
                          controls
                          preload="metadata"
                          poster={currentMedia.poster}
                          src={currentMedia.src}
                          className="h-full w-full bg-ink-900 object-contain"
                        >
                          Browser kamu tidak mendukung pemutaran video.
                        </video>
                      ) : (
                        <ServiceImage
                          src={currentMedia?.src}
                          alt={currentMedia?.alt ?? service.title}
                          className="h-full w-full"
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {mediaItems.length > 1 && (
                  <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-ink-900/75 px-2.5 py-1 text-xs font-semibold text-white">
                    {currentMedia?.type === 'video'
                      ? 'Video bukti'
                      : `${activePhoto + 1} / ${mediaItems.length}`}
                  </span>
                )}
              </div>

              {mediaItems.length > 1 && (
                <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
                  {mediaItems.map((item, index) => {
                    const isSelected = index === activePhoto;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActivePhoto(index)}
                        aria-label={item.type === 'video' ? 'Putar video bukti kerja' : `Lihat foto ${index + 1}`}
                        className={[
                          'relative h-14 w-20 shrink-0 overflow-hidden rounded-xl transition-all',
                          isSelected
                            ? 'ring-2 ring-link'
                            : 'opacity-75 hover:opacity-100',
                        ].join(' ')}
                      >
                        <ServiceImage
                          src={item.type === 'video' ? item.poster : item.src}
                          alt={item.type === 'video' ? 'Thumbnail video bukti' : `Pratinjau ${index + 1}`}
                          className="h-full w-full"
                        />
                        {item.type === 'video' && (
                          <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-ink-900/55 text-white">
                            <PlayCircle size={18} strokeWidth={2} aria-hidden="true" />
                            <span className="text-[10px] font-bold leading-none">Video</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <section className="mx-4 rounded-2xl bg-canvas p-5 shadow-sm md:mx-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-link-light px-2.5 py-1 text-xs font-semibold text-link-dark">
                  {service.type?.name}
                </span>
                {partner.is_verified && <VerifiedBadge />}
              </div>

              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-900 md:text-3xl">
                {service.title}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-500">
                <span className="flex items-center gap-1.5">
                  <Star size={15} className="fill-accent text-accent-muted" strokeWidth={1.75} aria-hidden="true" />
                  <span className="font-bold tabular-nums text-ink-900">
                    {service.rating.avg.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
                  </span>
                  <span>({service.rating.reviews} ulasan)</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin size={15} strokeWidth={1.75} className="text-link" aria-hidden="true" />
                  <span>{service.area}</span>
                  {service.distance_km !== null && service.distance_km !== undefined && (
                    <span className="font-bold tabular-nums text-ink-900">
                      ({formatDistance(service.distance_km)} dari kamu)
                    </span>
                  )}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-baseline gap-1.5 rounded-xl bg-brand-light px-3 py-1.5">
                  <span className="text-xs font-semibold text-ink-700">Mulai</span>
                  <span className="text-lg font-extrabold tabular-nums text-brand">
                    {formatRupiah(baseRate)}
                  </span>
                  <span className="text-xs font-medium text-ink-500">/ {UNIT_LABELS[baseRateUnit]}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-3 py-1.5 text-xs font-semibold text-ink-700">
                  <Clock size={13} strokeWidth={2} className="text-ink-500" aria-hidden="true" />
                  Min. {service.price.min_duration} {UNIT_LABELS[baseUnit] ?? UNIT_LABELS.hour}
                </span>
              </div>

              <p className="mt-4 text-base leading-relaxed text-ink-700">
                {service.description}
              </p>
            </section>

            <div className="mx-4 md:mx-0 lg:hidden">
              {calculatorBlock}
            </div>

            <section aria-labelledby="mitra" className="mx-4 rounded-2xl bg-canvas p-5 shadow-sm md:mx-0">
              <h2 id="mitra" className="text-lg font-bold tracking-tight text-ink-900">
                Mitra pelaksana
              </h2>
              <div className="mt-4 flex items-center gap-4">
                <ServiceImage
                  src={partner.photo}
                  alt={partner.name}
                  className="h-14 w-14 shrink-0 rounded-full"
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
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <PartnerStat icon={Package} label="Selesai" value={`${partner.completed_jobs}x`} />
                <PartnerStat icon={Clock} label="Pengalaman" value={`${partner.experience_years} th`} />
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
            </section>

            <section aria-labelledby="kebijakan" className="mx-4 rounded-2xl bg-canvas shadow-sm md:mx-0">
              <button
                type="button"
                onClick={() => setPolicyOpen((open) => !open)}
                aria-expanded={policyOpen}
                aria-controls="kebijakan-panel"
                className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-left transition-colors hover:bg-surface/60"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-link-light text-link-dark">
                    <ShieldCheck size={19} strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span id="kebijakan" className="block text-base font-bold tracking-tight text-ink-900">
                      Kebijakan penting
                    </span>
                    <span className="block truncate text-xs text-ink-500">
                      Biaya tambahan dan pembatalan
                    </span>
                  </span>
                </span>
                <ChevronDown
                  size={18}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`shrink-0 text-ink-500 transition-transform duration-200 ${policyOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence initial={false}>
                {policyOpen && (
                  <motion.div
                    id="kebijakan-panel"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.32, 0.72, 0, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-3 px-5 pb-5">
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
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            <section aria-labelledby="ulasan" className="mx-4 rounded-2xl bg-canvas p-5 shadow-sm md:mx-0">
              <div className="flex items-center justify-between gap-2">
                <h2 id="ulasan" className="text-lg font-bold tracking-tight text-ink-900">
                  Ulasan pelanggan
                </h2>
                {(reviewsMeta?.withPhotos ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink-700">
                    <Camera size={13} strokeWidth={2} aria-hidden="true" />
                    {reviewsMeta.withPhotos} berfoto
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-6 rounded-2xl bg-surface p-4">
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

              <ul className="mt-2 flex flex-col divide-y divide-line">
                {visibleReviews.map((review) => (
                  <li key={review.id} className="py-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-danger"
                        aria-hidden="true"
                      >
                        {review.author
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase())
                          .join('')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-bold text-ink-900">{review.author}</p>
                          <span className="shrink-0 text-xs text-ink-500">{review.date}</span>
                        </div>
                        <StarRating value={review.rating} size="sm" />
                      </div>
                    </div>

                    {review.comment && (
                      <p className="mt-2.5 text-sm leading-relaxed text-ink-700">{review.comment}</p>
                    )}

                    {review.photos?.length > 0 && (
                      <div className="mt-3 flex gap-2">
                        {review.photos.map((photo, photoIndex) => (
                          <button
                            key={photo}
                            type="button"
                            onClick={() => setViewer({ photos: review.photos, index: photoIndex })}
                            aria-label={`Lihat foto ulasan ${photoIndex + 1} dari ${review.author}`}
                            className="group relative h-20 w-20 overflow-hidden rounded-xl bg-surface ring-1 ring-line transition-transform active:scale-95 sm:h-24 sm:w-24"
                          >
                            <ServiceImage
                              src={photo}
                              alt={`Foto ulasan ${photoIndex + 1}`}
                              className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              {(reviewsMeta?.total ?? 0) > REVIEW_PREVIEW_COUNT && (
                <div className="mt-2 flex flex-col gap-2">
                  {!showAllReviews ? (
                    <button
                      type="button"
                      onClick={handleShowAllReviews}
                      disabled={loadingReviews}
                      className="flex h-11 w-full items-center justify-center gap-1.5 rounded-btn bg-surface text-sm font-semibold text-link transition-colors hover:bg-link-light active:scale-[0.98] disabled:opacity-50"
                    >
                      <span>
                        {loadingReviews ? 'Memuat...' : `Lihat semua ulasan (${reviewsMeta.total})`}
                      </span>
                      {!loadingReviews && <ChevronDown size={16} strokeWidth={2.25} aria-hidden="true" />}
                    </button>
                  ) : (
                    <>
                      {reviewsMeta?.hasMore && (
                        <button
                          type="button"
                          onClick={loadMoreReviews}
                          disabled={loadingReviews}
                          className="h-11 w-full rounded-btn bg-surface text-sm font-semibold text-link transition-colors hover:bg-link-light active:scale-[0.98] disabled:opacity-50"
                        >
                          {loadingReviews ? 'Memuat...' : 'Muat ulasan lainnya'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAllReviews(false)}
                        className="h-11 w-full rounded-btn text-sm font-semibold text-ink-500 transition-colors hover:bg-surface active:scale-[0.98]"
                      >
                        Ringkas ulasan
                      </button>
                    </>
                  )}
                </div>
              )}
            </section>
          </div>

          <aside className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block">
            {calculatorBlock}
          </aside>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas/95 px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-ink-500">
              Estimasi · {duration} {UNIT_LABELS[unit]}
            </p>
            <p className="truncate text-base font-extrabold tabular-nums text-ink-900">
              {formatRupiah(estimate)}
            </p>
          </div>
          <button
            type="button"
            onClick={openChat}
            disabled={isOpeningChat}
            aria-label="Chat Mitra"
            className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-btn bg-link-light px-3.5 text-sm font-semibold text-link-dark transition-all hover:bg-link-soft active:scale-95 disabled:opacity-50"
          >
            <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
            <span>{isOpeningChat ? '...' : 'Chat'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/pesan/${service.slug}?unit=${unit}&duration=${duration}`)}
            className="h-11 shrink-0 rounded-btn bg-brand px-5 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95 sm:px-6 sm:text-base"
          >
            Pesan
          </button>
        </div>
      </div>

      <BottomSheet
        open={orderSheetOpen}
        onClose={() => setOrderSheetOpen(false)}
        title="Konfirmasi permintaan jasa"
        footer={
          <button
            type="button"
            onClick={submitOrderRequest}
            disabled={isSendingOrder}
            className="h-12 w-full rounded-btn bg-brand px-6 text-base font-semibold text-white transition-all hover:bg-brand-hover active:scale-95 disabled:opacity-50"
          >
            {isSendingOrder ? 'Mengirim ke chat mitra...' : 'Kirim permintaan via Chat'}
          </button>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl bg-surface p-4">
            <p className="text-xs font-semibold text-ink-500">{service.type?.name}</p>
            <p className="mt-0.5 text-base font-bold text-ink-900">{service.title}</p>
            <p className="mt-1 text-sm text-ink-700">Mitra: {partner.name}</p>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
              <span className="text-sm text-ink-500">
                Estimasi ({duration} {UNIT_LABELS[unit]})
              </span>
              <span className="text-lg font-extrabold tabular-nums text-link-dark">
                {formatRupiah(estimate)}
              </span>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-bold text-ink-900">Pilih metode pembayaran</p>
            <div className="flex flex-col gap-2">
              {PAYMENT_OPTIONS.map((option) => {
                const selected = paymentMethod === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPaymentMethod(option.id)}
                    className={[
                      'flex items-center gap-3 rounded-xl p-3 text-left transition-all active:scale-[0.98]',
                      selected ? 'bg-ink-900 text-white' : 'bg-surface text-ink-900 hover:bg-line',
                    ].join(' ')}
                  >
                    <option.icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">{option.label}</p>
                      <p className={`text-xs ${selected ? 'text-white/75' : 'text-ink-500'}`}>
                        {option.sublabel}
                      </p>
                    </div>
                    {selected && <Check size={16} strokeWidth={2.5} className="text-accent" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="order-note" className="mb-1.5 block text-sm font-bold text-ink-900">
              Catatan lokasi atau kebutuhan (opsional)
            </label>
            <textarea
              id="order-note"
              rows={2}
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Contoh: AC kamar lantai 2 kurang dingin, datang besok jam 10 pagi"
              className="w-full rounded-btn bg-surface p-3 text-sm text-ink-900 placeholder:text-ink-300 focus:bg-canvas focus:outline-none focus:ring-2 focus:ring-link"
            />
          </div>
        </div>
      </BottomSheet>

      <ReviewPhotoViewer
        viewer={viewer}
        onClose={() => setViewer(null)}
        onChange={(index) => setViewer((prev) => (prev ? { ...prev, index } : prev))}
      />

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

function unitFactor(unit) {
  return { minute: 1, hour: 60, day: 1440 }[unit] ?? 60;
}

/**
 * Penampil foto ulasan layar penuh (tombol Esc / panah kiri-kanan didukung).
 */
function ReviewPhotoViewer({ viewer, onClose, onChange }) {
  useEffect(() => {
    if (!viewer) return undefined;
    const total = viewer.photos.length;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChange((viewer.index + 1) % total);
      if (e.key === 'ArrowLeft') onChange((viewer.index - 1 + total) % total);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewer, onClose, onChange]);

  return (
    <AnimatePresence>
      {viewer && (
        <motion.div
          key="review-viewer"
          role="dialog"
          aria-modal="true"
          aria-label="Foto ulasan"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-900/90 p-4"
          onClick={onClose}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup foto"
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 active:scale-95"
          >
            <X size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>

          <img
            src={viewer.photos[viewer.index]}
            alt={`Foto ulasan ${viewer.index + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80dvh] max-w-full rounded-2xl bg-canvas object-contain shadow-float"
          />

          {viewer.photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange((viewer.index - 1 + viewer.photos.length) % viewer.photos.length);
                }}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 active:scale-95"
              >
                <ChevronLeft size={22} strokeWidth={2.25} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange((viewer.index + 1) % viewer.photos.length);
                }}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 active:scale-95"
              >
                <ChevronRight size={22} strokeWidth={2.25} aria-hidden="true" />
              </button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-ink-900/70 px-3 py-1 text-xs font-semibold text-white">
                {viewer.index + 1} / {viewer.photos.length}
              </span>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function PartnerStat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-surface p-3 transition-transform duration-200 hover:-translate-y-0.5">
      <Icon size={16} strokeWidth={1.75} className="text-link" aria-hidden="true" />
      <p className="mt-1.5 text-base font-extrabold tabular-nums text-ink-900">{value}</p>
      <p className="text-xs text-ink-500">{label}</p>
    </div>
  );
}
