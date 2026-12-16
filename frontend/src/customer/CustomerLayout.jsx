import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Home, LogOut, MessageCircle, Package, Star, User } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import BottomNav from '../components/layout/BottomNav';
import BottomSheet from '../components/ui/BottomSheet';
import NotificationBell from '../components/ui/NotificationBell';
import QiwLogo from '../components/ui/QiwLogo';
import { useChatUnread } from '../hooks/useChatUnread';
import { useOrderUnread } from '../hooks/useOrderUnread';
import { useAuth } from '../features/auth/AuthContext';

/**
 * Kerangka area customer: bottom nav (mobile) + top nav seimbang (desktop),
 * lengkap badge chat, pesanan, profil singkat, dan tombol keluar.
 */
export default function CustomerLayout() {
  const { unread } = useChatUnread();
  const { unread: orderUnread } = useOrderUnread();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const routeKey = location.pathname.split('/')[1] || 'home';
  const firstName = user?.name?.split(' ')[0] ?? 'Akun';
  const initials = (user?.name ?? 'Q')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutOpen(false);
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  // Tab "Cari" dihapus dari navigasi (Butir 10); pencarian tetap dapat diakses dari beranda.
  const navItems = [
    { to: '/beranda', label: 'Beranda', icon: <Home size={22} strokeWidth={1.75} />, end: true },
    { to: '/beranda/katalog', label: 'Katalog', icon: <BookOpen size={22} strokeWidth={1.75} /> },
    { to: '/beranda/chat', label: 'Chat', icon: <MessageCircle size={22} strokeWidth={1.75} />, badge: unread },
    { to: '/beranda/pesanan', label: 'Pesanan', icon: <Package size={22} strokeWidth={1.75} />, badge: orderUnread },
    { to: '/beranda/ulasan', label: 'Ulasan', icon: <Star size={22} strokeWidth={1.75} /> },
    { to: '/beranda/profil', label: 'Profil', icon: <User size={22} strokeWidth={1.75} /> },
  ];

  const desktopItems = [
    { to: '/beranda', label: 'Beranda', end: true },
    { to: '/beranda/katalog', label: 'Katalog' },
    { to: '/beranda/chat', label: 'Chat', badge: unread },
    { to: '/beranda/pesanan', label: 'Pesanan', badge: orderUnread },
    { to: '/beranda/ulasan', label: 'Ulasan' },
    { to: '/beranda/profil', label: 'Profil' },
  ];

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-surface">
      {/* Top bar desktop seimbang 3 kolom: logo kiri, menu pill tengah, akun kanan */}
      <header className="sticky top-0 z-20 hidden border-b border-line bg-canvas/90 backdrop-blur-md lg:block">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-6 px-6 lg:px-8">
          <NavLink
            to="/beranda"
            className="flex items-center gap-2.5 transition-transform active:scale-95"
          >
            <QiwLogo className="h-9 w-9 shadow-sm" />
            <span className="text-lg font-extrabold tracking-tight text-ink-900">QIW</span>
          </NavLink>

          <nav
            aria-label="Navigasi utama"
            className="flex items-center gap-1 justify-self-center rounded-2xl border border-line/70 bg-surface/80 p-1"
          >
            {desktopItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'relative flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-sm font-semibold transition-colors active:scale-95',
                    isActive
                      ? 'text-link-dark'
                      : 'text-ink-500 hover:text-ink-900',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="customer-desktop-nav-pill"
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 34 }
                        }
                        className="absolute inset-0 rounded-xl bg-canvas shadow-sm"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                    {item.badge > 0 && (
                      <span className="relative z-10 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Kanan: notifikasi + pill user + tombol keluar */}
          <div className="flex items-center gap-2">
            <NotificationBell />
            <NavLink
              to="/beranda/profil"
              className="flex items-center gap-2 rounded-full bg-surface py-1 pl-1.5 pr-3 text-sm font-semibold text-ink-700 transition-colors hover:bg-line active:scale-95"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-danger">
                {initials}
              </span>
              <span className="max-w-28 truncate">{firstName}</span>
            </NavLink>

            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-btn px-3 text-sm font-semibold text-ink-500 transition-colors hover:bg-brand-light hover:text-danger active:scale-95"
            >
              <LogOut size={16} strokeWidth={2} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <motion.div
          key={routeKey}
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.32, 0.72, 0, 1] }}
          className="min-h-full"
        >
          <Outlet />
        </motion.div>
      </main>

      <BottomNav items={navItems} />

      <BottomSheet
        open={logoutOpen}
        onClose={() => !loggingOut && setLogoutOpen(false)}
        title="Keluar dari QIW?"
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => setLogoutOpen(false)}
              className="h-12 flex-1 rounded-btn bg-surface px-4 text-sm font-semibold text-ink-700 transition-colors hover:bg-line active:scale-95"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="h-12 flex-1 rounded-btn bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:scale-95 disabled:opacity-50"
            >
              {loggingOut ? 'Keluar...' : 'Ya, keluar'}
            </button>
          </div>
        }
      >
        <p className="text-sm text-ink-700">
          Kamu harus masuk kembali dengan email dan password untuk mengakses akunmu.
        </p>
      </BottomSheet>
    </div>
  );
}
