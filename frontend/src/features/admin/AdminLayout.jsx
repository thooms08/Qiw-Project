import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/verifikasi-mitra', label: 'Verifikasi Mitra', icon: UserCheck },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-dvh bg-surface">
      {/* Sidebar desktop */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-canvas lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-line px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-btn bg-brand text-base font-extrabold text-white">
            Q
          </span>
          <div>
            <p className="text-base font-extrabold tracking-tight text-ink-900">QIW Admin</p>
            <p className="text-xs font-medium text-ink-500">Panel Internal</p>
          </div>
        </div>

        <nav aria-label="Navigasi panel admin" className="flex flex-1 flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-btn px-3.5 py-2.5 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-link-light text-link-dark'
                      : 'text-ink-700 hover:bg-surface hover:text-ink-900',
                  ].join(' ')
                }
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-line p-4">
          <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-surface px-3 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-light text-danger">
              <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink-900">{user?.name ?? 'Admin'}</p>
              <p className="text-xs text-ink-500">Administrator</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-btn border border-line bg-canvas text-sm font-semibold text-ink-700 transition-colors hover:bg-brand-light hover:text-danger active:scale-95"
          >
            <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar mobile & tablet */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-btn bg-brand text-sm font-extrabold text-white">
              Q
            </span>
            <span className="text-base font-extrabold tracking-tight text-ink-900">QIW Admin</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-btn px-3 text-xs font-semibold text-ink-700 hover:bg-brand-light hover:text-danger"
          >
            <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
            Keluar
          </button>
        </header>

        <main className="flex-1 px-4 pb-24 pt-5 md:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>

        {/* Bottom nav mobile & tablet */}
        <nav
          aria-label="Navigasi bawah admin"
          className="fixed inset-x-0 bottom-0 z-20 flex h-16 items-center justify-around border-t border-line bg-canvas/90 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-btn py-1.5 text-xs font-semibold transition-colors',
                    isActive ? 'text-link' : 'text-ink-500 hover:text-ink-900',
                  ].join(' ')
                }
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
