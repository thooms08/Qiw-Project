import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import { ArrowRight, Camera, MapPin, PlayCircle, Star } from "lucide-react";
import ServiceImage from "./ServiceImage";
import VerifiedBadge from "./VerifiedBadge";
import { formatDistance, formatRupiah, UNIT_LABELS } from "../../../lib/format";

export default function ServiceCard({
  service,
  unit = "hour",
  variant = "grid",
}) {
  const reduceMotion = useReducedMotion();
  const price = service.price;
  const unitAmount = price
    ? unit === "minute"
      ? price.per_minute
      : unit === "day"
        ? price.per_day
        : price.per_hour
    : 0;

  const isRow = variant === "row";
  const isList = variant === "list";
  const avgRating = service.rating?.avg ?? 0;
  const reviewCount = service.rating?.reviews ?? 0;
  const completedJobs = service.partner?.completed_jobs ?? 0;
  const experienceYears = service.partner?.experience_years ?? 0;
  const photoCount = Array.isArray(service.photos) ? service.photos.length : 0;

  if (isList) {
    return (
      <motion.div
        whileHover={reduceMotion ? undefined : { y: -2 }}
        whileTap={reduceMotion ? undefined : { scale: 0.985 }}
        transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
      >
        <Link
          to={`/beranda/katalog/${service.slug}`}
          className="group flex items-stretch gap-3 rounded-2xl bg-canvas p-3 shadow-sm ring-1 ring-line transition-all duration-200 hover:shadow-float hover:ring-link-soft sm:gap-3.5"
          aria-label={`Buka detail ${service.title}`}
        >
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface sm:h-28 sm:w-32">
            <ServiceImage
              src={service.photo}
              alt={service.title}
              className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-105"
            />
            {service.is_featured && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-dark shadow-sm">
                Unggulan
              </span>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate rounded-full bg-link-light px-2 py-0.5 text-[11px] font-semibold text-link-dark">
                  {service.type?.name}
                </span>
                {service.distance_km !== null &&
                service.distance_km !== undefined ? (
                  <span className="flex shrink-0 items-center gap-0.5 text-xs font-bold tabular-nums text-link-dark">
                    <MapPin size={12} strokeWidth={2.25} aria-hidden="true" />
                    {formatDistance(service.distance_km)}
                  </span>
                ) : (
                  service.partner?.is_verified && <VerifiedBadge compact />
                )}
              </div>

              <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug tracking-tight text-ink-900 transition-colors group-hover:text-link sm:text-base">
                {service.title}
              </h3>

              <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
                <span className="truncate font-medium text-ink-700">
                  {service.partner?.name}
                </span>
                {service.partner?.is_verified &&
                  service.distance_km !== null &&
                  service.distance_km !== undefined && (
                    <VerifiedBadge compact />
                  )}
                {completedJobs > 0 && (
                  <span className="hidden shrink-0 sm:inline">
                    · {completedJobs}x selesai
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-end justify-between gap-2 pt-1">
              <div className="flex items-center gap-1">
                <Star
                  size={13}
                  strokeWidth={1.75}
                  className="fill-accent text-accent-muted"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold tabular-nums text-ink-900 sm:text-sm">
                  {avgRating.toLocaleString("id-ID", {
                    maximumFractionDigits: 1,
                  })}
                </span>
                <span className="text-xs tabular-nums text-ink-500">
                  ({reviewCount})
                </span>
              </div>

              <p className="shrink-0 whitespace-nowrap text-right">
                <span className="text-sm font-extrabold tabular-nums text-brand sm:text-base">
                  {formatRupiah(unitAmount)}
                </span>
                <span className="text-xs font-medium text-ink-500">
                  {" "}
                  / {UNIT_LABELS[unit]}
                </span>
              </p>
            </div>
          </div>
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      whileHover={reduceMotion ? undefined : { y: -3 }}
      whileTap={reduceMotion ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
      className={isRow ? "shrink-0 py-1" : "h-full"}
    >
      <Link
        to={`/beranda/katalog/${service.slug}`}
        className={[
          "group flex flex-col overflow-hidden rounded-2xl bg-canvas shadow-sm ring-1 ring-line transition-all duration-200 hover:shadow-float hover:ring-link-soft",
          isRow ? "w-64 sm:w-72" : "h-full w-full",
        ].join(" ")}
        aria-label={`Buka detail ${service.title}`}
      >
        {/* Foto layanan + badge overlay */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface">
          <ServiceImage
            src={service.photo}
            alt={service.title}
            className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />

          {service.is_featured && (
            <span className="absolute left-2.5 top-2.5 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-dark shadow-sm">
              Unggulan
            </span>
          )}

          {service.distance_km !== null &&
            service.distance_km !== undefined && (
              <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-canvas/95 px-2.5 py-1 text-xs font-bold text-ink-900 shadow-sm">
                <MapPin
                  size={12}
                  strokeWidth={2.25}
                  className="text-link"
                  aria-hidden="true"
                />
                <span className="tabular-nums">
                  {formatDistance(service.distance_km)}
                </span>
              </span>
            )}

          {photoCount > 1 && (
            <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-full bg-ink-900/75 px-2 py-0.5 text-[11px] font-semibold text-white">
              <Camera size={12} strokeWidth={2} aria-hidden="true" />
              {photoCount}
            </span>
          )}

          {service.video_url && (
            <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-ink-900/80 px-2.5 py-1 text-xs font-semibold text-white">
              <PlayCircle size={13} strokeWidth={2} aria-hidden="true" />
              Video
            </span>
          )}
        </div>

        {/* Konten kartu */}
        <div className="flex flex-1 flex-col gap-2 p-3.5 sm:gap-2.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate rounded-full bg-link-light px-2.5 py-0.5 text-xs font-semibold text-link-dark transition-colors group-hover:bg-link-soft">
              {service.type?.name}
            </span>
            {service.partner?.is_verified && <VerifiedBadge compact />}
          </div>

          <h3 className="line-clamp-2 text-base font-bold leading-snug tracking-tight text-ink-900 transition-colors group-hover:text-link">
            {service.title}
          </h3>

          {/* Info mitra */}
          <div className="flex items-center gap-2">
            <PartnerAvatar
              name={service.partner?.name}
              src={service.partner?.photo}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink-700">
                {service.partner?.name}
              </p>
              <p className="truncate text-xs text-ink-500">
                {[
                  service.partner?.city,
                  experienceYears > 0 ? `${experienceYears} thn` : null,
                  completedJobs > 0 ? `${completedJobs}x kerja` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <ArrowRight
              size={15}
              strokeWidth={2}
              className="hidden shrink-0 -translate-x-1 text-link opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 sm:block"
              aria-hidden="true"
            />
          </div>

          {/* Harga & rating */}
          <div className="mt-auto flex items-end justify-between gap-2 border-t border-line pt-2.5">
            <div className="flex items-center gap-1">
              <Star
                size={14}
                strokeWidth={1.75}
                className="fill-accent text-accent-muted"
                aria-hidden="true"
              />
              <span className="text-sm font-bold tabular-nums text-ink-900">
                {avgRating.toLocaleString("id-ID", {
                  maximumFractionDigits: 1,
                })}
              </span>
              <span className="text-xs tabular-nums text-ink-500">
                ({reviewCount})
              </span>
            </div>

            <p className="shrink-0 whitespace-nowrap text-right">
              <span className="text-base font-extrabold tabular-nums text-brand">
                {formatRupiah(unitAmount)}
              </span>
              <span className="text-xs font-medium text-ink-500">
                {" "}
                / {UNIT_LABELS[unit]}
              </span>
            </p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function PartnerAvatar({ name = "", src }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  if (!src || failed) {
    return (
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-danger"
        aria-hidden="true"
      >
        {initials || "M"}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-7 w-7 shrink-0 rounded-full bg-surface object-cover"
    />
  );
}
