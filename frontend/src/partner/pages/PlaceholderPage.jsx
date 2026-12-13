import { Link, useLocation } from 'react-router-dom';
import { MessageCircle, Package } from 'lucide-react';

const TITLES = {
  '/partner/pesanan': 'Pesanan',
};

/**
 * Halaman menu Pesanan Mitra sebelum modul transaksi penuh aktif.
 */
export default function PlaceholderPage() {
  const { pathname } = useLocation();
  const title = TITLES[pathname] ?? 'Pesanan';

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-10">
      <div className="rounded-3xl border border-line bg-canvas p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-link-light text-link">
          <Package size={26} strokeWidth={1.85} aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
          {title} segera tersedia
        </h1>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-500">
          Pantau pesanan dan permintaan kerja pelanggan langsung lewat menu Chat untuk saat ini.
        </p>
        <Link
          to="/partner/chat"
          className="mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
        >
          <MessageCircle size={17} strokeWidth={2} aria-hidden="true" />
          <span>Buka chat pelanggan</span>
        </Link>
      </div>
    </div>
  );
}
