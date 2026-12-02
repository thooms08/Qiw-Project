import { Link, useLocation } from 'react-router-dom';

const TITLES = {
  '/partner/pesanan': 'Pesanan',
};

/**
 * Placeholder menu mitra yang belum dibangun.
 */
export default function PlaceholderPage() {
  const { pathname } = useLocation();
  const title = TITLES[pathname] ?? 'Segera hadir';

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 md:px-6 lg:px-8">
      <h1 className="text-xl font-bold tracking-tight text-ink-900 md:text-2xl">{title}</h1>
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <p className="text-base font-bold text-ink-900">{title} akan hadir segera</p>
        <p className="max-w-xs text-sm text-ink-500">
          Fitur ini sedang dikembangkan dan akan tersedia pada pembaruan berikutnya.
        </p>
        <Link
          to="/partner/chat"
          className="mt-2 inline-flex h-11 items-center rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-95"
        >
          Buka chat pelanggan
        </Link>
      </div>
    </div>
  );
}
