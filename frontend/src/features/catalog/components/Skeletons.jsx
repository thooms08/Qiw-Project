/**
 * Skeleton shimmer — bentuk mengikuti konten asli.
 */

export function ServiceCardSkeleton({ variant = 'grid' }) {
  const cls =
    variant === 'row'
      ? 'flex w-44 shrink-0 flex-col gap-3 sm:w-52'
      : 'flex w-full flex-col overflow-hidden rounded-2xl';

  return (
    <div className={`${cls} animate-pulse`} aria-hidden="true">
      <div className={variant === 'row' ? 'aspect-[4/3] w-full rounded-xl bg-surface' : 'aspect-[16/9] w-full bg-surface'} />
      <div className="flex flex-col gap-2 p-4">
        <div className="h-3 w-24 rounded bg-surface" />
        <div className="h-4 w-3/4 rounded bg-surface" />
        <div className="h-3 w-1/2 rounded bg-surface" />
        <div className="h-3 w-2/3 rounded bg-surface" />
        <div className="mt-1 h-5 w-1/2 rounded bg-surface" />
      </div>
    </div>
  );
}

export function CatalogGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <ServiceCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function CarouselSkeleton({ count = 3 }) {
  return (
    <div className="no-scrollbar flex gap-3 overflow-hidden">
      {Array.from({ length: count }, (_, i) => (
        <ServiceCardSkeleton key={i} variant="row" />
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Memuat layanan">
      <div className="aspect-[16/10] w-full bg-surface" />
      <div className="flex flex-col gap-3 p-5">
        <div className="h-4 w-28 rounded bg-surface" />
        <div className="h-7 w-3/4 rounded bg-surface" />
        <div className="h-4 w-1/2 rounded bg-surface" />
        <div className="h-24 w-full rounded-2xl bg-surface" />
        <div className="h-6 w-1/3 rounded bg-surface" />
        <div className="h-40 w-full rounded-2xl bg-surface" />
      </div>
    </div>
  );
}
