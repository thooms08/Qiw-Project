import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Bell,
  Briefcase,
  Car,
  ChevronDown,
  ChevronRight,
  HardHat,
  HeartPulse,
  Laptop,
  MapPin,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { PRESET_AREAS, useGeolocation } from "../../hooks/useGeolocation";
import { getCatalogRequest, getHomeRequest } from "../../features/catalog/api";
import ServiceCard from "../../features/catalog/components/ServiceCard";
import { CarouselSkeleton } from "../../features/catalog/components/Skeletons";
import LocationPermissionSheet from "../../features/catalog/components/LocationPermissionSheet";
import LocationSelectorSheet from "../../features/catalog/components/LocationSelectorSheet";
import EmptyState from "../../features/catalog/components/EmptyState";
import SegmentedControl from "../../components/ui/SegmentedControl";
import QiwLogo from "../../components/ui/QiwLogo";
import NotificationBell from "../../components/ui/NotificationBell";
import TypewriterText from "../../components/ui/TypewriterText";
import {
  PopulerIcon,
  RatingIcon,
  TerdekatIcon,
  TermurahIcon,
} from "../../features/catalog/components/QuickActionIcons";
import { UNIT_LABELS } from "../../lib/format";

const CATEGORY_ICONS = {
  "hard-hat": HardHat,
  shovel: HardHat,
  package: Briefcase,
  sparkles: Sparkles,
  car: Car,
  wrench: Wrench,
  "heart-pulse": HeartPulse,
  laptop: Laptop,
  briefcase: Briefcase,
};

const TYPE_TINTS = [
  "bg-link-light text-link",
  "bg-brand-light text-brand",
  "bg-accent-light text-accent-dark",
];

const QUICK_LINKS = [
  {
    to: "/katalog?sort=nearest",
    label: "Terdekat",
    sublabel: "Sekitar lokasi",
    icon: TerdekatIcon,
    tint: "bg-link-light",
  },
  {
    to: "/katalog?sort=popular",
    label: "Populer",
    sublabel: "Sering dipesan",
    icon: PopulerIcon,
    tint: "bg-brand-light",
  },
  {
    to: "/katalog?sort=rating",
    label: "Rating terbaik",
    sublabel: "Ulasan tinggi",
    icon: RatingIcon,
    tint: "bg-accent-light",
  },
  {
    to: "/katalog?sort=cheapest",
    label: "Termurah",
    sublabel: "Tarif hemat",
    icon: TermurahIcon,
    tint: "bg-link-light",
  },
];

const TYPING_WORDS = [
  "Tukang Bangunan",
  "Servis AC & Elektronik",
  "Tukang Urut & Pijat",
  "Bersih Rumah",
  "Supir Harian",
];

const NEED_FILTERS = [
  { slug: "all", label: "Semua" },
  { slug: "kuli-bangunan", label: "Tukang Bangunan" },
  { slug: "servis-elektronik-mesin", label: "Servis AC & Elektronik" },
  { slug: "kesehatan-pelayanan", label: "Tukang Urut & Pijat" },
  { slug: "kuli-serabutan", label: "Bersih Rumah & Kebun" },
  { slug: "kuli-angkut", label: "Angkut & Pindahan" },
  { slug: "supir-kendaraan", label: "Supir Harian" },
  { slug: "perawatan-pelayanan", label: "Rias & Acara" },
  { slug: "teknologi-manufaktur", label: "Teknologi & Manufaktur" },
];

