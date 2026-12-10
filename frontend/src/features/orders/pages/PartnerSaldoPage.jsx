import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownCircle, ArrowUpCircle, Clock, RefreshCw, TrendingUp, Wallet } from 'lucide-react';
import { getLedgerSummaryRequest, getLedgerTransactionsRequest } from '../api';
import { formatRupiah } from '../../../lib/format';

/** Warna + ikon untuk jenis entri ledger. */
const TYPE_META = {
  commission:   { label: 'Komisi Pesanan', color: 'text-green-600',  bg: 'bg-green-50',  icon: ArrowDownCircle },
  refund:       { label: 'Refund',          color: 'text-red-500',    bg: 'bg-red-50',    icon: ArrowUpCircle },
  adjustment:   { label: 'Penyesuaian',     color: 'text-amber-600',  bg: 'bg-amber-50',  icon: TrendingUp },
  withdrawal:   { label: 'Penarikan',       color: 'text-blue-600',   bg: 'bg-blue-50',   icon: ArrowUpCircle },
};

function typeMeta(type) {
  return TYPE_META[type] ?? { label: type, color: 'text-ink-500', bg: 'bg-surface', icon: Clock };
}

function formatDate(isoString) {
  if (!isoString) return '-';
  return new Date(isoString).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/** Skeleton satu baris transaksi. */
function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="h-9 w-9 animate-pulse rounded-full bg-line" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3.5 w-32 animate-pulse rounded bg-line" />
        <div className="h-3 w-20 animate-pulse rounded bg-line" />
      </div>
      <div className="h-4 w-20 animate-pulse rounded bg-line" />
    </div>
  );
}

export default function PartnerSaldoPage() {
  const [summary, setSummary]       = useState(null);
  const [transactions, setTx]       = useState([]);
  const [page, setPage]             = useState(1);
  const [lastPage, setLastPage]     = useState(1);
  const [loading, setLoading]       = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState(null);
  const loaderRef                   = useRef(null);

  // Muat ringkasan saldo
  const loadSummary = useCallback(() => {
    return getLedgerSummaryRequest()
      .then((data) => setSummary(data))
      .catch(() => setError('Gagal memuat saldo.'));
  }, []);

  // Muat halaman transaksi
  const loadPage = useCallback((pg, replace = false) => {
    const setL = pg === 1 ? setLoading : setLoadingMore;
    setL(true);
    return getLedgerTransactionsRequest(pg)
      .then((data) => {
        setTx((prev) => replace ? data.data : [...prev, ...data.data]);
        setLastPage(data.meta.last_page);
        setPage(pg);
      })
      .catch(() => setError('Gagal memuat transaksi.'))
      .finally(() => setL(false));
  }, []);

  // Inisialisasi
  useEffect(() => {
    setLoading(true);
    Promise.all([loadSummary(), loadPage(1, true)]).finally(() => setLoading(false));
  }, [loadSummary, loadPage]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    const el = loaderRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loadingMore && page < lastPage) {
          loadPage(page + 1);
        }
      },
      { threshold: 0.1 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [page, lastPage, loadingMore, loadPage]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadSummary(), loadPage(1, true)]);
    setRefreshing(false);
  };

  /* ---- Render ---- */

  return (
    <div className="mx-auto max-w-2xl pb-28">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pb-2 pt-6">
        <h1 className="text-xl font-bold text-ink-900">Saldo Saya</h1>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing || loading}
          aria-label="Muat ulang saldo"
          className="flex h-9 w-9 items-center justify-center rounded-btn text-ink-400 transition-colors hover:bg-surface hover:text-ink-700 disabled:opacity-40"
        >
          <RefreshCw size={18} strokeWidth={1.75} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Kartu saldo */}
      {loading && !summary ? (
        <div className="mx-4 h-36 animate-pulse rounded-2xl bg-line" />
      ) : summary ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-4 overflow-hidden rounded-2xl bg-gradient-to-br from-brand to-brand-hover p-5 text-white shadow-float"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium opacity-80">Saldo Tersedia</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight">
                {formatRupiah(summary.balance)}
              </p>
            </div>
            <span className="rounded-xl bg-white/20 p-2.5">
              <Wallet size={22} strokeWidth={1.75} />
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/10 px-3 py-2.5">
              <p className="text-xs opacity-75">Total Masuk</p>
              <p className="mt-0.5 text-sm font-semibold">{formatRupiah(summary.total_in)}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2.5">
              <p className="text-xs opacity-75">Total Keluar</p>
              <p className="mt-0.5 text-sm font-semibold">{formatRupiah(summary.total_out)}</p>
            </div>
          </div>
        </motion.div>
      ) : null}

      {/* Error */}
      {error && (
        <p className="mx-4 mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      )}

      {/* Daftar transaksi */}
      <div className="mt-6">
        <h2 className="mb-1 px-4 text-sm font-semibold text-ink-500">Riwayat Transaksi</h2>

        <div className="divide-y divide-line rounded-2xl bg-canvas mx-4 overflow-hidden">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-14 text-center">
              <Wallet size={36} strokeWidth={1.25} className="text-ink-300" />
              <p className="text-sm font-medium text-ink-500">Belum ada transaksi</p>
              <p className="text-xs text-ink-400">
                Komisi dari pesanan selesai akan muncul di sini.
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {transactions.map((tx, idx) => {
                const meta = typeMeta(tx.type);
                const Icon = meta.icon;
                const isDebit = tx.amount < 0;

                return (
                  <motion.div
                    key={tx.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx < 10 ? idx * 0.03 : 0 }}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    {/* Ikon */}
                    <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${meta.bg}`}>
                      <Icon size={18} strokeWidth={1.75} className={meta.color} />
                    </span>

                    {/* Deskripsi */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {tx.description ?? meta.label}
                      </p>
                      <p className="text-xs text-ink-400">{formatDate(tx.created_at)}</p>
                      {tx.order_code && (
                        <p className="text-xs text-ink-400">{tx.order_code}</p>
                      )}
                    </div>

                    {/* Nominal */}
                    <p className={`flex-shrink-0 text-sm font-semibold ${isDebit ? 'text-red-500' : 'text-green-600'}`}>
                      {isDebit ? '' : '+'}
                      {formatRupiah(Math.abs(tx.amount))}
                    </p>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Sentinel infinite scroll */}
        <div ref={loaderRef} className="mt-2 px-4">
          {loadingMore && (
            <div className="flex justify-center py-4">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            </div>
          )}
          {!loading && !loadingMore && page >= lastPage && transactions.length > 0 && (
            <p className="py-4 text-center text-xs text-ink-400">Semua transaksi sudah ditampilkan</p>
          )}
        </div>
      </div>
    </div>
  );
}
