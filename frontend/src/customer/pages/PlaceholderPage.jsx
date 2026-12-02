import { useLocation } from 'react-router-dom';
import EmptyState from '../../features/catalog/components/EmptyState';
import { Link } from 'react-router-dom';

/**
 * Halaman placeholder untuk menu yang belum dibangun di tahap ini
 * (pesanan, chat, profil). Rapi, tanpa error.
 */
const TITLES = {
  '/pesanan': 'Pesanan',
  '/chat': 'Chat',
  '/profil': 'Profil',
};

export default function PlaceholderPage() {
  const location = useLocation();
  const title = TITLES[location.pathname] ?? 'Segera hadir';

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 md:px-6 lg:px-8">
      <h1 className="text-xl font-bold tracking-tight text-ink-900 md:text-2xl">{title}</h1>
      <EmptyState
        title={`${title} akan hadir segera`}
        description="Fitur ini sedang dikembangkan dan akan tersedia pada pembaruan berikutnya."
        action={
          <Link
            to="/katalog"
            className="inline-flex h-11 items-center rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
          >
            Jelajahi katalog
          </Link>
        }
      />
    </div>
  );
}