const UNIT_OPTIONS = [
  { value: "hour", label: "Per jam" },
  { value: "day", label: "Per hari" },
];

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const {
    status,
    coords,
    areaLabel,
    shouldShowPrompt,
    request,
    selectArea,
    decline,
  } = useGeolocation();

  const [home, setHome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);
  const [selectedNeed, setSelectedNeed] = useState("all");
  const [needServices, setNeedServices] = useState([]);
  const [needLoading, setNeedLoading] = useState(false);
  const needAbortRef = useRef(null);
  const [popularUnit, setPopularUnit] = useState("hour");

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setError(false);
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
    });
    return () => {
      active = false;
    };
  }, [coords]);

  useEffect(() => {
    needAbortRef.current?.abort();
    if (selectedNeed === "all") {
      Promise.resolve().then(() => {
        setNeedLoading(false);
        setNeedServices([]);
      });
      return;
    }

    const controller = new AbortController();
    needAbortRef.current = controller;

    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setNeedLoading(true);
      getCatalogRequest(
        {
          type: selectedNeed,
          per_page: 6,
          sort: coords ? "nearest" : "popular",
          ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        },
        controller.signal,
      )
        .then((data) => {
          if (!controller.signal.aborted) setNeedServices(data.data ?? []);
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setNeedLoading(false);
        });
    });

    return () => controller.abort();
  }, [selectedNeed, coords]);

  const firstName = user?.name?.split(" ")[0] ?? "Kamu";
  const displayedNeedList =
    selectedNeed === "all" ? (home?.featured ?? []) : needServices;
  const isNeedBusy = selectedNeed === "all" ? loading : needLoading;
  const activeNeedLabel =
    NEED_FILTERS.find((n) => n.slug === selectedNeed)?.label ?? "Rekomendasi";

  return (
    <div className="min-h-full bg-canvas md:bg-surface md:pb-12">
      {/* Header brand ringkas: lokasi, sapaan, notifikasi, dan search bar */}
      <header className="relative overflow-hidden bg-brand px-4 pb-14 pt-4 text-white md:px-6 lg:px-8 lg:pb-16 lg:pt-6">
        <svg
          className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 select-none text-white opacity-[0.07] lg:right-8 lg:h-80 lg:w-80"
          viewBox="0 0 320 320"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="160"
            cy="160"
            r="148"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="160"
            cy="160"
            r="108"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="160"
            cy="160"
            r="68"
            stroke="currentColor"
            strokeWidth="24"
          />
        </svg>

        <div className="relative mx-auto max-w-6xl">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <QiwLogo
                className="h-9 w-9 shadow-sm lg:hidden"
                showBorder={false}
              />
              <button
                type="button"
                onClick={() => setLocationSheetOpen(true)}
                className="inline-flex h-10 max-w-full items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white transition-all hover:bg-white/25 active:scale-95 sm:h-9 sm:text-sm"
              >
                <MapPin
                  size={14}
                  strokeWidth={2.25}
                  className="shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {areaLabel ?? "Pilih lokasi kamu"}
                </span>
                <ChevronDown
                  size={14}
                  strokeWidth={2}
                  className="shrink-0 text-white/80"
                  aria-hidden="true"
                />
              </button>
            </div>

            <NotificationBell variant="hero" />
          </div>

          <p className="mt-4 text-sm font-semibold text-white/90 sm:text-base">
            Halo, {firstName}
          </p>
          <h1
            className="mt-1 font-extrabold tracking-tight"
            style={{
              fontSize: "clamp(1.55rem, 3.8vw, 2.35rem)",
              lineHeight: 1.15,
            }}
          >
            Butuh bantuan{" "}
            <span className="block text-accent sm:inline">
              <TypewriterText words={TYPING_WORDS} />
            </span>
          </h1>

          <Link
            to="/beranda/cari"
            className="group mt-4 flex h-12 items-center gap-3 rounded-full bg-canvas px-4 text-ink-500 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float active:scale-[0.99]"
          >
            <Search
              size={20}
              strokeWidth={1.75}
              className="shrink-0 text-ink-500 transition-colors group-hover:text-link"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate text-sm sm:text-base">
              Cari tukang bangunan, servis AC, tukang urut...
            </span>
            <span className="hidden rounded-full bg-brand-light px-3.5 py-1 text-xs font-bold text-danger transition-colors group-hover:bg-brand group-hover:text-white sm:inline-flex">
              Cari
            </span>
          </Link>
        </div>
      </header>

      {/* Konten utama naik menimpa header */}
      <div className="relative mx-auto -mt-8 max-w-6xl rounded-t-3xl bg-canvas px-4 pb-24 pt-6 md:mx-4 md:rounded-3xl md:px-6 md:pb-8 md:shadow-sm lg:mx-auto lg:-mt-9 lg:px-8">
        {/* Aksi cepat: grid 4 kolom (mobile) -> kartu horizontal rapi (sm+) */}
        <section aria-labelledby="quick" className="mb-7">
          <h2
            id="quick"
            className="mb-3 text-lg font-bold tracking-tight text-ink-900"
          >
            Mau cari apa hari ini?
          </h2>
          <div className="grid grid-cols-4 items-start gap-1.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-1 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 sm:flex-row sm:items-center sm:gap-3.5 sm:bg-surface sm:p-3 sm:hover:bg-canvas sm:hover:shadow-float sm:hover:ring-1 sm:hover:ring-link-soft"
              >
                <span
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 sm:h-12 sm:w-12 sm:rounded-xl ${link.tint}`}
                >
                  <link.icon />
                </span>
                <span className="min-w-0 text-center sm:text-left">
                  <span className="block text-[11px] font-bold leading-tight text-ink-900 sm:truncate sm:text-sm">
                    {link.label}
                  </span>
                  <span className="hidden truncate text-xs text-ink-500 sm:block">
                    {link.sublabel}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Rekomendasi + Filter Cepat Langsung */}
        <section aria-labelledby="jelajah-cepat" className="mb-8">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2
              id="jelajah-cepat"
              className="text-lg font-bold tracking-tight text-ink-900"
            >
              {selectedNeed === "all" ? "Rekomendasi untukmu" : activeNeedLabel}
            </h2>
            <Link
              to={
                selectedNeed === "all"
                  ? "/beranda/katalog?sort=rating"
                  : `/beranda/katalog?type=${selectedNeed}`
              }
              className="group flex shrink-0 items-center gap-1 text-sm font-semibold text-link hover:underline"
            >
              Lihat semua
              <ChevronRight
                size={16}
                strokeWidth={2}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 py-1">
            {NEED_FILTERS.map((item) => {
              const active = selectedNeed === item.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => setSelectedNeed(item.slug)}
                  className={[
                    "relative h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors active:scale-95",
                    active
                      ? "text-white"
                      : "bg-surface text-ink-700 hover:bg-line",
                  ].join(" ")}
                >
                  {active && (
                    <motion.span
                      layoutId="home-need-pill"
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 34 }
                      }
                      className="absolute inset-0 rounded-full bg-ink-900"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {isNeedBusy ? (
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
          ) : displayedNeedList.length > 0 ? (
            <HorizontalList services={displayedNeedList} />
          ) : (
            <EmptyState
              title="Belum ada layanan untuk pilihan ini"
              description="Coba pilih kebutuhan lain atau buka katalog lengkap."
            />
          )}
        </section>

        {/* Terdekat dari kamu */}
        {coords ? (
          <section aria-labelledby="terdekat" className="mb-8">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <h2
                  id="terdekat"
                  className="truncate text-lg font-bold tracking-tight text-ink-900"
                >
                  Terdekat dari kamu
                </h2>
                <button
                  type="button"
                  onClick={() => setLocationSheetOpen(true)}
                  className="shrink-0 rounded-full bg-link-light px-2.5 py-0.5 text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft"
                >
                  {areaLabel ?? "Ubah"}
                </button>
              </div>
              <Link
                to="/beranda/katalog?sort=nearest"
                className="shrink-0 text-sm font-semibold text-link hover:underline"
              >
                Lihat semua
              </Link>
            </div>
            {loading ? (
              <CarouselSkeleton />
            ) : home?.nearest?.length ? (
              <HorizontalList services={home.nearest} />
            ) : (
              <EmptyState title="Belum ada mitra terdekat di radius ini" />
            )}
          </section>
        ) : (
          <section className="mb-8 rounded-2xl bg-link-light p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-link text-white">
                  <MapPin size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink-900 sm:text-base">
                    Aktifkan lokasi untuk lihat jarak mitra
                  </p>
                  <p className="text-xs text-ink-700 sm:text-sm">
                    Atau pilih area di bawah ini:
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => request()}
                className="h-10 shrink-0 rounded-btn bg-link px-4 text-sm font-semibold text-white transition-all hover:bg-link-hover active:scale-95"
              >
                Aktifkan GPS
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {PRESET_AREAS.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => selectArea(area)}
                  className="h-8 rounded-full bg-canvas px-3.5 text-xs font-semibold text-link-dark shadow-sm transition-all hover:-translate-y-0.5 hover:bg-link-soft active:scale-95"
                >
                  {area.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Bidang layanan (jenis pekerjaan langsung, tanpa label kategori internal) */}
        <section aria-labelledby="bidang" className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="bidang"
              className="text-lg font-bold tracking-tight text-ink-900"
            >
              Bidang layanan
            </h2>
            <Link
              to="/beranda/katalog"
              className="group flex shrink-0 items-center gap-1 text-sm font-semibold text-link hover:underline"
            >
              Lihat semua
              <ChevronRight
                size={16}
                strokeWidth={2}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
            {(loading
              ? [1, 2, 3, 4, 5, 6]
              : (home?.categories ?? []).flatMap((c) => c.types)
            ).map((type, index) => {
              if (loading) {
                return (
                  <div
                    key={index}
                    className="h-16 animate-pulse rounded-2xl bg-surface"
                  />
                );
              }
              const Icon = CATEGORY_ICONS[type.icon] ?? Briefcase;
              const tint = TYPE_TINTS[index % TYPE_TINTS.length];
              return (
                <Link
                  key={type.slug}
                  to={`/beranda/katalog?type=${type.slug}`}
                  className="group flex min-h-[64px] items-center gap-2.5 rounded-2xl bg-surface p-3 ring-1 ring-transparent transition-all duration-200 hover:-translate-y-0.5 hover:bg-canvas hover:shadow-float hover:ring-link-soft active:scale-[0.98] sm:gap-3.5 sm:p-3.5"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 sm:h-11 sm:w-11 ${tint}`}
                  >
                    <Icon size={19} strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 text-xs font-bold leading-snug text-ink-900 transition-colors group-hover:text-link sm:text-sm lg:text-base">
                    {type.name}
                  </span>
                  <ChevronRight
                    size={16}
                    strokeWidth={2}
                    className="hidden shrink-0 text-ink-300 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-link sm:block"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </section>

        {/* Sedang ramai dicari + pengalih satuan tarif */}
        <section aria-labelledby="populer" className="mb-8">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2
              id="populer"
              className="text-lg font-bold tracking-tight text-ink-900"
            >
              Sedang ramai dicari
            </h2>
            <div className="flex items-center gap-3">
              <div className="hidden sm:block">
                <SegmentedControl
                  options={UNIT_OPTIONS}
                  value={popularUnit}
                  onChange={setPopularUnit}
                  size="sm"
                  layoutId="home-popular-unit-desktop"
                />
              </div>
              <Link
                to="/beranda/katalog?sort=popular"
                className="shrink-0 text-sm font-semibold text-link hover:underline"
              >
                Lihat semua
              </Link>
            </div>
          </div>

          {/* Kontrol tarif rapi di mobile */}
          <div className="mb-4 flex items-center justify-between gap-2 sm:hidden">
            <span className="text-xs font-medium text-ink-500">
              Tarif per {UNIT_LABELS[popularUnit]}
            </span>
            <SegmentedControl
              options={UNIT_OPTIONS}
              value={popularUnit}
              onChange={setPopularUnit}
              size="sm"
              layoutId="home-popular-unit-mobile"
            />
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl bg-surface"
                />
              ))}
            </div>
          ) : home?.popular?.length ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {home.popular.map((service) => (
                <ServiceCard
                  key={service.slug}
                  service={service}
                  unit={popularUnit}
                />
              ))}
            </div>
          ) : null}
        </section>

        {/* CTA katalog ringkas */}
        <section className="flex flex-col items-start justify-between gap-3 rounded-2xl bg-surface p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-ink-900">
              Butuh pilihan mitra lebih banyak?
            </h2>
            <p className="mt-0.5 text-sm text-ink-500">
              Saring berdasarkan jarak terdekat, tarif, dan ulasan di katalog.
            </p>
          </div>
          <Link
            to="/katalog"
            className="group inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-btn bg-brand px-5 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95 sm:w-auto"
          >
            Buka katalog
            <ArrowRight
              size={16}
              strokeWidth={2}
              className="transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </section>
      </div>

      <LocationPermissionSheet
        open={shouldShowPrompt}
        onAllow={() => request()}
        onDecline={decline}
        isRequesting={status === "requesting"}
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

function HorizontalList({ services }) {
  return (
    <div className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-1 pb-2">
      {services.map((service) => (
        <div key={service.slug} className="snap-start">
          <ServiceCard service={service} unit="hour" variant="row" />
        </div>
      ))}
    </div>
  );
}
