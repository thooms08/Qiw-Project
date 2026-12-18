import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowDownToLine,
  ClipboardList,
  FileCheck2,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  RefreshCcw,
  Settings2,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import ConfirmActionDialog from "./components/ConfirmActionDialog";
import { getAdminDashboardRequest } from "./api";
import { getEcho } from "../../lib/echo";

export const ADMIN_NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/verifikasi-mitra", label: "Verifikasi Mitra", icon: UserCheck },
  { to: "/admin/bukti-tambahan", label: "Bukti Tambahan", icon: FileCheck2 },
  { to: "/admin/ubah-alamat", label: "Ubah Alamat Mitra", icon: MapPin },
  { to: "/admin/pengguna", label: "Kelola Pengguna", icon: Users },
  { to: "/admin/order", label: "Pemantauan Order", icon: ClipboardList },
  { to: "/admin/komisi", label: "Komisi Platform", icon: Wallet },
  {
    to: "/admin/refund",
    label: "Refund Manual",
    icon: RefreshCcw,
    countKey: "refunds",
  },
  {
    to: "/admin/penarikan",
    label: "Persetujuan Penarikan",
    icon: ArrowDownToLine,
    countKey: "withdrawals",
  },
  { to: "/admin/pengaturan", label: "Pengaturan Sistem", icon: Settings2 },
  { to: "/admin/audit", label: "Jejak Audit", icon: History },
];

