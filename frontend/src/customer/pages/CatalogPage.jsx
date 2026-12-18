import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUp,
  Briefcase,
  Car,
  Clock,
  Flame,
  HardHat,
  HeartPulse,
  Laptop,
  LayoutGrid,
  List,
  MapPin,
  Package,
  Search,
  Shovel,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Wrench,
  X,
} from "lucide-react";
import { getCatalogRequest, getHomeRequest } from "../../features/catalog/api";
import { useAuth } from "../../features/auth/AuthContext";
import { useGeolocation } from "../../hooks/useGeolocation";
import { useSearchHistory } from "../../hooks/useSearchHistory";
import ServiceCard from "../../features/catalog/components/ServiceCard";
import {
  CatalogGridSkeleton,
  ServiceCardSkeleton,
} from "../../features/catalog/components/Skeletons";
import FilterSheet from "../../features/catalog/components/FilterSheet";
import LocationSelectorSheet from "../../features/catalog/components/LocationSelectorSheet";
import EmptyState from "../../features/catalog/components/EmptyState";
import SegmentedControl from "../../components/ui/SegmentedControl";
import { formatCompactRupiah } from "../../lib/format";

const SORTS = [
  { value: "popular", label: "Populer", icon: Flame },
  { value: "nearest", label: "Terdekat", icon: MapPin },
  { value: "cheapest", label: "Termurah", icon: Tag },
  { value: "rating", label: "Rating", icon: Star },
];

const TYPE_ICONS = {
  "hard-hat": HardHat,
  shovel: Shovel,
  package: Package,
  sparkles: Sparkles,
  car: Car,
  wrench: Wrench,
  "heart-pulse": HeartPulse,
  laptop: Laptop,
  briefcase: Briefcase,
};

const UNITS = [
  { value: "hour", label: "Per jam" },
  { value: "day", label: "Per hari" },
];

