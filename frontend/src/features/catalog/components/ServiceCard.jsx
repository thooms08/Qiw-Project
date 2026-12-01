import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { MapPin, PlayCircle } from 'lucide-react';
import ServiceImage from './ServiceImage';
import StarRating from './StarRating';
import VerifiedBadge from './VerifiedBadge';
import { formatDistance, formatRupiah, UNIT_LABELS } from '../../../lib/format';

/**
 * Kartu katalog layanan — dipakai di beranda, katalog, dan pencarian.
 *
 * props:
 * - service  : objek layanan dari API
 * - unit     : satuan tarif yang ditampilkan ('minute' | 'hour' | 'day')
 * - variant  : 'grid' | 'row' (row untuk carousel mobile)
 */
export default function ServiceCard({ service, unit = 'hour', variant = 'grid' }) {
  const price = service.price;
  const unitAmount = price
    ? unit === 'minute'
      ? price.per_minute
      : unit === 'day'
        ? price.per_day
        : price.per_hour
    : 0;

  const cardBody = (
    <div
      className={
        variant === 'row'
          ? 'flex w-44 shrink-0 flex-col gap-2 rounded-2xl bg-canvas p-2 shadow-sm sm:w-52'
          : 'flex w-full flex-col overflow-hidden rounded-2xl bg-canvas shadow-sm'
      }
    >
      <div
        className={
          variant === 'row'
            ? 'relative aspect-[4/3] w-full overflow-hidden rounded-xl'
            : 'relative aspect-[16/9] w-full'
        }
      >
        <ServiceImage
          src={service.photo}
          alt={service.title}
          className="h-full w-full"
        />
        {service.video_url && (
          <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-ink-900/80 px-2 py-1 text-xs font-semibold text-white">
            <PlayCircle size={13} strokeWidth={2} aria-hidden="true" />
            Video
          </span>
        )}
        {service.is_featured && (
          <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-1 text-xs font-bold text-ink-900">
            Unggulan
          </span>
        )}
      </div>

      <div className={variant === 'row' ? 'flex flex-col gap-1 px-1.5 pb-1.5' : 'flex flex-col gap-1.5 p-4'}>
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-ink-500">
            {service.type?.name}
          </span>
          {service.partner?.is_verified && <VerifiedBadge compact />}
        </div>

        <h3 className="line-clamp-2 text-base font-bold leading-snug text-ink-900">
          {service.title}
        </h3>

        <p className="truncate text-sm text-ink-500">{service.partner?.name}</p>

        <div className="flex items-center justify-between gap-2">
          <StarRating value={service.rating?.avg ?? 0} size="sm" />
          <span className="text-xs text-ink-500">
            {service.rating?.reviews ?? 0} ulasan
          </span>
        </div>

        <div className="flex items-end justify-between gap-2">
          <p className="text-sm font-semibold text-ink-900">
            {formatRupiah(unitAmount)}
            <span className="font-medium text-ink-500"> / {UNIT_LABELS[unit]}</span>
          </p>
          {service.distance_km !== null && service.distance_km !== undefined && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-surface px-2 py-1 text-xs font-semibold text-ink-700">
              <MapPin size={12} strokeWidth={2} aria-hidden="true" />
              {formatDistance(service.distance_km)}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <motion.div
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className={
        variant === 'row'
          ? 'shrink-0'
          : 'h-full'
      }
    >
      <Link
        to={`/katalog/${service.slug}`}
        className={variant === 'row' ? 'block' : 'block h-full'}
        aria-label={`Buka detail ${service.title}`}
      >
        {cardBody}
      </Link>
    </motion.div>
  );
}
