import { NavLink, Outlet } from 'react-router-dom';
import { BookOpen, Home, Package, Search, User } from 'lucide-react';
import BottomNav from '../components/layout/BottomNav';

const navItems = [
  { to: '/', label: 'Beranda', icon: <Home size={22} strokeWidth={1.75} />, end: true },
  { to: '/katalog', label: 'Katalog', icon: <BookOpen size={22} strokeWidth={1.75} /> },
  { to: '/cari', label: 'Cari', icon: <Search size={22} strokeWidth={1.75} /> },
  { to: '/pesanan', label: 'Pesanan', icon: <Package size={22} strokeWidth={1.75} /> },
  { to: '/profil', label: 'Profil', icon: <User size={22} strokeWidth={1.75} /> },
];

const desktopItems = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/katalog', label: 'Katalog' },
  { to: '/cari', label: 'Cari' },
  { to: '/pesanan', label: 'Pesanan' },
  { to: '/profil', label: 'Profil' },
];

/**
 * Kerangka area customer: bottom nav (mobile) + top nav (desktop).
 * Anak route dirender lewat Outlet.
 */
export default function CustomerLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      {/* Top bar desktop */}
      <header className="sticky top-0 z-10 hidden border-b border-line bg-canvas/80 backdrop-blur-md lg:block">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-8">
          <NavLink to="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-btn bg-brand text-lg font-extrabold text-white">
              Q
            </span>
            <span className="text-lg font-extrabold tracking-tight text-ink-900">QIW</span>
          </NavLink>
          <nav aria-label="Navigasi utama" className="flex items-center gap-1">
            {desktopItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'rounded-btn px-3.5 py-2 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-link-light text-link-dark'
                      : 'text-ink-500 hover:bg-surface hover:text-ink-700',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 pb-24 lg:pb-8">
        <Outlet />
      </main>

      <BottomNav items={navItems} />
    </div>
  );
}
