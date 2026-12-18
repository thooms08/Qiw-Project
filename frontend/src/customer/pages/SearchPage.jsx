import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { getCatalogRequest, getHomeRequest } from "../../features/catalog/api";
import { useAuth } from "../../features/auth/AuthContext";
import { useGeolocation } from "../../hooks/useGeolocation";
import { useSearchHistory } from "../../hooks/useSearchHistory";
import ServiceCard from "../../features/catalog/components/ServiceCard";
import { CatalogGridSkeleton } from "../../features/catalog/components/Skeletons";
import LocationSelectorSheet from "../../features/catalog/components/LocationSelectorSheet";
import EmptyState from "../../features/catalog/components/EmptyState";
import SegmentedControl from "../../components/ui/SegmentedControl";

const UNITS = [
  { value: "hour", label: "Per jam" },
  { value: "day", label: "Per hari" },
];

const QUICK_KEYWORDS = [
  "Tukang Bangunan",
  "Servis AC",
  "Tukang Urut",
  "Bersih Rumah",
  "Angkut Barang",
  "Supir Pribadi",
  "Servis Laptop",
  "Makeup Wisuda",
  "Atap Bocor",
];

export default function SearchPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const reduceMotion = useReducedMotion();
  const { status, coords, areaLabel, request, selectArea } = useGeolocation();
  const { history, addHistory, removeHistory, clearHistory } = useSearchHistory(
    user?.id,
  );

  const urlQuery = searchParams.get("q") ?? "";
  const [input, setInput] = useState(urlQuery);
  const [debounced, setDebounced] = useState(urlQuery);
  const [results, setResults] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [categories, setCategories] = useState([]);
  const [unit, setUnit] = useState("hour");
  const [viewMode, setViewMode] = useState("grid");
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);

  const inputRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(input.trim());
      const next = new URLSearchParams(searchParams);
      if (input.trim()) next.set("q", input.trim());
      else next.delete("q");
      if (next.toString() !== searchParams.toString()) {
        setSearchParams(next, { replace: true });
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    if (debounced) return;
    let active = true;
    getHomeRequest()
      .then((data) => {
        if (active) setCategories(data.categories ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [debounced]);

  useEffect(() => {
    if (!debounced) {
      abortRef.current?.abort();
      Promise.resolve().then(() => {
        setResults([]);
        setMeta(null);
        setLoading(false);
        setError(false);
      });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setError(false);

      getCatalogRequest(
        {
          q: debounced,
          per_page: 9,
          sort: coords ? "nearest" : "popular",
          ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        },
        controller.signal,
      )
        .then((data) => {
          setResults(data.data);
          setMeta(data.meta);
        })
        .catch((err) => {
          if (err.name !== "CanceledError" && err.code !== "ERR_CANCELED") {
            setError(true);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    });

    return () => controller.abort();
  }, [debounced, coords]);

  useEffect(() => {
    if (!debounced || debounced.length < 2 || loading || error) return;
    const timer = window.setTimeout(() => {
      addHistory(debounced);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [debounced, loading, error, addHistory]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const term = input.trim();
    if (!term) return;
    addHistory(term);
    setDebounced(term);
    inputRef.current?.blur();
  };

  const applyKeyword = (term) => {
    setInput(term);
    setDebounced(term);
    addHistory(term);
  };

  const suggestions = categories.flatMap((c) => c.types).slice(0, 9);

  return (
    <div className="min-h-full bg-surface pb-24">
      <div className="border-b border-line bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-4 md:px-6 lg:px-8">
          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Kembali"
              onClick={() => window.history.back()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95"
            >
              <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <div className="flex h-12 flex-1 items-center gap-3 rounded-full bg-surface px-4 transition-colors focus-within:bg-canvas focus-within:ring-2 focus-within:ring-link">
              <Search
                size={20}
                strokeWidth={1.75}
                className="shrink-0 text-ink-500"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="search"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Cari tukang bangunan, servis AC, tukang urut..."
                className="h-full w-full bg-transparent text-base text-ink-900 placeholder:text-ink-300 focus:outline-none"
                aria-label="Kata kunci pencarian"
              />
              {input && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setInput("");
                    inputRef.current?.focus();
                  }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-line text-ink-500 transition-colors hover:bg-ink-300 active:scale-95"
                >
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          </form>

          <div className="mt-2.5 flex items-center justify-between pl-1 sm:pl-14">
            <button
              type="button"
              onClick={() => setLocationSheetOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition-colors hover:text-link"
            >
              <MapPin
                size={13}
                strokeWidth={2}
                className="text-link"
                aria-hidden="true"
              />
              <span>
                {areaLabel
                  ? `Prioritas dekat ${areaLabel}`
                  : "Pilih lokasi untuk urutan terdekat"}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-5 md:px-6 lg:px-8">
        {!debounced && (
          <div className="flex flex-col gap-5">
            {/* Histori pencarian */}
            <AnimatePresence initial={false}>
              {history.length > 0 && (
                <motion.section
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  className="rounded-2xl bg-canvas p-4 shadow-sm sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock
                        size={16}
                        strokeWidth={2}
                        className="text-ink-500"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-bold text-ink-900">
                        Pencarian terakhir
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="inline-flex items-center gap-1 rounded-btn px-2 py-1 text-xs font-semibold text-ink-500 transition-colors hover:bg-brand-light hover:text-danger active:scale-95"
                    >
                      <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                      Hapus semua
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <AnimatePresence initial={false}>
                      {history.map((term) => (
                        <motion.div
                          key={term}
                          layout={!reduceMotion}
                          initial={
                            reduceMotion ? false : { opacity: 0, scale: 0.94 }
                          }
                          animate={{ opacity: 1, scale: 1 }}
                          exit={
                            reduceMotion
                              ? undefined
                              : { opacity: 0, scale: 0.9 }
                          }
                          transition={{ duration: 0.15 }}
                          className="inline-flex h-9 items-center overflow-hidden rounded-full bg-surface text-sm font-semibold text-ink-700"
                        >
                          <button
                            type="button"
                            onClick={() => applyKeyword(term)}
                            className="flex h-full items-center gap-1.5 pl-3.5 pr-2 transition-colors hover:bg-link-light hover:text-link-dark active:scale-95"
                          >
                            <Clock
                              size={13}
                              strokeWidth={2}
                              className="text-ink-500"
                              aria-hidden="true"
                            />
                            <span>{term}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeHistory(term)}
                            aria-label={`Hapus histori ${term}`}
                            className="flex h-full items-center pl-1 pr-2.5 text-ink-500 transition-colors hover:bg-brand-light hover:text-danger"
                          >
                            <X
                              size={13}
                              strokeWidth={2.25}
                              aria-hidden="true"
                            />
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>

            {/* Pencarian populer */}
            <section className="rounded-2xl bg-canvas p-4 shadow-sm sm:p-5">
              <p className="text-sm font-bold text-ink-900">
                Pencarian populer
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK_KEYWORDS.map((keyword) => (
                  <button
                    key={keyword}
                    type="button"
                    onClick={() => applyKeyword(keyword)}
                    className="h-9 rounded-full bg-surface px-4 text-sm font-semibold text-ink-700 transition-all hover:-translate-y-0.5 hover:bg-link-light hover:text-link-dark active:scale-95"
                  >
                    {keyword}
                  </button>
                ))}
              </div>
            </section>

            {/* Jenis layanan */}
            {suggestions.length > 0 && (
              <section className="rounded-2xl bg-canvas p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-ink-900">
                    Jenis layanan di QIW
                  </p>
                  <Link
                    to="/beranda/katalog"
                    className="text-sm font-semibold text-link hover:underline"
                  >
                    Buka katalog
                  </Link>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {suggestions.map((type) => (
                    <Link
                      key={type.slug}
                      to={`/beranda/katalog?type=${type.slug}`}
                      className="group flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-sm font-semibold text-ink-900 transition-all hover:-translate-y-0.5 hover:bg-link-light hover:text-link-dark active:scale-[0.98]"
                    >
                      <span>{type.name}</span>
                      <ChevronRight
                        size={16}
                        strokeWidth={2}
                        className="text-ink-300 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-link"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {debounced && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <p
                className="text-sm font-medium text-ink-700"
                aria-live="polite"
              >
                {loading
                  ? "Mencari layanan..."
                  : error
                    ? "Gagal memuat hasil."
                    : `${meta?.total ?? 0} hasil untuk "${debounced}"`}
              </p>

              <div className="flex items-center gap-2">
                <SegmentedControl
                  options={UNITS}
                  value={unit}
                  onChange={setUnit}
                  size="sm"
                  layoutId="search-unit"
                />
                <div
                  className="inline-flex rounded-full bg-canvas p-1 shadow-sm"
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
                        ? "bg-surface text-ink-900"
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
                        ? "bg-surface text-ink-900"
                        : "text-ink-500 hover:text-ink-700",
                    ].join(" ")}
                  >
                    <List size={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4" onClickCapture={() => addHistory(debounced)}>
              {loading ? (
                <CatalogGridSkeleton count={6} variant={viewMode} />
              ) : error ? (
                <EmptyState
                  title="Gagal memuat hasil"
                  description="Periksa koneksi internet kamu, lalu coba lagi."
                />
              ) : results.length === 0 ? (
                <EmptyState
                  title={`Tidak ada hasil untuk "${debounced}"`}
                  description="Coba kata kunci lain seperti bangunan, AC, urut, pindahan, atau supir."
                  action={
                    <button
                      type="button"
                      onClick={() => setInput("")}
                      className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
                    >
                      Lihat histori & saran
                    </button>
                  }
                />
              ) : (
                <div
                  className={
                    viewMode === "list"
                      ? "grid grid-cols-1 gap-3 lg:grid-cols-2"
                      : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  }
                >
                  {results.map((service, index) => (
                    <motion.div
                      key={`${viewMode}-${service.slug}`}
                      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: Math.min(index * 0.03, 0.18),
                        duration: 0.18,
                      }}
                    >
                      <ServiceCard
                        service={service}
                        unit={unit}
                        variant={viewMode}
                      />
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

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
