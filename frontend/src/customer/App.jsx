import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import AppBar from '../components/layout/AppBar';
import BottomNav from '../components/layout/BottomNav';
import PageContainer from '../components/layout/PageContainer';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import {
  ChevronRightIcon,
  HelpIcon,
  HistoryIcon,
  HomeIcon,
  StoreIcon,
  UserIcon,
} from '../components/ui/icons';
import { useAuth } from '../features/auth/AuthContext';

const navItems = [
  { to: '/', label: 'Beranda', icon: <HomeIcon size={22} /> },
  { to: '/riwayat', label: 'Riwayat', icon: <HistoryIcon size={22} /> },
  { to: '/bantuan', label: 'Bantuan', icon: <HelpIcon size={22} /> },
  { to: '/profil', label: 'Profil', icon: <UserIcon size={22} /> },
];

export default function CustomerApp() {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
  };

  return (
    <div className="flex flex-col min-h-dvh bg-canvas">
      <AppBar title={`Hai, ${user?.name?.split(' ')[0] ?? 'Kamu'}`} />

      <PageContainer>
        <section className="mb-8">
          <p className="text-sm text-ink-500">Ada yang bisa QIW bantu hari ini?</p>
        </section>

        {/* Aksi cepat */}
        <section aria-labelledby="quick-actions" className="mb-8">
          <h2 id="quick-actions" className="text-lg font-semibold text-ink-900 mb-2">
            Aksi cepat
          </h2>
          <ul className="border-t border-b border-line divide-y divide-line">
            <QuickAction
              to="/laundry"
              icon={<StoreIcon size={22} />}
              title="Cari laundry"
              desc="Temukan laundry terdekat dari lokasimu"
            />
            <QuickAction
              to="/riwayat"
              icon={<HistoryIcon size={22} />}
              title="Riwayat pesanan"
              desc="Lihat status pesanan yang sedang berjalan"
            />
          </ul>
        </section>

        {/* Pesanan aktif — empty state */}
        <section aria-labelledby="active-orders" className="mb-8">
          <h2 id="active-orders" className="text-lg font-semibold text-ink-900 mb-2">
            Pesanan aktif
          </h2>
          <div className="flex flex-col items-center gap-3 py-10">
            <svg width="80" height="80" viewBox="0 0 80 80" fill="none" aria-hidden="true">
              <rect x="16" y="28" width="48" height="36" rx="6" stroke="#BDBDBD" strokeWidth="2" />
              <path d="M26 28V22a10 10 0 0 1 20 0v6" stroke="#BDBDBD" strokeWidth="2" />
              <rect x="34" y="41" width="12" height="10" rx="3" fill="#FFC629" />
            </svg>
            <p className="text-sm text-ink-500">Belum ada pesanan berjalan.</p>
            <Button variant="secondary" onClick={() => window.location.assign('/laundry')}>
              Cari laundry
            </Button>
          </div>
        </section>

        {/* Akun */}
        <section aria-labelledby="account">
          <h2 id="account" className="text-lg font-semibold text-ink-900 mb-2">
            Akun
          </h2>
          <ul className="border-t border-b border-line">
            <li className="flex items-center justify-between py-4">
              <div>
                <p className="text-base font-semibold text-ink-900">{user?.name}</p>
                <p className="text-sm text-ink-500">{user?.email}</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-link-light text-link-dark font-semibold">
                Customer
              </span>
            </li>
          </ul>
          <Button
            variant="destructive"
            fullWidth
            className="mt-4"
            isLoading={isLoggingOut}
            onClick={handleLogout}
          >
            Keluar
          </Button>
        </section>
      </PageContainer>

      <BottomNav items={navItems} />
    </div>
  );
}

function QuickAction({ to, icon, title, desc }) {
  return (
    <li>
      <NavLink to={to} className="flex items-center gap-4 py-4 group">
        <span className="text-link">{icon}</span>
        <span className="flex-1">
          <span className="block text-base font-semibold text-ink-900">{title}</span>
          <span className="block text-sm text-ink-500">{desc}</span>
        </span>
        <ChevronRightIcon size={18} className="text-ink-300 group-hover:text-ink-500 transition-colors" />
      </NavLink>
    </li>
  );
}