export default function CatalogPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const reduceMotion = useReducedMotion();
  const { status, coords, areaLabel, request, selectArea } = useGeolocation();
  const { history, addHistory, removeHistory, clearHistory } = useSearchHistory(
    user?.id,
  );

  const urlQuery = searchParams.get("q") ?? "";
  const sort = searchParams.get("sort") ?? "popular";
  const unit = searchParams.get("unit") === "day" ? "day" : "hour";
  const category = searchParams.get("category") ?? undefined;
  const type = searchParams.get("type") ?? undefined;
  const distance = searchParams.get("distance") ?? undefined;
  const priceMin = searchParams.get("price_min") ?? undefined;
  const priceMax = searchParams.get("price_max") ?? undefined;
  const rating = searchParams.get("rating") ?? undefined;

  const [searchInput, setSearchInput] = useState(urlQuery);
  const [searchFocused, setSearchFocused] = useState(false);
  const [viewMode, setViewMode] = useState("grid"); // 'grid' | 'list'
  const [services, setServices] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [categories, setCategories] = useState([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);

  const page = useRef(1);
  const abortRef = useRef(null);
  const searchWrapRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === urlQuery) return;
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set("q", trimmed);
      else next.delete("q");
      setSearchParams(next, { replace: true });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    getHomeRequest()
      .then((data) => {
        if (active) setCategories(data.categories ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const buildParams = useCallback(
    (targetPage) => {
      const params = { sort, per_page: 9, page: targetPage };
      if (urlQuery) params.q = urlQuery;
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
    [
      urlQuery,
      sort,
      category,
      type,
      rating,
      priceMin,
      priceMax,
      distance,
      coords,
    ],
  );

  useEffect(() => {
    page.current = 1;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setError(false);

      getCatalogRequest(buildParams(1), controller.signal)
        .then((data) => {
          setServices(data.data);
          setMeta(data.meta);
        })
        .catch((err) => {
          if (err.name !== "CanceledError" && err.code !== "ERR_CANCELED")
            setError(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    });

    return () => controller.abort();
  }, [buildParams]);

  useEffect(() => {
    if (!urlQuery || urlQuery.length < 2 || loading || error) return;
    const timer = window.setTimeout(() => {
      addHistory(urlQuery);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [urlQuery, loading, error, addHistory]);

  useEffect(() => {
    if (!searchFocused) return;
    const onOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [searchFocused]);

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

  const resetAllFilters = () => {
    setSearchInput("");
    updateParams({
      q: undefined,
      category: undefined,
      type: undefined,
      distance: undefined,
      price_min: undefined,
      price_max: undefined,
      rating: undefined,
    });
  };

  const handleSortClick = (value) => {
    if (value === "nearest" && !coords) {
      setLocationSheetOpen(true);
      return;
    }
    updateParams({ sort: value });
  };

  const activeCategoryObj = categories.find((c) => c.slug === category);
  const allTypes = categories.flatMap((c) => c.types ?? []);
  const activeTypeObj = allTypes.find((t) => t.slug === type);

  const activeFilterCount = [category, type, distance, priceMin, rating].filter(
    Boolean,
  ).length;
  const hasAnyFilterOrQuery = activeFilterCount > 0 || Boolean(urlQuery);

  const title =
    activeTypeObj?.name ?? activeCategoryObj?.name ?? "Katalog layanan";

  return (
    <div className="min-h-full bg-surface pb-24">
      {/* Header katalog ringkas & optimal di mobile */}
      <div className="border-b border-line bg-canvas">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-5 md:px-6 md:pt-6 lg:px-8">
          {/* Baris 1: Judul + jumlah layanan + lokasi */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl lg:text-3xl">
                  {title}
                </h1>
                {meta && (
                  <span className="shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold tabular-nums text-ink-700">
                    {meta.total}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-ink-500 sm:text-sm">
                {areaLabel
                  ? `Area sekitar ${areaLabel}`
                  : "Menampilkan semua area layanan"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setLocationSheetOpen(true)}
              className={[
                "inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all active:scale-95 sm:text-sm",
                coords
                  ? "border-link/20 bg-link-light text-link-dark hover:bg-link-soft"
                  : "border-line bg-surface text-ink-700 hover:bg-line",
              ].join(" ")}
            >
              {coords && (
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-success"
                  aria-hidden="true"
                />
              )}
              <MapPin
                size={14}
                strokeWidth={2}
                className={coords ? "text-link" : "text-ink-500"}
                aria-hidden="true"
              />
              <span className="max-w-28 truncate sm:max-w-none">
                {areaLabel ?? "Pilih lokasi"}
              </span>
            </button>
          </div>

          {/* Baris 2: Search + Tombol Filter sejajar + Dropdown Histori */}
          <div ref={searchWrapRef} className="relative mt-3.5">
            <div className="flex items-center gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const term = searchInput.trim();
                  if (term) addHistory(term);
                  setSearchFocused(false);
                }}
                className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-line bg-surface px-4 transition-colors focus-within:border-link focus-within:bg-canvas focus-within:ring-2 focus-within:ring-link/20 sm:h-12"
              >
                <Search
                  size={18}
                  strokeWidth={1.85}
                  className="shrink-0 text-ink-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari tukang, servis AC, urut..."
                  className="h-full w-full min-w-0 bg-transparent text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none sm:text-base"
                  aria-label="Cari di katalog"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setSearchInput("");
                      updateParams({ q: undefined });
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-line text-ink-500 transition-colors hover:bg-ink-300 active:scale-95"
                  >
                    <X size={13} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </form>

              <FilterPillButton
                onClick={() => setFilterOpen(true)}
                count={activeFilterCount}
              />
            </div>

            <AnimatePresence>
              {searchFocused && !searchInput.trim() && history.length > 0 && (
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 right-0 top-12 z-30 mt-1.5 rounded-2xl bg-canvas p-3.5 shadow-float ring-1 ring-line"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-ink-500">
                      <Clock size={13} strokeWidth={2} aria-hidden="true" />
                      Pencarian terakhir
                    </span>
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="text-xs font-semibold text-ink-500 hover:text-danger"
                    >
                      Hapus semua
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {history.map((term) => (
                      <div
                        key={term}
                        className="inline-flex h-8 items-center overflow-hidden rounded-full bg-surface text-xs font-semibold text-ink-700"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSearchInput(term);
                            updateParams({ q: term });
                            addHistory(term);
                            setSearchFocused(false);
                          }}
                          className="flex h-full items-center pl-3 pr-1.5 hover:bg-link-light hover:text-link-dark"
                        >
                          {term}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeHistory(term)}
                          aria-label={`Hapus histori ${term}`}
                          className="flex h-full items-center pl-1 pr-2 text-ink-500 hover:bg-brand-light hover:text-danger"
                        >
                          <X size={12} strokeWidth={2.25} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Baris 3: Tab jenis layanan dengan ikon */}
          {allTypes.length > 0 && (
            <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-0.5">
              {[
                { slug: undefined, name: "Semua", icon: null },
                ...allTypes.map((t) => ({
                  slug: t.slug,
                  name: t.name,
                  icon: t.icon,
                })),
              ].map((tab) => {
                const active =
                  tab.slug === undefined
                    ? !type && !category
                    : type === tab.slug;
                const TabIcon = tab.icon
                  ? (TYPE_ICONS[tab.icon] ?? Briefcase)
                  : LayoutGrid;
                return (
                  <button
                    key={tab.slug ?? "all"}
                    type="button"
                    onClick={() =>
                      updateParams({
                        type:
                          tab.slug === undefined
                            ? undefined
                            : active
                              ? undefined
                              : tab.slug,
                        category: undefined,
                      })
                    }
                    className={[
                      "relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors active:scale-95 sm:text-sm",
                      active
                        ? "text-white"
                        : "border border-line/70 bg-surface text-ink-700 hover:bg-line",
                    ].join(" ")}
                  >
                    {active && (
                      <motion.span
                        layoutId="catalog-type-pill"
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 420, damping: 34 }
                        }
                        className="absolute inset-0 rounded-full bg-ink-900"
                        aria-hidden="true"
                      />
                    )}
                    <TabIcon
                      size={14}
                      strokeWidth={2}
                      className="relative z-10 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="relative z-10">{tab.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Baris 4: Urutkan + Satuan Tarif + Mode Tampilan (Grid/List) */}
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <SortChips
              sort={sort}
              onChange={handleSortClick}
              hasCoords={!!coords}
              reduceMotion={reduceMotion}
            />

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <SegmentedControl
                options={UNITS}
                value={unit}
                onChange={(value) => updateParams({ unit: value })}
                size="sm"
                layoutId="catalog-unit"
              />

              {/* Toggle Grid / List */}
              <div
                className="inline-flex rounded-full border border-line/70 bg-surface p-1"
                role="group"
                aria-label="Mode tampilan"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Tampilan grid"
                  aria-pressed={viewMode === "grid"}
                  className={[
                    "flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                    viewMode === "grid"
                      ? "bg-canvas text-ink-900 shadow-sm"
                      : "text-ink-500 hover:text-ink-700",
                  ].join(" ")}
                >
                  <LayoutGrid size={16} strokeWidth={2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="Tampilan list ringkas"
                  aria-pressed={viewMode === "list"}
                  className={[
                    "flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                    viewMode === "list"
                      ? "bg-canvas text-ink-900 shadow-sm"
                      : "text-ink-500 hover:text-ink-700",
                  ].join(" ")}
                >
                  <List size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Chip filter aktif */}
          {hasAnyFilterOrQuery && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {urlQuery && (
                <ActiveChip
                  label={`"${urlQuery}"`}
                  onRemove={() => {
                    setSearchInput("");
                    updateParams({ q: undefined });
                  }}
                />
              )}
              {type && (
                <ActiveChip
                  label={activeTypeObj?.name ?? type}
                  onRemove={() => updateParams({ type: undefined })}
                />
              )}
              {category && (
                <ActiveChip
                  label={activeCategoryObj?.name ?? category}
                  onRemove={() => updateParams({ category: undefined })}
                />
              )}
              {distance && (
                <ActiveChip
                  label={`< ${distance} km`}
                  onRemove={() => updateParams({ distance: undefined })}
                />
              )}
              {priceMin !== undefined && (
                <ActiveChip
                  label={`${formatCompactRupiah(priceMin)} - ${formatCompactRupiah(priceMax ?? 10000000)}`}
                  onRemove={() =>
                    updateParams({ price_min: undefined, price_max: undefined })
                  }
                />
              )}
              {rating && (
                <ActiveChip
                  label={`Rating ${rating}+`}
                  onRemove={() => updateParams({ rating: undefined })}
                />
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2 text-xs font-semibold text-link hover:underline"
              >
                Reset
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Daftar katalog (Grid atau List ringkas) */}
      <div className="mx-auto max-w-6xl px-4 pt-5 md:px-6 md:pt-6 lg:px-8">
        {loading ? (
          <CatalogGridSkeleton
            count={viewMode === "list" ? 6 : 9}
            variant={viewMode}
          />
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
            description="Coba ubah kata kunci atau kurangi filter jarak dan harga."
            action={
              hasAnyFilterOrQuery ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
                >
                  Reset filter
                </button>
              ) : null
            }
          />
        ) : (
          <div
            className={
              viewMode === "list"
                ? "grid grid-cols-1 gap-3 lg:grid-cols-2"
                : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5"
            }
          >
            <AnimatePresence initial={false}>
              {services.map((service) => (
                <motion.div
                  key={`${viewMode}-${service.slug}`}
                  layout={!reduceMotion}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                >
                  <ServiceCard
                    service={service}
                    unit={unit}
                    variant={viewMode}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
            {loadingMore && <ServiceCardSkeleton variant={viewMode} />}
          </div>
        )}

        {meta && !loading && services.length > 0 && (
          <div className="mt-8 flex flex-col items-center gap-3">
            <div className="flex w-full max-w-xs flex-col items-center gap-1.5">
              <p className="text-xs font-semibold text-ink-500">
                Menampilkan {services.length} dari {meta.total} layanan
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-link transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round((services.length / Math.max(1, meta.total)) * 100))}%`,
                  }}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {meta.has_more && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="h-11 rounded-btn bg-ink-900 px-6 text-sm font-semibold text-white transition-all hover:bg-ink-700 active:scale-95 disabled:opacity-50"
                >
                  {loadingMore ? "Memuat..." : "Muat lebih banyak"}
                </button>
              )}
              {services.length > 6 && (
                <button
                  type="button"
                  onClick={() =>
                    window.scrollTo({ top: 0, behavior: "smooth" })
                  }
                  className="inline-flex h-11 items-center gap-1.5 rounded-btn border border-line bg-canvas px-4 text-sm font-semibold text-ink-700 transition-colors hover:bg-surface active:scale-95"
                >
                  <ArrowUp size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Ke atas</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={applyFilters}
        categories={categories}
        hasLocation={!!coords}
        onRequestLocation={() => {
          setFilterOpen(false);
          setLocationSheetOpen(true);
        }}
        initialFilters={{
          category,
          type,
          distance: distance ? Number(distance) : undefined,
          priceMin: priceMin ? Number(priceMin) : undefined,
          priceMax: priceMax ? Number(priceMax) : undefined,
          rating: rating ? Number(rating) : undefined,
        }}
      />

      <LocationSelectorSheet
        open={locationSheetOpen}
        onClose={() => setLocationSheetOpen(false)}
        status={status}
        areaLabel={areaLabel}
        onRequestGps={request}
        onSelectArea={selectArea}
      />
    </div>
  );
}

function ActiveChip({ label, onRemove }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex h-7 items-center gap-1 rounded-full bg-link-light px-2.5 text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft"
    >
      <span>{label}</span>
      <X size={12} strokeWidth={2.25} aria-hidden="true" />
    </button>
  );
}

function FilterPillButton({ onClick, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-all active:scale-95 sm:px-4",
        count > 0
          ? "bg-ink-900 text-white"
          : "bg-surface text-ink-700 hover:bg-line",
      ].join(" ")}
      aria-label={`Buka filter${count > 0 ? `, ${count} aktif` : ""}`}
    >
      <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
      <span className="hidden sm:inline">Filter</span>
      {count > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-accent-dark">
          {count}
        </span>
      )}
    </button>
  );
}

function SortChips({ sort, onChange, hasCoords, reduceMotion }) {
  return (
    <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto">
      {SORTS.map((option) => {
        const active =
          sort === option.value && (option.value !== "nearest" || hasCoords);
        const SortIcon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={[
              "relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors active:scale-95 sm:text-sm",
              active ? "text-white" : "bg-surface text-ink-700 hover:bg-line",
            ].join(" ")}
          >
            {active && (
              <motion.span
                layoutId="catalog-sort-pill"
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 34 }
                }
                className="absolute inset-0 rounded-full bg-link"
                aria-hidden="true"
              />
            )}
            <SortIcon
              size={13}
              strokeWidth={2}
              className="relative z-10 shrink-0"
              aria-hidden="true"
            />
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
