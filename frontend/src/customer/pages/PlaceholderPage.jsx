import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Package } from 'lucide-react';

const TITLES = {
  '/pesanan': 'Pesanan',
  '/chat': 'Chat',
  '/profil': 'Profil',
};

/**
 * Halaman menu Pesanan Customer sebelum modul transaksi penuh aktif.
 */
export default function PlaceholderPage() {
  const location = useLocation();
  const title = TITLES[location.pathname] ?? 'Pesanan';

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-10">
      <div className="rounded-3xl border border-line bg-canvas p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-brand">
          <Package size={26} strokeWidth={1.85} aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          {title} segera tersedia
        </h1>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-500">
          Riwayat pemesanan akan tampil di sini. Kamu bisa memesan atau berkonsultasi langsung lewat katalog.
        </p>
        <Link
          to="/beranda/katalog"
          className="mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
        >
          <BookOpen size={17} strokeWidth={2} aria-hidden="true" />
          <span>Jelajahi katalog</span>
        </Link>
      </div>
    </div>
  );
}
