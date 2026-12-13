/**
 * Skeleton shimmer, bentuk mengikuti konten asli.
 */

export function ServiceCardSkeleton({ variant = 'grid' }) {
  if (variant === 'list') {
    return (
      <div className="flex animate-pulse items-center gap-3.5 rounded-2xl bg-canvas p-3 shadow-sm" aria-hidden="true">
        <div className="h-24 w-24 shrink-0 rounded-xl bg-surface sm:h-28 sm:w-32" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-3.5 w-24 rounded-full bg-surface" />
          <div className="h-4 w-4/5 rounded bg-surface" />
          <div className="h-3 w-1/2 rounded bg-surface" />
          <div className="mt-1 flex items-center justify-between">
            <div className="h-3.5 w-16 rounded bg-surface" />
            <div className="h-4 w-24 rounded bg-surface" />
          </div>
        </div>
      </div>
    );
  }

  const cls =
    variant === 'row'
      ? 'flex w-64 shrink-0 flex-col overflow-hidden rounded-2xl bg-canvas shadow-sm sm:w-72'
      : 'flex w-full flex-col overflow-hidden rounded-2xl bg-canvas shadow-sm';

  return (
    <div className={`${cls} animate-pulse`} aria-hidden="true">
      <div className="aspect-[16/10] w-full bg-surface" />
      <div className="flex flex-col gap-2.5 p-4">
        <div className="h-3.5 w-24 rounded-full bg-surface" />
        <div className="h-4 w-4/5 rounded bg-surface" />
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-surface" />
          <div className="h-3 w-1/2 rounded bg-surface" />
        </div>
        <div className="mt-1 flex items-center justify-between pt-2">
          <div className="h-4 w-1/3 rounded bg-surface" />
          <div className="h-5 w-1/3 rounded bg-surface" />
        </div>
      </div>
    </div>
  );
}

export function CatalogGridSkeleton({ count = 6, variant = 'grid' }) {
  if (variant === 'list') {
    return (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {Array.from({ length: count }, (_, i) => (
          <ServiceCardSkeleton key={i} variant="list" />
        ))}
      </div>
    );
  }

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
    <div className="no-scrollbar flex gap-3.5 overflow-hidden">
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
