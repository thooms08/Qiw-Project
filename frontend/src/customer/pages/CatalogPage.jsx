import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Filter, Search, SlidersHorizontal } from 'lucide-react';
import { getCatalogRequest, getHomeRequest } from '../../features/catalog/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import ServiceCard from '../../features/catalog/components/ServiceCard';
import { CatalogGridSkeleton, ServiceCardSkeleton } from '../../features/catalog/components/Skeletons';
import FilterSheet from '../../features/catalog/components/FilterSheet';
import EmptyState from '../../features/catalog/components/EmptyState';
import SegmentedControl from '../../components/ui/SegmentedControl';
import { UNIT_LABELS } from '../../lib/format';

const SORTS = [
  { value: 'popular', label: 'Populer' },
  { value: 'nearest', label: 'Terdekat' },
  { value: 'cheapest', label: 'Termurah' },
  { value: 'rating', label: 'Rating' },
];

const UNITS = [
  { value: 'minute', label: 'Per menit' },
  { value: 'hour', label: 'Per jam' },
  { value: 'day', label: 'Per hari' },
];

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { status, coords } = useGeolocation();

  const sort = searchParams.get('sort') ?? 'popular';
  const unit = searchParams.get('unit') ?? 'hour';
  const category = searchParams.get('category') ?? undefined;
  const type = searchParams.get('type') ?? undefined;
  const distance = searchParams.get('distance') ?? undefined;
  const priceMin = searchParams.get('price_min') ?? undefined;
  const priceMax = searchParams.get('price_max') ?? undefined;
  const rating = searchParams.get('rating') ?? undefined;

  const [services, setServices] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [categories, setCategories] = useState([]);
  const [filterOpen, setFilterOpen] = useState(false);

  const page = useRef(1);
  const abortRef = useRef(null);

  // Muat kategori untuk filter (sekali)
  useEffect(() => {
    let active = true;
    getHomeRequest()
      .then((data) => {
        if (active) setCategories(data.categories);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const buildParams = useCallback(
    (targetPage) => {
      const params = { sort, per_page: 9, page: targetPage };
      if (category) params.category = category;
      if (type) params.type = type;
      if (rating) params.rating = rating;
      if (priceMin) params.price_min = priceMin;
      if (priceMax) params.price_max = priceMax;
      if (coords) {
        params.lat = coords.lat;
        params.lng = coords.lng;
        if (distance) params.distance = distance;
      }
      return params;
    },
    [sort, category, type, rating, priceMin, priceMax, distance, coords?.lat, coords?.lng]
  );

  // Fetch utama (dipicu filter/urutan/lokasi berubah)
  useEffect(() => {
    page.current = 1;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(false);

    getCatalogRequest(buildParams(1), controller.signal)
      .then((data) => {
        setServices(data.data);
        setMeta(data.meta);
      })
      .catch((err) => {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [buildParams]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = page.current + 1;
      const data = await getCatalogRequest(buildParams(next));
      page.current = next;
      setServices((prev) => [...prev, ...data.data]);
      setMeta(data.meta);
    } finally {
      setLoadingMore(false);
    }
  };

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined || value === null) next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next, { replace: true });
  };

  const applyFilters = (draft) => {
    updateParams({
      category: draft.category,
      type: draft.type,
      distance: draft.distance,
      price_min: draft.priceMin,
      price_max: draft.priceMax,
      rating: draft.rating,
    });
    setFilterOpen(false);
  };

  const activeFilterCount = [category, type, distance, priceMin, rating].filter(Boolean).length;

  const title = category
    ? categories.find((c) => c.slug === category)?.name
    : type
      ? categories.flatMap((c) => c.types).find((t) => t.slug === type)?.name
      : 'Katalog layanan';

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 md:px-6 lg:px-8">
      <h1 className="text-xl font-bold tracking-tight text-ink-900 md:text-2xl">
        {title ?? 'Katalog layanan'}
      </h1>
      <p className="mt-0.5 text-sm text-ink-500">
        {meta ? `${meta.total} layanan tersedia` : 'Memuat layanan...'}
        {coords && status === 'granted' ? ' di sekitar kamu' : ''}
      </p>

      {/* Bar kontrol: cari, filter, urutan */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterPillButton onClick={() => setFilterOpen(true)} count={activeFilterCount} />
        <SortChips sort={sort} onChange={(value) => updateParams({ sort: value })} hasCoords={!!coords} />
        <button
          type="button"
          onClick={() => navigate('/cari')}
          className="ml-auto flex h-9 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold text-ink-500 transition-colors hover:bg-line"
        >
          <Search size={15} strokeWidth={2} aria-hidden="true" />
          Cari
        </button>
      </div>

      {/* Pemilih satuan tarif */}
      <div className="mt-3 flex items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          Tarif
        </span>
        <SegmentedControl
          options={UNITS}
          value={unit}
          onChange={(value) => updateParams({ unit: value })}
          size="sm"
          layoutId="catalog-unit"
        />
        <span className="hidden text-xs text-ink-500 sm:block">
          Menampilkan harga per {UNIT_LABELS[unit]}
        </span>
      </div>

      {/* Grid kartu */}
      <div className="mt-6">
        {loading ? (
          <CatalogGridSkeleton count={9} />
        ) : error ? (
          <EmptyState
            title="Gagal memuat katalog"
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
        ) : services.length === 0 ? (
          <EmptyState
            title="Tidak ada layanan yang cocok"
            description="Coba ubah filter atau kurangi batasan jarak dan harga."
            action={
              activeFilterCount > 0 ? (
                <button
                  type="button"
                  onClick={() => updateParams({ category: undefined, type: undefined, distance: undefined, price_min: undefined, price_max: undefined, rating: undefined })}
                  className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
                >
                  Reset filter
                </button>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence initial={false}>
              {services.map((service) => (
                <motion.div
                  key={service.slug}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <ServiceCard service={service} unit={unit} />
                </motion.div>
              ))}
            </AnimatePresence>
            {loadingMore && <ServiceCardSkeleton />}
          </div>
        )}
      </div>

      {/* Muat lebih banyak */}
      {meta?.has_more && !loading && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="h-12 rounded-btn bg-ink-900 px-6 text-sm font-semibold text-white transition-all hover:bg-ink-700 active:scale-95 disabled:opacity-50"
          >
            {loadingMore ? 'Memuat...' : 'Muat lebih banyak'}
          </button>
        </div>
      )}

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={applyFilters}
        categories={categories}
        hasLocation={!!coords}
        initialFilters={{
          category,
          type,
          distance: distance ? Number(distance) : undefined,
          priceMin: priceMin ? Number(priceMin) : undefined,
          priceMax: priceMax ? Number(priceMax) : undefined,
          rating: rating ? Number(rating) : undefined,
        }}
      />
    </div>
  );
}

function FilterPillButton({ onClick, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all active:scale-95',
        count > 0
          ? 'bg-ink-900 text-white'
          : 'bg-surface text-ink-700 hover:bg-line',
      ].join(' ')}
      aria-label={`Buka filter${count > 0 ? `, ${count} aktif` : ''}`}
    >
      <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
      Filter
      {count > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-ink-900">
          {count}
        </span>
      )}
    </button>
  );
}

function SortChips({ sort, onChange, hasCoords }) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto">
      {SORTS.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={option.value === 'nearest' && !hasCoords}
          onClick={() => onChange(option.value)}
          className={[
            'h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-all active:scale-95',
            option.value === 'nearest' && !hasCoords
              ? 'cursor-not-allowed bg-surface text-ink-300'
              : sort === option.value
                ? 'bg-link text-white'
                : 'bg-surface text-ink-700 hover:bg-line',
          ].join(' ')}
          title={option.value === 'nearest' && !hasCoords ? 'Aktifkan lokasi untuk urutan terdekat' : undefined}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