function AdminNavItemContent({ item, pendingCounts }) {
  const Icon = item.icon;
  const count = item.countKey ? (pendingCounts?.[item.countKey] ?? 0) : 0;

  return (
    <>
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {count > 0 && (
        <span
          aria-label={`${count} pengajuan menunggu`}
          className="inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingCounts, setPendingCounts] = useState(null);
  const [pendingCountsError, setPendingCountsError] = useState("");

  const refreshPendingCounts = useCallback(
    () =>
      getAdminDashboardRequest()
        .then((summary) => {
          setPendingCounts({
            refunds: Number(summary.pending_manual_refunds_count ?? 0),
            withdrawals: Number(summary.pending_withdrawals_count ?? 0),
          });
          setPendingCountsError("");
        })
        .catch((error) => {
          console.error("Gagal memuat indikator antrean Admin.", error);
          setPendingCountsError("Angka antrean belum dapat dimuat.");
        }),
    [],
  );

  useEffect(() => {
    refreshPendingCounts();
    const timer = window.setInterval(refreshPendingCounts, 30_000);
    if (!user?.id) {
      return () => window.clearInterval(timer);
    }

    const echo = getEcho();
    const channel = echo.private(`user.${user.id}`);
    const onPendingRequest = (notification) => {
      if (
        ["refund_manual_pending", "withdrawal_submitted"].includes(
          notification.type,
        )
      ) {
        refreshPendingCounts();
      }
    };
    channel.listen(".UserNotificationCreated", onPendingRequest);

    const connection = echo.connector?.pusher?.connection;
    const onConnected = () => refreshPendingCounts();
    connection?.bind("connected", onConnected);

    return () => {
      window.clearInterval(timer);
      channel.stopListening(".UserNotificationCreated", onPendingRequest);
      connection?.unbind("connected", onConnected);
    };
  }, [refreshPendingCounts, user?.id]);

  const currentNav = ADMIN_NAV_ITEMS.find((item) =>
    item.end
      ? location.pathname === item.to
      : location.pathname.startsWith(item.to),
  );

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutOpen(false);
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-dvh bg-surface lg:h-dvh lg:overflow-hidden">
      {/* Sidebar desktop: tetap diam di tempat (height penuh + scroll sendiri di nav) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-canvas lg:flex lg:h-dvh">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-btn bg-brand text-sm font-extrabold text-white">
            Q
          </span>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-ink-900">
              QIW Admin
            </p>
            <p className="text-xs font-medium text-ink-500">Panel Internal</p>
          </div>
        </div>

        <nav
          aria-label="Navigasi panel admin"
          className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2.5"
        >
          {pendingCountsError && (
            <p
              role="status"
              className="px-3 py-2 text-[10px] font-medium text-danger"
            >
              {pendingCountsError}
            </p>
          )}
          {ADMIN_NAV_ITEMS.map((item) => {
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    "flex items-center gap-2.5 rounded-btn px-3 py-2.5 text-xs font-semibold transition-colors",
                    isActive
                      ? "bg-link-light text-link-dark"
                      : "text-ink-700 hover:bg-surface hover:text-ink-900",
                  ].join(" ")
                }
              >
                <AdminNavItemContent
                  item={item}
                  pendingCounts={pendingCounts}
                />
              </NavLink>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-line p-3">
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-surface px-3 py-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-light text-danger">
              <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-ink-900">
                {user?.name ?? "Admin"}
              </p>
              <p className="text-[10px] text-ink-500">Administrator</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-btn border border-line bg-canvas text-xs font-semibold text-ink-700 transition-colors hover:bg-brand-light hover:text-danger active:scale-95"
          >
            <LogOut size={14} strokeWidth={1.75} aria-hidden="true" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main content area - hanya area ini yang bergulir di desktop */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-dvh lg:overflow-y-auto">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="flex h-10 w-10 items-center justify-center rounded-btn bg-surface text-ink-700 hover:bg-line active:scale-95 lg:hidden"
            >
              <Menu size={18} strokeWidth={2} aria-hidden="true" />
            </button>
            <span className="flex h-8 w-8 items-center justify-center rounded-btn bg-brand text-sm font-extrabold text-white lg:hidden">
              Q
            </span>
            <span className="text-sm font-extrabold tracking-tight text-ink-900">
              {currentNav?.label ?? "QIW Admin"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink-700 sm:inline-flex">
              {user?.name ?? "Admin"}
            </span>
            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-btn px-3 text-xs font-semibold text-ink-700 transition-colors hover:bg-brand-light hover:text-danger active:scale-95 lg:hidden"
            >
              <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 pb-24 pt-5 md:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          <div className="mx-auto max-w-6xl">
            <Outlet context={{ refreshPendingCounts }} />
          </div>
        </main>

        {/* Bottom nav mobile & tablet — 5 item utama */}
        <nav
          aria-label="Navigasi bawah admin"
          className="fixed inset-x-0 bottom-0 z-20 flex h-16 items-center justify-around border-t border-line bg-canvas/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        >
          {ADMIN_NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-btn py-1 text-[10px] font-semibold transition-colors",
                    isActive ? "text-link" : "text-ink-500 hover:text-ink-900",
                  ].join(" ")
                }
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Drawer menu lengkap untuk layar kecil (< lg) agar semua halaman termasuk Pengaturan Sistem nyaman diakses */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu panel admin"
          className="fixed inset-0 z-40 flex bg-ink-900/45 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-72 max-w-[85vw] flex-col bg-canvas shadow-float"
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-btn bg-brand text-sm font-extrabold text-white">
                  Q
                </span>
                <span className="text-sm font-extrabold text-ink-900">
                  QIW Admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-700"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
              {pendingCountsError && (
                <p
                  role="status"
                  className="px-3 py-2 text-xs font-medium text-danger"
                >
                  {pendingCountsError}
                </p>
              )}
              {ADMIN_NAV_ITEMS.map((item) => {
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      [
                        "flex items-center gap-2.5 rounded-btn px-3 py-2.5 text-sm font-semibold transition-colors",
                        isActive
                          ? "bg-link-light text-link-dark"
                          : "text-ink-700 hover:bg-surface hover:text-ink-900",
                      ].join(" ")
                    }
                  >
                    <AdminNavItemContent
                      item={item}
                      pendingCounts={pendingCounts}
                    />
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-line p-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLogoutOpen(true);
                }}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-btn bg-brand-light text-sm font-semibold text-danger"
              >
                <LogOut size={15} strokeWidth={2} aria-hidden="true" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog konfirmasi logout Admin */}
      <ConfirmActionDialog
        open={logoutOpen}
        onClose={() => !loggingOut && setLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Yakin ingin keluar?"
        description="Sesi Admin akan diakhiri. Kamu perlu masuk kembali untuk mengakses panel internal QIW."
        confirmLabel="Keluar"
        confirmVariant="danger"
        loading={loggingOut}
      />
    </div>
  );
}
