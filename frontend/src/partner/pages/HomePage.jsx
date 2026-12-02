import { Link } from 'react-router-dom';
import { MessageCircle, TrendingUp } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';

/**
 * Beranda mitra: ringkasan + pintasan chat.
 * (Dashboard penuh menyusul di tahap manajemen layanan.)
 */
export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 md:px-6 lg:px-8">
      <h1 className="text-xl font-bold tracking-tight text-ink-900 md:text-2xl">
        Hai, {user?.name?.split(' ')[0] ?? 'Mitra'}
      </h1>
      <p className="mt-0.5 text-sm text-ink-500">
        Kelola percakapan dan pesanan pelanggan dari sini.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          to="/partner/chat"
          className="flex items-center gap-4 rounded-2xl bg-surface p-5 transition-all hover:bg-line active:scale-[0.98]"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-canvas">
            <MessageCircle size={24} strokeWidth={1.75} className="text-link" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-base font-bold text-ink-900">Chat pelanggan</span>
            <span className="block text-sm text-ink-500">Balas pertanyaan dan koordinasi kerja</span>
          </span>
        </Link>

        <div className="flex items-center gap-4 rounded-2xl bg-surface p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-canvas">
            <TrendingUp size={24} strokeWidth={1.75} className="text-ink-300" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-base font-bold text-ink-900">Statistik</span>
            <span className="block text-sm text-ink-500">Segera hadir di tahap berikutnya</span>
          </span>
        </div>
      </div>
    </div>
  );
}
