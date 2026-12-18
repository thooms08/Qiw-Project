import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  Briefcase,
  ChevronRight,
  Eye,
  EyeOff,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  UserCog,
} from "lucide-react";
import NotificationBell from "../../components/ui/NotificationBell";
import { useAuth } from "../../features/auth/AuthContext";
import {
  getPartnerDashboardRequest,
  togglePartnerServiceRequest,
} from "../../features/partner/api";
import {
  LayananTayangIcon,
  PekerjaanSelesaiIcon,
  PesanMasukIcon,
  RatingMitraIcon,
} from "../../features/partner/components/PartnerHomeIcons";

const UNIT_LABEL = {
  minute: "menit",
  hour: "jam",
  day: "hari",
};

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

function formatTimeAgo(isoString) {
  if (!isoString) return "";
  const diffMin = Math.floor(
    (Date.now() - new Date(isoString).getTime()) / 60000,
  );
  if (diffMin < 1) return "Baru";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}j`;
  return new Date(isoString).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

export default function HomePage() {
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      try {
        const data = await getPartnerDashboardRequest();
        if (active) setDashboard(data);
      } catch {
        if (active)
          setError("Gagal memuat data beranda. Coba muat ulang halaman.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleService = async (service) => {
    if (togglingId === service.id) return;
    setTogglingId(service.id);
    const nextPublished = !service.is_published;

    setDashboard((prev) => {
      if (!prev) return prev;
      const updated = prev.services.map((s) =>
        s.id === service.id ? { ...s, is_published: nextPublished } : s,
      );
      return {
        ...prev,
        services: updated,
        stats: {
          ...prev.stats,
          published_services: updated.filter((s) => s.is_published).length,
        },
      };
    });

    try {
      await togglePartnerServiceRequest(service.id);
    } catch {
      setDashboard((prev) => {
        if (!prev) return prev;
        const reverted = prev.services.map((s) =>
          s.id === service.id
            ? { ...s, is_published: service.is_published }
            : s,
        );
        return {
          ...prev,
          services: reverted,
          stats: {
            ...prev.stats,
            published_services: reverted.filter((s) => s.is_published).length,
          },
        };
      });
    } finally {
      setTogglingId(null);
    }
  };

  const firstName = (
    dashboard?.profile?.display_name ||
    user?.name ||
    "Mitra"
  ).split(" ")[0];
  const profile = dashboard?.profile;
  const stats = dashboard?.stats;
  const services = dashboard?.services ?? [];
  const conversations = dashboard?.recent_conversations ?? [];

  const filteredServices = services.filter((s) => {
    if (filterTab === "active") return s.is_published;
    if (filterTab === "inactive") return !s.is_published;
    return true;
  });

  return (
    <div className="min-h-dvh bg-surface pb-24 lg:pb-12">
      {/* Hero Ringkas Mobile-First + Desktop Card */}
      <section className="mx-auto max-w-6xl sm:px-4 sm:pt-5 md:px-6 lg:px-8">
        <div className="relative overflow-hidden bg-brand px-4 pb-6 pt-5 text-white sm:rounded-3xl sm:px-7 sm:py-6">
          <svg
            className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 select-none text-white opacity-[0.07] lg:right-4 lg:h-72 lg:w-72"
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
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {profile?.is_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <ShieldCheck
                      size={13}
                      strokeWidth={2.2}
                      className="text-accent"
                      aria-hidden="true"
                    />
                    Terverifikasi
                  </span>
                )}
                {profile?.service_type && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-white/90">
                    <Briefcase size={12} strokeWidth={2} aria-hidden="true" />
                    {profile.service_type}
                  </span>
                )}
                {profile?.city && (
                  <span className="inline-flex items-center gap-1 text-xs text-white/80">
                    <MapPin size={12} strokeWidth={2} aria-hidden="true" />
                    {profile.city}
                  </span>
                )}
              </div>

              <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Hai, {firstName}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <NotificationBell variant="hero" />
              <Link
                to="/partner/chat"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-btn bg-canvas px-4 text-sm font-bold text-brand shadow-sm transition-transform hover:-translate-y-0.5 active:scale-95 sm:flex-none"
              >
                <MessageCircle size={17} strokeWidth={2.2} aria-hidden="true" />
                <span>Chat</span>
                {(stats?.unread_messages ?? 0) > 0 && (
                  <span className="rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-extrabold text-white">
                    {stats.unread_messages}
                  </span>
                )}
              </Link>
              <Link
                to="/partner/profil"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-btn bg-white/15 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/25 active:scale-95 sm:flex-none"
              >
                <UserCog size={17} strokeWidth={2} aria-hidden="true" />
                <span>Profil</span>
              </Link>
            </div>
          </div>

          {/* 4 Kartu Metrik dengan Ikon Duotone */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <MetricTile
              icon={<LayananTayangIcon />}
              label="Tayang"
              value={
                loading
                  ? "-"
                  : `${stats?.published_services ?? 0}/${stats?.total_services ?? 0}`
              }
              sub={
                loading
                  ? "..."
                  : `${stats?.total_views?.toLocaleString("id-ID") ?? 0} dilihat`
              }
            />
            <MetricTile
              icon={<PekerjaanSelesaiIcon />}
              label="Selesai"
              value={loading ? "-" : `${stats?.completed_jobs ?? 0}`}
              sub={
                loading ? "..." : `${profile?.experience_years ?? 0} thn kerja`
              }
            />
            <MetricTile
              icon={<RatingMitraIcon />}
              label="Rating"
              value={
                loading
                  ? "-"
                  : stats?.rating_avg
                    ? stats.rating_avg.toFixed(1)
                    : "Baru"
              }
              sub={loading ? "..." : `${stats?.reviews_count ?? 0} ulasan`}
            />
            <MetricTile
              icon={<PesanMasukIcon />}
              label="Pesan"
              value={loading ? "-" : `${stats?.unread_messages ?? 0} baru`}
              sub={
                loading ? "..." : `${stats?.conversations_count ?? 0} obrolan`
              }
              to="/partner/chat"
            />
          </div>
        </div>
      </section>

      {/* Konten utama */}
      <main className="mx-auto max-w-6xl px-4 pt-5 md:px-6 lg:px-8">
        {error && (
          <div className="mb-4 rounded-2xl border border-danger/20 bg-brand-light p-3.5 text-sm font-medium text-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Daftar Layanan Mitra */}
          <section className="lg:col-span-7">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-extrabold tracking-tight text-ink-900">
                Layanan
              </h2>

              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {[
                  { key: "all", label: `Semua (${services.length})` },
                  {
                    key: "active",
                    label: `Tayang (${stats?.published_services ?? 0})`,
                  },
                  {
                    key: "inactive",
                    label: `Nonaktif (${Math.max(0, services.length - (stats?.published_services ?? 0))})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterTab(tab.key)}
                    className={[
                      "min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold transition-colors",
                      filterTab === tab.key
                        ? "bg-ink-900 text-white"
                        : "bg-canvas text-ink-500 hover:text-ink-900",
                    ].join(" ")}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="mt-3 flex flex-col gap-2.5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-24 animate-pulse rounded-2xl bg-canvas"
                  />
                ))}
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-line bg-canvas p-6 text-center">
                <p className="text-sm font-bold text-ink-900">
                  Tidak ada layanan
                </p>
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-2.5">
                {filteredServices.map((svc, idx) => {
                  const unitLabel =
                    UNIT_LABEL[svc.price_unit] ?? svc.price_unit;
                  const isBusy = togglingId === svc.id;

                  return (
                    <motion.article
                      key={svc.id}
                      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(idx * 0.03, 0.15) }}
                      className="flex flex-col gap-2.5 rounded-2xl border border-line bg-canvas p-3 shadow-sm transition-shadow hover:shadow-float sm:flex-row sm:items-center sm:p-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {svc.thumbnail ? (
                          <img
                            src={svc.thumbnail}
                            alt={svc.title}
                            className="h-16 w-16 shrink-0 rounded-xl bg-surface object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface text-ink-500">
                            <Briefcase
                              size={22}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={[
                                "rounded-full px-2 py-0.5 text-[11px] font-bold",
                                svc.is_published
                                  ? "bg-success/10 text-success"
                                  : "bg-surface text-ink-500",
                              ].join(" ")}
                            >
                              {svc.is_published ? "Tayang" : "Nonaktif"}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-700">
                              <Star
                                size={12}
                                className="fill-accent text-accent"
                                aria-hidden="true"
                              />
                              {svc.rating_avg
                                ? svc.rating_avg.toFixed(1)
                                : "0.0"}
                            </span>
                            <span className="text-xs text-ink-500">
                              · {svc.views_count.toLocaleString("id-ID")}x
                            </span>
                          </div>

                          <h3 className="mt-1 truncate text-sm font-bold text-ink-900 sm:text-[15px]">
                            {svc.title}
                          </h3>

                          <p className="text-sm font-extrabold text-brand">
                            {formatRupiah(svc.price_amount)}
                            <span className="text-xs font-medium text-ink-500">
                              {" "}
                              / {unitLabel}
                            </span>
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleService(svc)}
                        className={[
                          "inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-btn border px-3.5 text-xs font-bold transition-all active:scale-95 disabled:opacity-50 sm:w-auto",
                          svc.is_published
                            ? "border-line bg-surface text-ink-700 hover:bg-line"
                            : "border-link/30 bg-link-light text-link-dark hover:bg-link-soft",
                        ].join(" ")}
                      >
                        {svc.is_published ? (
                          <>
                            <EyeOff
                              size={15}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>Nonaktifkan</span>
                          </>
                        ) : (
                          <>
                            <Eye size={15} strokeWidth={2} aria-hidden="true" />
                            <span>Tayangkan</span>
                          </>
                        )}
                      </button>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Chat Pelanggan Terbaru */}
          <aside className="lg:col-span-5">
            <div className="rounded-2xl border border-line bg-canvas p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-ink-900">
                  Chat pelanggan
                </h2>
                <Link
                  to="/partner/chat"
                  className="inline-flex min-h-[36px] items-center gap-0.5 text-xs font-bold text-link hover:underline"
                >
                  <span>Semua</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </Link>
              </div>

              {loading ? (
                <div className="mt-3 flex flex-col gap-2">
                  {[1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-14 animate-pulse rounded-xl bg-surface"
                    />
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <div className="mt-3 rounded-xl bg-surface p-4 text-center">
                  <p className="text-xs font-semibold text-ink-500">
                    Belum ada pesan masuk
                  </p>
                </div>
              ) : (
                <ul className="mt-2 divide-y divide-line">
                  {conversations.map((conv) => (
                    <li key={conv.uuid}>
                      <Link
                        to={`/partner/chat/${conv.uuid}`}
                        className="group flex min-h-[56px] items-center gap-3 rounded-xl px-1.5 py-2.5 transition-colors hover:bg-surface"
                      >
                        {conv.other?.photo ? (
                          <img
                            src={conv.other.photo}
                            alt={conv.other.name ?? "Pelanggan"}
                            className="h-10 w-10 shrink-0 rounded-full bg-surface object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-link-light text-xs font-extrabold text-link">
                            {(conv.other?.name ?? "P")
                              .slice(0, 2)
                              .toUpperCase()}
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-ink-900 group-hover:text-link">
                              {conv.other?.name ?? "Pelanggan"}
                            </p>
                            <span className="shrink-0 text-[11px] text-ink-500">
                              {formatTimeAgo(conv.last_message?.at)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-ink-500">
                            {conv.last_message?.preview ||
                              conv.service?.title ||
                              "Buka percakapan"}
                          </p>
                        </div>

                        {conv.unread_count > 0 && (
                          <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-extrabold text-white">
                            {conv.unread_count}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function MetricTile({ icon, label, value, sub, to }) {
  const card = (
    <div className="flex h-full items-center gap-3 rounded-2xl bg-canvas p-3 text-ink-900 shadow-sm transition-transform hover:-translate-y-0.5 sm:p-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold text-ink-500">
          {label}
        </p>
        <p className="truncate text-base font-extrabold leading-tight text-ink-900 sm:text-lg">
          {value}
        </p>
        <p className="truncate text-[11px] font-medium text-ink-500">{sub}</p>
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block focus:outline-none">
        {card}
      </Link>
    );
  }
  return card;
}
