import { NavLink, Outlet } from 'react-router-dom';
import { Home, MessageCircle, Package, Star, User, Wallet } from 'lucide-react';
import BottomNav from '../components/layout/BottomNav';
import NotificationBell from '../components/ui/NotificationBell';
import { useChatUnread } from '../hooks/useChatUnread';
import { useOrderUnread } from '../hooks/useOrderUnread';

/**
 * Kerangka area mitra: bottom nav (mobile) + top nav (desktop).
 * Chat Mitra memakai komponen global yang sama dengan Customer.
 */
export default function PartnerLayout() {
  const { unread } = useChatUnread();
  const { unread: orderUnread } = useOrderUnread();

  const navItems = [
    { to: '/partner', label: 'Beranda', icon: <Home size={22} strokeWidth={1.75} />, end: true },
    { to: '/partner/chat', label: 'Chat', icon: <MessageCircle size={22} strokeWidth={1.75} />, badge: unread },
    { to: '/partner/pesanan', label: 'Pesanan', icon: <Package size={22} strokeWidth={1.75} />, badge: orderUnread },
    { to: '/partner/saldo', label: 'Saldo', icon: <Wallet size={22} strokeWidth={1.75} /> },
    { to: '/partner/ulasan', label: 'Ulasan', icon: <Star size={22} strokeWidth={1.75} /> },
    { to: '/partner/profil', label: 'Profil', icon: <User size={22} strokeWidth={1.75} /> },
  ];

  const desktopItems = [
    { to: '/partner', label: 'Beranda', end: true },
    { to: '/partner/chat', label: 'Chat', badge: unread },
    { to: '/partner/pesanan', label: 'Pesanan', badge: orderUnread },
    { to: '/partner/saldo', label: 'Saldo' },
    { to: '/partner/ulasan', label: 'Ulasan' },
    { to: '/partner/profil', label: 'Profil' },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="sticky top-0 z-10 hidden border-b border-line bg-canvas/80 backdrop-blur-md lg:block">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-8">
          <NavLink to="/partner" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-btn bg-brand text-lg font-extrabold text-white">
              Q
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink-900">QIW Mitra</span>
          </NavLink>
          <nav aria-label="Navigasi mitra" className="flex flex-1 items-center gap-1">
            {desktopItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'relative flex items-center gap-1.5 rounded-btn px-3.5 py-2 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-link-light text-link-dark'
                      : 'text-ink-500 hover:bg-surface hover:text-ink-700',
                  ].join(' ')
                }
              >
                {item.label}
                {item.badge > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs font-bold text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          <NotificationBell />
        </div>
      </header>

      {/* Mobile notification trigger */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-canvas/80 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <NavLink to="/partner" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-btn bg-brand text-sm font-extrabold text-white">
            Q
          </span>
          <span className="text-base font-extrabold tracking-tight text-ink-900">QIW Mitra</span>
        </NavLink>
        <NotificationBell />
      </div>

      <main className="flex-1">
        <Outlet />
      </main>

      <BottomNav items={navItems} />
    </div>
  );
}
