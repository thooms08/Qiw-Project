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
  InfoIcon,
  UserIcon,
} from '../components/ui/icons';
import { useAuth } from '../features/auth/AuthContext';

const navItems = [
  { to: '/partner', label: 'Beranda', icon: <HomeIcon size={22} /> },
  { to: '/partner/pesanan', label: 'Pesanan', icon: <HistoryIcon size={22} /> },
  { to: '/partner/bantuan', label: 'Bantuan', icon: <HelpIcon size={22} /> },
  { to: '/partner/profil', label: 'Profil', icon: <UserIcon size={22} /> },
];

export default function PartnerApp() {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
  };

  return (
    <div className="flex flex-col min-h-dvh bg-canvas">
      <AppBar title={user?.name ?? 'Dasbor mitra'} />

      <PageContainer>
        <section className="mb-8">
          <p className="text-sm text-ink-500">Kelola toko dan pesanan kamu dari sini.</p>
        </section>

        {/* Statistik hari ini */}
        <section aria-labelledby="stats" className="mb-8">
          <h2 id="stats" className="text-lg font-semibold text-ink-900 mb-2">
            Hari ini
          </h2>
          <div className="flex gap-8 py-4 border-t border-b border-line">
            <Stat label="Pesanan masuk" value="—" />
            <Stat label="Selesai" value="—" />
            <Stat label="Pending" value="—" />
          </div>
        </section>

        {/* Menu navigasi */}
        <section aria-labelledby="quick-nav" className="mb-8">
          <h2 id="quick-nav" className="text-lg font-semibold text-ink-900 mb-2">
            Menu
          </h2>
          <ul className="border-t border-b border-line divide-y divide-line">
            <QuickItem
              to="/partner/pesanan"
              icon={<HistoryIcon size={22} />}
              title="Kelola pesanan"
              desc="Lihat dan ubah status pesanan masuk"
            />
            <QuickItem
              to="/partner/toko"
              icon={<InfoIcon size={22} />}
              title="Info toko"
              desc="Jam buka, layanan, dan harga"
            />
          </ul>
        </section>

        {/* Banner info */}
        <Alert variant="info" className="mb-8">
          Lengkapi profil toko agar pelanggan bisa menemukan kamu.
        </Alert>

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
              <span className="text-xs px-2.5 py-1 rounded-full bg-accent-soft text-accent-dark font-semibold">
                Mitra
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

function Stat({ label, value }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xl font-bold text-ink-900">{value}</span>
      <span className="text-sm text-ink-500">{label}</span>
    </div>
  );
}

function QuickItem({ to, icon, title, desc }) {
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
