import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownCircle, ArrowUpCircle, Clock,
  Plus, RefreshCw, TrendingUp, Wallet, X,
} from 'lucide-react';
import api from '../../../lib/axios';
import { formatRupiah } from '../../../lib/format';

/** Warna + ikon per jenis entri ledger. */
const TYPE_META = {
  commission:          { label: 'Komisi Pesanan',       color: 'text-green-600', bg: 'bg-green-50',  icon: ArrowDownCircle },
  refund:              { label: 'Refund',                color: 'text-red-500',   bg: 'bg-red-50',    icon: ArrowUpCircle },
  adjustment:          { label: 'Penyesuaian',           color: 'text-amber-600', bg: 'bg-amber-50',  icon: TrendingUp },
  withdrawal:          { label: 'Penarikan Berhasil',    color: 'text-blue-600',  bg: 'bg-blue-50',   icon: ArrowUpCircle },
  withdrawal_hold:     { label: 'Penarikan (Ditahan)',   color: 'text-blue-400',  bg: 'bg-blue-50',   icon: Clock },
  withdrawal_reversal: { label: 'Pembalikan Penarikan',  color: 'text-green-600', bg: 'bg-green-50',  icon: ArrowDownCircle },
  cash_commission_owed:{ label: 'Tagihan Komisi Tunai',  color: 'text-red-500',   bg: 'bg-red-50',    icon: ArrowUpCircle },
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
  const [summary, setSummary]           = useState(null);
  const [wdSummary, setWdSummary]       = useState(null);
  const [transactions, setTx]           = useState([]);
  const [page, setPage]                 = useState(1);
  const [lastPage, setLastPage]         = useState(1);
  const [loading, setLoading]           = useState(true);
  const [loadingMore, setLoadingMore]   = useState(false);
  const [refreshing, setRefreshing]     = useState(false);
  const [error, setError]               = useState(null);
  const loaderRef                       = useRef(null);

  // Modal tarik saldo
  const [wdOpen, setWdOpen]             = useState(false);
  const [accounts, setAccounts]         = useState([]);
  const [channels, setChannels]         = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  // Form tarik saldo
  const [wdAccountId, setWdAccountId]   = useState('');
  const [wdAmount, setWdAmount]         = useState('');
  const [wdPassword, setWdPassword]     = useState('');
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [wdError, setWdError]           = useState('');

  // Modal tambah rekening
  const [acctOpen, setAcctOpen]         = useState(false);
  const [acctChannel, setAcctChannel]   = useState('');
  const [acctNumber, setAcctNumber]     = useState('');
  const [acctHolder, setAcctHolder]     = useState('');
  const [acctPassword, setAcctPassword] = useState('');
  const [acctSubmitting, setAcctSubmitting] = useState(false);
  const [acctError, setAcctError]       = useState('');

  const loadSummary = useCallback(() =>
    api.get('/partner/ledger/summary').then(r => setSummary(r.data)).catch(() => {}), []);

  const loadWdSummary = useCallback(() =>
    api.get('/partner/withdrawals/summary').then(r => setWdSummary(r.data)).catch(() => {}), []);

  const loadPage = useCallback((pg, replace = false) => {
    const setL = pg === 1 ? setLoading : setLoadingMore;
    setL(true);
    return api.get('/partner/ledger/transactions', { params: { page: pg } })
      .then(r => {
        setTx(prev => replace ? r.data.data : [...prev, ...r.data.data]);
        setLastPage(r.data.meta.last_page);
        setPage(pg);
      })
      .catch(() => setError('Gagal memuat transaksi.'))
      .finally(() => setL(false));
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadSummary(), loadWdSummary(), loadPage(1, true)]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const el = loaderRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !loadingMore && page < lastPage) loadPage(page + 1);
    }, { threshold: 0.1 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [page, lastPage, loadingMore, loadPage]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadSummary(), loadWdSummary(), loadPage(1, true)]);
    setRefreshing(false);
  };

  const openWithdrawModal = async () => {
    setWdError('');
    setWdAmount('');
    setWdPassword('');
    setWdAccountId('');
    setLoadingAccounts(true);
    setWdOpen(true);
    try {
      const r = await api.get('/partner/bank-accounts');
      setAccounts(r.data.data ?? []);
      setChannels(r.data.supported_channels ?? []);
      if (r.data.data?.length > 0) {
        const def = r.data.data.find(a => a.is_default) ?? r.data.data[0];
        setWdAccountId(String(def.id));
      }
    } catch { setWdError('Gagal memuat rekening.'); }
    finally { setLoadingAccounts(false); }
  };

  const handleWithdraw = async () => {
    setWdError('');
    if (!wdAccountId) { setWdError('Pilih rekening tujuan.'); return; }
    const amount = parseInt(wdAmount.replace(/\D/g, ''), 10);
    if (!amount || amount < (wdSummary?.minimum_withdrawal ?? 50000)) {
      setWdError(`Minimal penarikan ${formatRupiah(wdSummary?.minimum_withdrawal ?? 50000)}.`);
      return;
    }
    if (!wdPassword) { setWdError('Masukkan password untuk konfirmasi.'); return; }
    setWdSubmitting(true);
    try {
      await api.post('/partner/withdrawals', {
        bank_account_id: parseInt(wdAccountId, 10),
        amount,
        password: wdPassword,
      });
      setWdOpen(false);
      await Promise.all([loadSummary(), loadWdSummary(), loadPage(1, true)]);
    } catch (err) {
      setWdError(err.response?.data?.message ?? 'Penarikan gagal. Coba lagi.');
    } finally {
      setWdSubmitting(false);
    }
  };

  const handleAddAccount = async () => {
    setAcctError('');
    if (!acctChannel) { setAcctError('Pilih bank / e-wallet.'); return; }
    if (!acctNumber.trim()) { setAcctError('Nomor rekening wajib diisi.'); return; }
    if (!acctHolder.trim()) { setAcctError('Nama pemilik rekening wajib diisi.'); return; }
    if (!acctPassword) { setAcctError('Masukkan password untuk konfirmasi.'); return; }
    setAcctSubmitting(true);
    try {
      await api.post('/partner/bank-accounts', {
        channel_code: acctChannel,
        account_number: acctNumber,
        account_holder_name: acctHolder,
        password: acctPassword,
        set_as_default: accounts.length === 0,
      });
      setAcctOpen(false);
      setAcctChannel(''); setAcctNumber(''); setAcctHolder(''); setAcctPassword('');
      const r = await api.get('/partner/bank-accounts');
      setAccounts(r.data.data ?? []);
    } catch (err) {
      setAcctError(err.response?.data?.message ?? 'Gagal menambah rekening.');
    } finally {
      setAcctSubmitting(false);
    }
  };

  const canWithdraw = wdSummary?.can_withdraw === true;
  const blockedReason = wdSummary?.withdrawal_blocked_reason;

  return (
    <div className="mx-auto max-w-2xl pb-28">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pb-2 pt-6">
        <h1 className="text-xl font-bold text-ink-900">Saldo Saya</h1>
        <button type="button" onClick={handleRefresh} disabled={refreshing || loading}
          aria-label="Muat ulang" className="flex h-9 w-9 items-center justify-center rounded-btn text-ink-400 transition-colors hover:bg-surface hover:text-ink-700 disabled:opacity-40">
          <RefreshCw size={18} strokeWidth={1.75} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Kartu saldo */}
      {loading && !summary ? (
        <div className="mx-4 h-44 animate-pulse rounded-2xl bg-line" />
      ) : summary ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="mx-4 overflow-hidden rounded-2xl bg-gradient-to-br from-brand to-brand-hover p-5 text-white shadow-float">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium opacity-80">Saldo Tersedia</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight">{formatRupiah(summary.balance)}</p>
            </div>
            <span className="rounded-xl bg-white/20 p-2.5"><Wallet size={22} strokeWidth={1.75} /></span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/10 px-3 py-2.5">
              <p className="text-xs opacity-75">Total Masuk</p>
              <p className="mt-0.5 text-sm font-semibold">{formatRupiah(summary.total_earned ?? summary.total_in ?? 0)}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2.5">
              <p className="text-xs opacity-75">Bulan Ini</p>
              <p className="mt-0.5 text-sm font-semibold">{formatRupiah(summary.this_month_earned ?? 0)}</p>
            </div>
          </div>
        </motion.div>
      ) : null}

      {/* Tombol tarik saldo — selalu tampil */}
      <div className="mx-4 mt-4">
        <button type="button" onClick={canWithdraw ? openWithdrawModal : undefined}
          disabled={!canWithdraw}
          className={`h-12 w-full rounded-btn text-base font-semibold transition-all active:scale-[0.98]
            ${canWithdraw
              ? 'bg-brand text-white hover:bg-brand-hover'
              : 'cursor-not-allowed bg-surface text-ink-400'}`}>
          Tarik Saldo
        </button>
        {blockedReason && (
          <p className="mt-2 text-center text-xs text-ink-500">{blockedReason}</p>
        )}
        {wdSummary?.pending_withdrawal && (
          <div className="mt-2 rounded-btn bg-link-light px-3 py-2 text-xs text-link-dark">
            Penarikan {wdSummary.pending_withdrawal.reference_id} sedang diproses.
          </div>
        )}
      </div>

      {error && (
        <p className="mx-4 mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      )}

      {/* Riwayat transaksi */}
      <div className="mt-6">
        <h2 className="mb-1 px-4 text-sm font-semibold text-ink-500">Riwayat Transaksi</h2>
        <div className="mx-4 overflow-hidden rounded-2xl bg-canvas divide-y divide-line">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-14 text-center">
              <Wallet size={36} strokeWidth={1.25} className="text-ink-300" />
              <p className="text-sm font-medium text-ink-500">Belum ada transaksi</p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {transactions.map((tx, idx) => {
                const meta = typeMeta(tx.type);
                const Icon = meta.icon;
                const isDebit = tx.amount < 0;
                return (
                  <motion.div key={tx.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx < 10 ? idx * 0.03 : 0 }}
                    className="flex items-center gap-3 px-4 py-3">
                    <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${meta.bg}`}>
                      <Icon size={18} strokeWidth={1.75} className={meta.color} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">{tx.description ?? meta.label}</p>
                      <p className="text-xs text-ink-400">{formatDate(tx.created_at)}</p>
                      {tx.order_code && <p className="text-xs text-ink-400">{tx.order_code}</p>}
                    </div>
                    <p className={`flex-shrink-0 text-sm font-semibold ${isDebit ? 'text-red-500' : 'text-green-600'}`}>
                      {isDebit ? '' : '+'}{formatRupiah(Math.abs(tx.amount))}
                    </p>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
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

      {/* Modal Tarik Saldo */}
      <AnimatePresence>
        {wdOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center">
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }}
              className="w-full rounded-t-3xl bg-canvas p-6 md:mx-auto md:max-w-sm md:rounded-2xl">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-lg font-bold text-ink-900">Tarik Saldo</p>
                <button onClick={() => setWdOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-surface">
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              {loadingAccounts ? (
                <div className="flex justify-center py-8">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                </div>
              ) : (
                <>
                  {/* Saldo tersedia */}
                  <div className="mb-4 rounded-2xl bg-surface p-4">
                    <p className="text-xs text-ink-500">Saldo yang dapat ditarik</p>
                    <p className="text-xl font-extrabold text-ink-900">{formatRupiah(wdSummary?.withdrawable_balance ?? 0)}</p>
                    <p className="text-xs text-ink-400">Minimal penarikan {formatRupiah(wdSummary?.minimum_withdrawal ?? 50000)}</p>
                  </div>

                  {/* Pilih rekening */}
                  {accounts.length === 0 ? (
                    <div className="mb-4 rounded-2xl bg-link-light p-4 text-sm text-link-dark">
                      Belum ada rekening tersimpan.{' '}
                      <button type="button" onClick={() => { setWdOpen(false); setAcctOpen(true); }}
                        className="font-semibold underline">Tambah rekening</button>
                    </div>
                  ) : (
                    <div className="mb-4">
                      <label className="mb-1.5 block text-sm font-semibold text-ink-700">Rekening tujuan</label>
                      <div className="flex flex-col gap-2">
                        {accounts.map(a => (
                          <button key={a.id} type="button" onClick={() => setWdAccountId(String(a.id))}
                            className={`flex items-center gap-3 rounded-btn p-3 text-left transition-all ${wdAccountId === String(a.id) ? 'bg-link-light ring-2 ring-link' : 'bg-surface hover:bg-line'}`}>
                            <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${wdAccountId === String(a.id) ? 'border-link bg-link' : 'border-ink-300'}`} />
                            <span>
                              <span className="block text-sm font-bold text-ink-900">{a.channel_code} ****{a.account_number_last4}</span>
                              <span className="text-xs text-ink-500">{a.account_holder_name}</span>
                            </span>
                          </button>
                        ))}
                        <button type="button" onClick={() => { setWdOpen(false); setAcctOpen(true); }}
                          className="flex h-10 items-center justify-center gap-2 rounded-btn border border-dashed border-line text-sm font-semibold text-ink-500 hover:bg-surface">
                          <Plus size={15} strokeWidth={2} /> Tambah rekening
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Nominal */}
                  <div className="mb-4">
                    <label className="mb-1.5 block text-sm font-semibold text-ink-700">Nominal penarikan</label>
                    <input type="text" inputMode="numeric" placeholder={`Min. ${formatRupiah(wdSummary?.minimum_withdrawal ?? 50000)}`}
                      value={wdAmount} onChange={e => setWdAmount(e.target.value.replace(/\D/g, ''))}
                      className="h-12 w-full rounded-btn bg-surface px-4 text-base font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-link" />
                    <button type="button" onClick={() => setWdAmount(String(wdSummary?.withdrawable_balance ?? 0))}
                      className="mt-1 text-xs font-semibold text-link hover:underline">Tarik semua</button>
                  </div>

                  {/* Konfirmasi password */}
                  <div className="mb-4">
                    <label className="mb-1.5 block text-sm font-semibold text-ink-700">Konfirmasi password</label>
                    <input type="password" value={wdPassword} onChange={e => setWdPassword(e.target.value)}
                      placeholder="Password akun kamu"
                      className="h-12 w-full rounded-btn bg-surface px-4 text-base focus:outline-none focus:ring-2 focus:ring-link" />
                  </div>

                  {wdError && <p className="mb-3 rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">{wdError}</p>}

                  {/* Sticky action */}
                  <button type="button" onClick={handleWithdraw} disabled={wdSubmitting || !wdAccountId}
                    className="h-12 w-full rounded-btn bg-brand text-base font-bold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50">
                    {wdSubmitting ? 'Memproses...' : 'Konfirmasi Penarikan'}
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Tambah Rekening */}
      <AnimatePresence>
        {acctOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center">
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }}
              className="w-full rounded-t-3xl bg-canvas p-6 md:mx-auto md:max-w-sm md:rounded-2xl">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-lg font-bold text-ink-900">Tambah Rekening</p>
                <button onClick={() => setAcctOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-surface">
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              {/* Pilih channel */}
              <div className="mb-4">
                <label className="mb-1.5 block text-sm font-semibold text-ink-700">Bank / E-wallet</label>
                <select value={acctChannel} onChange={e => setAcctChannel(e.target.value)}
                  className="h-12 w-full rounded-btn bg-surface px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link">
                  <option value="">Pilih bank atau e-wallet</option>
                  {channels.filter(c => c.category === 'bank').length > 0 && (
                    <optgroup label="Bank">
                      {channels.filter(c => c.category === 'bank').map(c => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </optgroup>
                  )}
                  {channels.filter(c => c.category === 'ewallet').length > 0 && (
                    <optgroup label="E-Wallet">
                      {channels.filter(c => c.category === 'ewallet').map(c => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="mb-4">
                <label className="mb-1.5 block text-sm font-semibold text-ink-700">Nomor rekening / nomor HP</label>
                <input type="text" inputMode="numeric" value={acctNumber} onChange={e => setAcctNumber(e.target.value)}
                  placeholder="Contoh: 1234567890"
                  className="h-12 w-full rounded-btn bg-surface px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link" />
              </div>

              <div className="mb-4">
                <label className="mb-1.5 block text-sm font-semibold text-ink-700">Nama pemilik rekening</label>
                <input type="text" value={acctHolder} onChange={e => setAcctHolder(e.target.value)}
                  placeholder="Sesuai nama di bank"
                  className="h-12 w-full rounded-btn bg-surface px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link" />
              </div>

              <div className="mb-4">
                <label className="mb-1.5 block text-sm font-semibold text-ink-700">Konfirmasi password</label>
                <input type="password" value={acctPassword} onChange={e => setAcctPassword(e.target.value)}
                  placeholder="Password akun kamu"
                  className="h-12 w-full rounded-btn bg-surface px-4 text-base focus:outline-none focus:ring-2 focus:ring-link" />
              </div>

              {acctError && <p className="mb-3 rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">{acctError}</p>}

              <button type="button" onClick={handleAddAccount} disabled={acctSubmitting}
                className="h-12 w-full rounded-btn bg-brand text-base font-bold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50">
                {acctSubmitting ? 'Menyimpan...' : 'Simpan Rekening'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
