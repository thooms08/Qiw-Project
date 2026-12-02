import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronLeft, Search, X } from 'lucide-react';
import { getCatalogRequest, getHomeRequest } from '../../features/catalog/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import ServiceCard from '../../features/catalog/components/ServiceCard';
import { CatalogGridSkeleton } from '../../features/catalog/components/Skeletons';
import EmptyState from '../../features/catalog/components/EmptyState';
import SegmentedControl from '../../components/ui/SegmentedControl';

const UNITS = [
  { value: 'minute', label: 'Menit' },
  { value: 'hour', label: 'Jam' },
  { value: 'day', label: 'Hari' },
];

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { coords } = useGeolocation();

  const urlQuery = searchParams.get('q') ?? '';
  const [input, setInput] = useState(urlQuery);
  const [debounced, setDebounced] = useState(urlQuery);
  const [results, setResults] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [unit, setUnit] = useState('hour');

  const inputRef = useRef(null);
  const abortRef = useRef(null);

  // Fokus otomatis saat halaman dibuka
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Debounce input → state + sinkron URL (bisa dibagikan, tombol kembali normal)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(input.trim());
      const next = new URLSearchParams(searchParams);
      if (input.trim()) next.set('q', input.trim());
      else next.delete('q');
      if (next.toString() !== searchParams.toString()) {
        setSearchParams(next, { replace: true });
      }
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  // Saran jenis layanan saat kolom kosong
  useEffect(() => {
    if (debounced) return;
    let active = true;
    getHomeRequest()
      .then((data) => {
        if (active) {
          setSuggestions(data.categories.flatMap((c) => c.types).slice(0, 9));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [debounced]);

  // Pencarian AJAX: request lama dibatalkan bila input berubah
  useEffect(() => {
    if (!debounced) {
      setResults([]);
      setMeta(null);
      setLoading(false);
      setError(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(false);

    getCatalogRequest(
      {
        q: debounced,
        per_page: 9,
        sort: 'popular',
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      },
      controller.signal
    )
      .then((data) => {
        setResults(data.data);
        setMeta(data.meta);
      })
      .catch((err) => {
        if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debounced, coords?.lat, coords?.lng]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-4 md:px-6 lg:px-8">
      {/* Kolom pencarian */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Kembali"
          onClick={() => window.history.back()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 transition-colors hover:bg-line active:scale-95"
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <div className="flex h-12 flex-1 items-center gap-3 rounded-full bg-surface px-4 focus-within:ring-2 focus-within:ring-link">
          <Search size={20} strokeWidth={1.75} className="shrink-0 text-ink-500" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Cari jasa, jenis layanan, atau nama mitra..."
            className="h-full w-full bg-transparent text-base text-ink-900 placeholder:text-ink-300 focus:outline-none"
            aria-label="Kata kunci pencarian"
          />
          {input && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => {
                setInput('');
                inputRef.current?.focus();
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-line text-ink-500 transition-colors hover:bg-ink-300 active:scale-95"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Saran saat kosong */}
      {!debounced && (
        <div className="mt-6">
          <p className="text-sm font-semibold text-ink-500">Coba cari berdasarkan jenis layanan</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((type) => (
              <button
                key={type.slug}
                type="button"
                onClick={() => setInput(type.name)}
                className="h-9 rounded-full bg-surface px-4 text-sm font-semibold text-ink-700 transition-colors hover:bg-link-light hover:text-link-dark active:scale-95"
              >
                {type.name}
              </button>
            ))}
          </div>
          <p className="mt-6 text-sm text-ink-500">
            Atau jelajahi{' '}
            <Link to="/katalog" className="font-semibold text-link hover:underline">
              katalog lengkap
            </Link>
            .
          </p>
        </div>
      )}

      {/* Hasil */}
      {debounced && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-500" aria-live="polite">
              {loading
                ? 'Mencari...'
                : error
                  ? 'Gagal memuat hasil.'
                  : `${meta?.total ?? 0} hasil untuk "${debounced}"`}
            </p>
            <SegmentedControl
              options={UNITS}
              value={unit}
              onChange={setUnit}
              size="sm"
              layoutId="search-unit"
            />
          </div>

          <div className="mt-4">
            {loading ? (
              <CatalogGridSkeleton count={6} />
            ) : error ? (
              <EmptyState
                title="Gagal memuat hasil"
                description="Periksa koneksi internet kamu, lalu coba lagi."
              />
            ) : results.length === 0 ? (
              <EmptyState
                title={`Tidak ada hasil untuk "${debounced}"`}
                description="Coba kata kunci lain, misalnya nama jenis layanan seperti AC, makeup, atau supir."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((service, index) => (
                  <motion.div
                    key={service.slug}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(index * 0.03, 0.2), duration: 0.2 }}
                  >
                    <ServiceCard service={service} unit={unit} />
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
