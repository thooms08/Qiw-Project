import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  Flame,
  HardHat,
  HeartPulse,
  Laptop,
  Briefcase,
  Car,
  ChevronRight,
  MapPin,
  Search,
  Sparkles,
  Star,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { getHomeRequest } from '../../features/catalog/api';
import ServiceCard from '../../features/catalog/components/ServiceCard';
import { CarouselSkeleton } from '../../features/catalog/components/Skeletons';
import LocationPermissionSheet from '../../features/catalog/components/LocationPermissionSheet';
import EmptyState from '../../features/catalog/components/EmptyState';

/** Ikon kategori (kunci icon dari backend / seeder). */
const CATEGORY_ICONS = {
  'hard-hat': HardHat,
  shovel: HardHat,
  package: Briefcase,
  sparkles: Sparkles,
  car: Car,
  wrench: Wrench,
  'heart-pulse': HeartPulse,
  laptop: Laptop,
  briefcase: Briefcase,
};

/** Aksi cepat beranda: sesuai kebutuhan platform jasa harian. */
const QUICK_LINKS = [
  { to: '/katalog?sort=nearest', label: 'Terdekat', icon: MapPin, tint: 'bg-link-light text-link' },
  { to: '/katalog?sort=popular', label: 'Populer', icon: Flame, tint: 'bg-brand-light text-brand' },
  { to: '/katalog?sort=rating', label: 'Rating terbaik', icon: Star, tint: 'bg-accent-light text-accent-dark' },
  { to: '/katalog?sort=cheapest', label: 'Termurah', icon: TrendingUp, tint: 'bg-link-light text-link' },
];

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { status, coords, shouldShowPrompt, request, decline } = useGeolocation();

  const [home, setHome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    // coords bisa null (belum diizinkan) — endpoint tetap berfungsi
    getHomeRequest(coords)
      .then((data) => {
        if (active) setHome(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [coords?.lat, coords?.lng]);

  const firstName = user?.name?.split(' ')[0] ?? 'Kamu';

  return (
    <div className="bg-canvas">
      {/* Header brand dengan sapaan besar */}
      <header className="bg-brand px-4 pb-14 pt-6 text-white md:px-6 lg:px-8 lg:pb-16 lg:pt-8">
        <div className="mx-auto flex max-w-6xl items-start justify-between">
          <div>
            <p className="text-sm font-medium text-white/80">Selamat datang kembali</p>
            <h1
              className="mt-1 text-display font-extrabold tracking-tight"
              style={{ fontSize: 'clamp(1.75rem, 5vw, 2.5rem)' }}
            >
              Halo, {firstName}
            </h1>
          </div>
          <button
            type="button"
            aria-label="Notifikasi"
            className="relative mt-1 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25 active:scale-95"
            onClick={() => navigate('/pesanan')}
          >
            <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          </button>
        </div>

        <Link
          to="/cari"
          className="mx-auto mt-6 flex max-w-6xl items-center gap-3 rounded-full bg-white px-4 py-3.5 text-ink-500 shadow-sm transition-all active:scale-[0.98]"
        >
          <Search size={20} strokeWidth={1.75} aria-hidden="true" />
          <span className="text-base">Cari jasa harian...</span>
        </Link>
      </header>

      {/* Konten menimpa header */}
      <div className="mx-auto -mt-8 max-w-6xl rounded-t-3xl bg-canvas px-4 pb-28 pt-6 md:px-6 lg:-mt-10 lg:px-8">
        {/* Aksi cepat */}
        <section aria-labelledby="quick" className="mb-8">
          <h2 id="quick" className="mb-3 text-lg font-bold text-ink-900">
            Mau cari apa hari ini?
          </h2>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-4">
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className="flex flex-col items-center gap-2 rounded-2xl p-2 transition-all active:scale-95"
              >
                <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${link.tint} md:h-16 md:w-16`}>
                  <link.icon size={24} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="text-center text-xs font-semibold text-ink-700 md:text-sm">
                  {link.label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Kategori */}
        <section aria-labelledby="kategori" className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="kategori" className="text-lg font-bold text-ink-900">Kategori</h2>
            <Link
              to="/katalog"
              className="flex items-center gap-1 text-sm font-semibold text-link hover:underline"
            >
              Lihat semua <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(loading ? [1, 2, 3] : home?.categories ?? []).map((category, index) => {
              if (loading) {
                return <div key={index} className="h-20 animate-pulse rounded-2xl bg-surface" />;
              }
              const Icon = CATEGORY_ICONS[category.icon] ?? Briefcase;
              return (
                <motion.div
                  key={category.slug}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04, duration: 0.2 }}
                >
                  <Link
                    to={`/katalog?category=${category.slug}`}
                    className="flex items-center gap-4 rounded-2xl bg-surface p-4 transition-all hover:bg-line active:scale-[0.98]"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-canvas">
                      <Icon size={24} strokeWidth={1.75} className="text-link" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-base font-bold text-ink-900">
                        {category.name}
                      </span>
                      <span className="block truncate text-sm text-ink-500">
                        {category.types?.length ?? 0} jenis layanan
                      </span>
                    </span>
                    <ChevronRight size={18} strokeWidth={2} className="ml-auto shrink-0 text-ink-300" aria-hidden="true" />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Aktifkan lokasi bila ditolak / gagal */}
        {status === 'denied' || status === 'unavailable' ? (
          <section className="mb-8 rounded-2xl bg-link-light p-4">
            <p className="text-sm font-semibold text-ink-900">
              Lokasi belum aktif
            </p>
            <p className="mt-0.5 text-sm text-ink-500">
              Aktifkan untuk melihat mitra terdekat dari posisimu.
            </p>
            <button
              type="button"
              onClick={() => request()}
              className="mt-3 h-10 rounded-btn bg-link px-4 text-sm font-semibold text-white transition-all hover:bg-link-hover active:scale-95"
            >
              Aktifkan lokasi
            </button>
          </section>
        ) : null}

        {/* Layanan terdekat (hanya bila lokasi aktif) */}
        {coords && (
          <section aria-labelledby="terdekat" className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="terdekat" className="text-lg font-bold text-ink-900">
                Terdekat dari kamu
              </h2>
              <Link to="/katalog?sort=nearest" className="text-sm font-semibold text-link hover:underline">
                Lihat semua
              </Link>
            </div>
            {loading ? (
              <CarouselSkeleton />
            ) : home?.nearest?.length ? (
              <HorizontalList services={home.nearest} />
            ) : (
              <EmptyState title="Belum ada mitra terdekat" />
            )}
          </section>
        )}

        {/* Rekomendasi / unggulan */}
        <section aria-labelledby="rekomendasi" className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="rekomendasi" className="text-lg font-bold text-ink-900">
              Rekomendasi untukmu
            </h2>
            <Link to="/katalog?sort=rating" className="text-sm font-semibold text-link hover:underline">
              Lihat semua
            </Link>
          </div>
          {loading ? (
            <CarouselSkeleton />
          ) : error ? (
            <EmptyState
              title="Gagal memuat data"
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
          ) : home?.featured?.length ? (
            <HorizontalList services={home.featured} />
          ) : null}
        </section>

        {/* Populer */}
        <section aria-labelledby="populer">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="populer" className="text-lg font-bold text-ink-900">
              Sedang ramai dicari
            </h2>
            <Link to="/katalog?sort=popular" className="text-sm font-semibold text-link hover:underline">
              Lihat semua
            </Link>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-64 animate-pulse rounded-2xl bg-surface" />
              ))}
            </div>
          ) : home?.popular?.length ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {home.popular.map((service) => (
                <ServiceCard key={service.slug} service={service} unit="hour" />
              ))}
            </div>
          ) : null}
        </section>

        {/* CTA jenis layanan */}
        <section aria-labelledby="jenis" className="mt-8 rounded-2xl bg-surface p-5">
          <h2 id="jenis" className="text-base font-bold text-ink-900">
            Jelajahi jenis layanan
          </h2>
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
            {(home?.categories ?? []).flatMap((c) => c.types).map((type) => (
              <Link
                key={type.slug}
                to={`/katalog?type=${type.slug}`}
                className="flex h-9 shrink-0 items-center rounded-full bg-canvas px-4 text-sm font-semibold text-ink-700 transition-colors hover:bg-link-light hover:text-link-dark active:scale-95"
              >
                {type.name}
              </Link>
            ))}
          </div>
          <Link
            to="/katalog"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-link hover:underline"
          >
            Buka katalog lengkap <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </section>
      </div>

      {/* Popup izin lokasi — sekali per perangkat */}
      <LocationPermissionSheet
        open={shouldShowPrompt}
        onAllow={() => request()}
        onDecline={decline}
        isRequesting={status === 'requesting'}
      />
    </div>
  );
}

/** Carousel horizontal dengan snap; item berikutnya terlihat sebagian. */
function HorizontalList({ services }) {
  return (
    <div className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1">
      {services.map((service) => (
        <div key={service.slug} className="snap-start">
          <ServiceCard service={service} unit="hour" variant="row" />
        </div>
      ))}
    </div>
  );
}
