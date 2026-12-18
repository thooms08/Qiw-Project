import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDownCircle, ArrowRight, ArrowUpCircle, ChevronRight,
  Clock, Plus, RefreshCw, TrendingUp, Wallet, X,
} from 'lucide-react';
import api from '../../../lib/axios';
import {
  getLedgerEntryRequest,
  getLedgerInRequest,
  getLedgerOutRequest,
  getLedgerSummaryRequest,
  getLedgerTransactionsRequest,
} from '../api';
import { formatRupiah, formatWibDateTime } from '../../../lib/format';
import { useAuth } from '../../auth/AuthContext';
import { getEcho } from '../../../lib/echo';

const TYPE_META = {
  dp_net_credit:       { label: 'Pemasukan DP Order',       color: 'text-success',      bg: 'bg-green-50',      icon: ArrowDownCircle,  dir: 'in' },
  cash_commission:     { label: 'Komisi Tunai',              color: 'text-danger',       bg: 'bg-brand-light',   icon: ArrowUpCircle,    dir: 'out' },
  commission:          { label: 'Komisi Pesanan',            color: 'text-success',      bg: 'bg-green-50',      icon: ArrowDownCircle,  dir: 'in' },
  withdrawal_hold:     { label: 'Penarikan (Ditahan)',       color: 'text-link-dark',    bg: 'bg-link-light',    icon: Clock,            dir: 'out' },
  withdrawal:          { label: 'Penarikan Saldo',           color: 'text-danger',       bg: 'bg-brand-light',   icon: ArrowUpCircle,    dir: 'out' },
  withdrawal_reversal: { label: 'Pembalikan Penarikan',      color: 'text-success',      bg: 'bg-green-50',      icon: ArrowDownCircle,  dir: 'in' },
  cash_commission_owed:{ label: 'Tagihan Komisi Tunai',      color: 'text-danger',       bg: 'bg-brand-light',   icon: ArrowUpCircle,    dir: 'out' },
  partner_compensation:{ label: 'Kompensasi Customer Absen', color: 'text-success',      bg: 'bg-green-50',      icon: TrendingUp,       dir: 'in' },
};

function typeMeta(type) {
  return TYPE_META[type] ?? { label: type, color: 'text-ink-500', bg: 'bg-surface', icon: Clock, dir: 'in' };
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

function EntryRow({ entry, onClick }) {
  const meta = typeMeta(entry.display_type ?? entry.type);
  const Icon = meta.icon;
  const isDebit = entry.amount < 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface active:bg-line"
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${meta.bg}`}>
        <Icon size={18} strokeWidth={1.75} className={meta.color} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink-900">
          {entry.type_label ?? (entry.description ?? meta.label)}
        </p>
        <p className="text-xs text-ink-400">{formatWibDateTime(entry.created_at)}</p>
        {entry.order_code && (
          <p className="text-xs font-mono text-ink-400">{entry.order_code}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <p className={`text-sm font-semibold ${isDebit ? 'text-danger' : 'text-success'}`}>
          {isDebit ? '' : '+'}{formatRupiah(Math.abs(entry.amount))}
        </p>
        <ChevronRight size={14} className="text-ink-300" aria-hidden="true" />
      </div>
    </button>
  );
}


const PERIOD_OPTS = [
  { key: '', label: 'Semua' },
  { key: 'today', label: 'Hari ini' },
  { key: '7days', label: '7 hari' },
  { key: '30days', label: '30 hari' },
  { key: 'month', label: 'Bulan ini' },
  { key: 'custom', label: 'Kustom' },
];

function FilterBar({ period, onPeriod, dateFrom, dateTo, onDateFrom, onDateTo, q, onQ }) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2">
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-surface p-1">
        {PERIOD_OPTS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => onPeriod(opt.key)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              period === opt.key ? 'bg-canvas text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {period === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => onDateFrom(e.target.value)}
            className="h-8 rounded-btn border border-line bg-canvas px-2 text-xs text-ink-700 focus:border-link focus:outline-none"
          />
          <span className="text-xs text-ink-400">s.d.</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => onDateTo(e.target.value)}
            className="h-8 rounded-btn border border-line bg-canvas px-2 text-xs text-ink-700 focus:border-link focus:outline-none"
          />
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onQ(new FormData(e.target).get('q'));
        }}
        className="flex items-center gap-1"
      >
        <input
          name="q"
          defaultValue={q}
          placeholder="Kode order..."
          className="h-8 w-32 rounded-btn border border-line bg-canvas px-2 font-mono text-xs placeholder:text-ink-300 focus:border-link focus:outline-none"
        />
        <button type="submit" className="h-8 rounded-btn bg-surface px-2.5 text-xs font-semibold text-ink-700 hover:bg-line">
          Cari
        </button>
        {q && (
          <button type="button" onClick={() => onQ('')} className="flex h-8 w-8 items-center justify-center rounded-btn text-ink-400 hover:text-ink-700">
            <X size={14} />
          </button>
        )}
      </form>
    </div>
  );
}


function TransactionList({ fetchFn, params, onDetail, refreshKey }) {
  const [entries, setEntries] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const loaderRef = useRef(null);
  const paramsKey = JSON.stringify(params);

  const loadPage = useCallback((pg, replace = false) => {
    const setL = pg === 1 ? setLoading : setLoadingMore;
    setL(true);
    setError('');
    return fetchFn({ ...params, page: pg, per_page: 20 })
      .then((res) => {
        setEntries((prev) => (replace ? res.data : [...prev, ...res.data]));
        setLastPage(res.meta.last_page);
        setPage(pg);
      })
      .catch(() => setError('Gagal memuat transaksi.'))
      .finally(() => setL(false));
  }, [fetchFn, paramsKey, refreshKey]);

  useEffect(() => {
    loadPage(1, true);
  }, [loadPage]);

  useEffect(() => {
    const el = loaderRef.current;
    if (!el) return undefined;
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

  if (loading) {
    return (
      <div className="divide-y divide-line">
        {[1, 2, 3, 4, 5].map((i) => <RowSkeleton key={i} />)}
      </div>
    );
  }

  if (error) {
    return <p className="px-4 py-6 text-center text-sm text-danger">{error}</p>;
  }

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-14 text-center">
        <Wallet size={36} strokeWidth={1.25} className="text-ink-300" aria-hidden="true" />
        <p className="text-sm font-medium text-ink-500">Belum ada transaksi</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-line">
      {entries.map((entry) => (
        <EntryRow key={entry.id} entry={entry} onClick={() => onDetail(entry.id)} />
      ))}
      <div ref={loaderRef} className="px-4 py-2">
        {loadingMore && (
          <div className="flex justify-center py-3">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          </div>
        )}
        {!loadingMore && page >= lastPage && (
          <p className="py-3 text-center text-xs text-ink-400">Semua transaksi ditampilkan</p>
        )}
      </div>
    </div>
  );
}

function EntryDetailDrawer({ id, onClose }) {
  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    getLedgerEntryRequest(id)
      .then(setEntry)
      .catch(() => setError('Gagal memuat detail transaksi.'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center"
      onClick={onClose}
    >
      <div
        className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-canvas p-6 shadow-float md:mx-auto md:max-w-sm md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="text-lg font-bold text-ink-900">Detail Transaksi</p>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface"
            aria-label="Tutup"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-btn bg-line" />
            ))}
          </div>
        )}

        {error && <p className="rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">{error}</p>}

        {entry && (
          <div className="space-y-4 text-sm">
            {/* Jumlah besar */}
            <div className="rounded-2xl bg-surface p-4 text-center">
              <p className={`text-3xl font-extrabold tabular-nums ${entry.is_credit ? 'text-success' : 'text-danger'}`}>
                {entry.is_credit ? '+' : ''}{formatRupiah(entry.amount)}
              </p>
              <p className="mt-1 text-xs text-ink-500">{entry.type_label}</p>
            </div>

            {/* Info dasar */}
            <div className="space-y-2">
              <Row label="Waktu" value={formatWibDateTime(entry.created_at)} />
              <Row label="Keterangan" value={entry.description ?? '-'} />
              {entry.order_code && (
                <Row label="Kode Order" value={<span className="font-mono text-xs">{entry.order_code}</span>} />
              )}
              <Row label="Saldo Sebelum" value={formatRupiah(entry.balance_before)} />
              <Row label="Saldo Setelah" value={<span className="font-semibold">{formatRupiah(entry.balance_after)}</span>} />
            </div>

            {/* Rincian order */}
            {entry.order && (
              <div className="rounded-2xl bg-surface p-4 space-y-2">
                <p className="text-xs font-bold text-ink-700">Rincian Order</p>
                <Row label="Layanan" value={entry.order.service_title} />
                <Row label="Metode Bayar" value={entry.order.payment_method === 'xendit' ? 'DP via Xendit' : 'Tunai'} />
                <Row label="Total Order" value={formatRupiah(entry.order.total)} />
                {entry.order.payment_method === 'xendit' && (
                  <Row label="DP Dibayarkan" value={formatRupiah(entry.order.dp_amount)} />
                )}
                <Row label="Komisi Platform" value={`${entry.order.commission_rate}% = ${formatRupiah(entry.order.commission_amount)}`} />
                <Row
                  label="Pemasukan Bersih"
                  value={<span className="font-semibold text-success">{formatRupiah(entry.order.partner_net)}</span>}
                />
              </div>
            )}

            {/* Rincian penarikan */}
            {entry.withdrawal && (
              <div className="rounded-2xl bg-surface p-4 space-y-2">
                <p className="text-xs font-bold text-ink-700">Rincian Penarikan</p>
                <Row label="Referensi" value={<span className="font-mono text-xs">{entry.withdrawal.reference_id}</span>} />
                <Row label="Rekening" value={`${entry.withdrawal.channel_code} ****${entry.withdrawal.account_number_last4}`} />
                <Row label="Atas Nama" value={entry.withdrawal.account_holder_name} />
                <Row
                  label="Status"
                  value={
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      entry.withdrawal.status === 'succeeded' ? 'bg-green-50 text-success' :
                      ['failed', 'rejected'].includes(entry.withdrawal.status) ? 'bg-brand-light text-danger' :
                      'bg-link-light text-link-dark'
                    }`}>
                      {entry.withdrawal.status === 'succeeded' ? 'Berhasil' :
                       entry.withdrawal.status === 'rejected' ? 'Ditolak Admin' :
                       entry.withdrawal.status === 'failed' ? 'Gagal' :
                       entry.withdrawal.status === 'submitted' ? 'Menunggu persetujuan Admin' : 'Diproses'}
                    </span>
                  }
                />
                {entry.withdrawal.failure_reason && (
                  <Row
                    label={entry.withdrawal.status === 'rejected' ? 'Alasan Penolakan' : 'Alasan Gagal'}
                    value={entry.withdrawal.failure_reason}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-xs text-ink-500">{label}</span>
      <span className="text-right text-xs font-medium text-ink-900">{value ?? '-'}</span>
    </div>
  );
}

const TABS = [
  { key: 'ringkasan', label: 'Ringkasan' },
  { key: 'masuk', label: 'Dana Masuk' },
  { key: 'keluar', label: 'Dana Keluar' },
];

export default function PartnerSaldoPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = searchParams.get('tab') || 'ringkasan';
  const period = searchParams.get('period') || '';
  const dateFrom = searchParams.get('date_from') || '';
  const dateTo = searchParams.get('date_to') || '';
  const q = searchParams.get('q') || '';

  const [summary, setSummary] = useState(null);
  const [wdSummary, setWdSummary] = useState(null);
  const [wdNotice, setWdNotice] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ledgerRefreshKey, setLedgerRefreshKey] = useState(0);

  const [detailId, setDetailId] = useState(null);

  const [wdOpen, setWdOpen] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [wdAccountId, setWdAccountId] = useState('');
  const [wdAmount, setWdAmount] = useState('');
  const [wdPassword, setWdPassword] = useState('');
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [wdError, setWdError] = useState('');
  const [acctOpen, setAcctOpen] = useState(false);
  const [acctChannel, setAcctChannel] = useState('');
  const [acctNumber, setAcctNumber] = useState('');
  const [acctHolder, setAcctHolder] = useState('');
  const [acctPassword, setAcctPassword] = useState('');
  const [acctSubmitting, setAcctSubmitting] = useState(false);
  const [acctError, setAcctError] = useState('');

  const summaryParams = {
    ...(period ? { period } : {}),
    ...(period === 'custom' && dateFrom ? { date_from: dateFrom } : {}),
    ...(period === 'custom' && dateTo ? { date_to: dateTo } : {}),
  };

  const listParams = {
    ...summaryParams,
    ...(q ? { q } : {}),
  };

  const loadSummary = useCallback(() => {
    setLoadingSummary(true);
    return Promise.all([
      getLedgerSummaryRequest(summaryParams).then(setSummary).catch(() => {}),
      api.get('/partner/withdrawals/summary').then((r) => setWdSummary(r.data)).catch(() => {}),
    ]).finally(() => setLoadingSummary(false));
  }, [JSON.stringify(summaryParams)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (!user?.id) return undefined;

    const echo = getEcho();
    const channel = echo.private(`user.${user.id}`);
    const refreshWithdrawal = (notification) => {
      if (!notification.type?.startsWith('withdrawal_')) return;
      setWdNotice({ type: notification.type, message: notification.message });
      setLedgerRefreshKey((current) => current + 1);
      loadSummary();
    };
    const connection = echo.connector?.pusher?.connection;
    const refreshOnReconnect = () => {
      setLedgerRefreshKey((current) => current + 1);
      loadSummary();
    };
    channel.listen('.UserNotificationCreated', refreshWithdrawal);
    connection?.bind('connected', refreshOnReconnect);

    return () => {
      channel.stopListening('.UserNotificationCreated', refreshWithdrawal);
      connection?.unbind('connected', refreshOnReconnect);
    };
  }, [user?.id, loadSummary]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadSummary();
    setRefreshing(false);
  };

  const setParam = (key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      return next;
    });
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
        const def = r.data.data.find((a) => a.is_default) ?? r.data.data[0];
        setWdAccountId(String(def.id));
      }
    } catch {
      setWdError('Gagal memuat rekening.');
    } finally {
      setLoadingAccounts(false);
    }
  };

  const handleWithdraw = async () => {
    setWdError('');
    if (!wdAccountId) {
      setWdError('Pilih rekening tujuan.');
      return;
    }
    const amount = parseInt(wdAmount.replace(/\D/g, ''), 10);
    if (!amount || amount < (wdSummary?.minimum_withdrawal ?? 50000)) {
      setWdError(`Minimal penarikan ${formatRupiah(wdSummary?.minimum_withdrawal ?? 50000)}.`);
      return;
    }
    if (!wdPassword) {
      setWdError('Masukkan password untuk konfirmasi.');
      return;
    }
    setWdSubmitting(true);
    try {
      const { data } = await api.post('/partner/withdrawals', {
        bank_account_id: parseInt(wdAccountId, 10),
        amount,
        password: wdPassword,
      });
      setWdNotice({ type: 'withdrawal_submitted', message: data.message });
      setWdOpen(false);
      setLedgerRefreshKey((current) => current + 1);
      await loadSummary();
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
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing || loadingSummary}
          aria-label="Muat ulang"
          className="flex h-9 w-9 items-center justify-center rounded-btn text-ink-400 hover:bg-surface hover:text-ink-700 disabled:opacity-40"
        >
          <RefreshCw size={18} strokeWidth={1.75} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
        </button>
      </div>

      {/* Kartu saldo */}
      {loadingSummary && !summary ? (
        <div className="mx-4 h-44 animate-pulse rounded-2xl bg-line" />
      ) : summary ? (
        <div className="mx-4 overflow-hidden rounded-2xl bg-gradient-to-br from-brand to-brand-hover p-5 text-white shadow-float">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium opacity-80">Saldo Tersedia</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">
                {formatRupiah(summary.balance)}
              </p>
            </div>
            <span className="rounded-xl bg-white/20 p-2.5">
              <Wallet size={22} strokeWidth={1.75} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-white/10 px-3 py-3">
              <p className="text-xs opacity-75">Masuk {summary.period?.label !== 'Semua waktu' ? `(${summary.period?.label})` : ''}</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{formatRupiah(summary.total_in)}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-3">
              <p className="text-xs opacity-75">Keluar {summary.period?.label !== 'Semua waktu' ? `(${summary.period?.label})` : ''}</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{formatRupiah(summary.total_out)}</p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tombol tarik saldo */}
      <div className="mx-4 mt-4">
        <button
          type="button"
          onClick={canWithdraw ? openWithdrawModal : undefined}
          disabled={!canWithdraw}
          className={`h-12 w-full rounded-btn text-base font-semibold transition-all active:scale-[0.98] ${
            canWithdraw
              ? 'bg-brand text-white hover:bg-brand-hover'
              : 'cursor-not-allowed bg-surface text-ink-400'
          }`}
        >
          Tarik Saldo
        </button>
        {blockedReason && (
          <p className="mt-2 text-center text-xs text-ink-500">{blockedReason}</p>
        )}
        {wdNotice && (
          <div
            role="status"
            className={`mt-2 rounded-btn px-3 py-2 text-xs ${
              wdNotice.type === 'withdrawal_rejected' || wdNotice.type === 'withdrawal_failed'
                ? 'bg-brand-light text-danger'
                : wdNotice.type === 'withdrawal_succeeded'
                  ? 'bg-green-50 text-success'
                  : 'bg-link-light text-link-dark'
            }`}
          >
            {wdNotice.message}
          </div>
        )}
        {wdSummary?.pending_withdrawal && (
          <div className="mt-2 rounded-btn bg-link-light px-3 py-2 text-xs text-link-dark">
            Penarikan {wdSummary.pending_withdrawal.reference_id}{' '}
            {wdSummary.pending_withdrawal.status === 'submitted'
              ? 'menunggu persetujuan Admin.'
              : 'sedang diproses oleh penyedia pembayaran.'}
          </div>
        )}
      </div>

      {/* Tab navigasi */}
      <div className="mt-5 flex gap-1 border-b border-line px-4">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setParam('tab', t.key)}
            className={`pb-3 pt-1 text-sm font-semibold transition-colors ${
              tab === t.key
                ? 'border-b-2 border-brand text-ink-900'
                : 'text-ink-500 hover:text-ink-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filter */}
      {tab !== 'ringkasan' && (
        <FilterBar
          period={period}
          onPeriod={(v) => setParam('period', v)}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFrom={(v) => setParam('date_from', v)}
          onDateTo={(v) => setParam('date_to', v)}
          q={q}
          onQ={(v) => setParam('q', v)}
        />
      )}

      {/* Konten tab */}
      <div className="mt-2 overflow-hidden rounded-2xl mx-4 bg-canvas shadow-sm">
        {tab === 'ringkasan' && (
          <div className="divide-y divide-line">
            <SummaryFilterRow period={period} onPeriod={(v) => setParam('period', v)} />
            {loadingSummary ? (
              <div className="space-y-3 p-4">
                {[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded bg-line" />)}
              </div>
            ) : summary ? (
              <div className="p-4 space-y-3 text-sm">
                <SummaryRow label="Total Masuk" value={formatRupiah(summary.total_in)} positive />
                <SummaryRow label="Total Keluar" value={formatRupiah(summary.total_out)} />
                <SummaryRow label="Pemasukan Seumur Hidup (DP)" value={formatRupiah(summary.total_earned)} />
                <SummaryRow label="Bulan Ini" value={formatRupiah(summary.this_month_earned)} />
                {summary.cash_commission_owed > 0 && (
                  <SummaryRow label="Tagihan Komisi Tunai Belum Lunas" value={formatRupiah(summary.cash_commission_owed)} danger />
                )}
                <SummaryRow label="Order Selesai" value={`${summary.completed_orders} order`} />
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => setParam('tab', 'masuk')}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-link-dark hover:bg-surface"
            >
              Lihat Dana Masuk <ArrowRight size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setParam('tab', 'keluar')}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-danger hover:bg-surface"
            >
              Lihat Dana Keluar <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {tab === 'masuk' && (
          <TransactionList
            fetchFn={getLedgerInRequest}
            params={listParams}
            onDetail={setDetailId}
            refreshKey={ledgerRefreshKey}
          />
        )}

        {tab === 'keluar' && (
          <TransactionList
            fetchFn={getLedgerOutRequest}
            params={listParams}
            onDetail={setDetailId}
            refreshKey={ledgerRefreshKey}
          />
        )}
      </div>

      {/* Drawer detail transaksi */}
      {detailId !== null && (
        <EntryDetailDrawer
          key={`${detailId}-${ledgerRefreshKey}`}
          id={detailId}
          onClose={() => setDetailId(null)}
        />
      )}

      {/* Modal Tarik Saldo */}
      {wdOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center">
          <div className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-canvas p-6 shadow-float md:mx-auto md:max-w-sm md:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-bold text-ink-900">Tarik Saldo</p>
              <button
                type="button"
                onClick={() => setWdOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface"
                aria-label="Tutup"
              >
                <X size={16} strokeWidth={2} />
              </button>
            </div>

            {loadingAccounts ? (
              <div className="flex justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
              </div>
            ) : (
              <>
                <div className="mb-4 rounded-2xl bg-surface p-4">
                  <p className="text-xs text-ink-500">Saldo yang dapat ditarik</p>
                  <p className="text-xl font-extrabold tabular-nums text-ink-900">
                    {formatRupiah(wdSummary?.withdrawable_balance ?? 0)}
                  </p>
                  <p className="text-xs text-ink-400">
                    Minimal penarikan {formatRupiah(wdSummary?.minimum_withdrawal ?? 50000)}
                  </p>
                </div>

                {accounts.length === 0 ? (
                  <div className="mb-4 rounded-2xl bg-link-light p-4 text-sm text-link-dark">
                    Belum ada rekening tersimpan.{' '}
                    <button
                      type="button"
                      onClick={() => { setWdOpen(false); setAcctOpen(true); }}
                      className="font-semibold underline"
                    >
                      Tambah rekening
                    </button>
                  </div>
                ) : (
                  <div className="mb-4">
                    <label className="mb-1.5 block text-sm font-semibold text-ink-700">Rekening tujuan</label>
                    <div className="flex flex-col gap-2">
                      {accounts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setWdAccountId(String(a.id))}
                          className={`flex items-center gap-3 rounded-btn p-3 text-left transition-all ${
                            wdAccountId === String(a.id) ? 'bg-link-light ring-2 ring-link' : 'bg-surface hover:bg-line'
                          }`}
                        >
                          <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${wdAccountId === String(a.id) ? 'border-link bg-link' : 'border-ink-300'}`} />
                          <span>
                            <span className="block text-sm font-bold text-ink-900">
                              {a.channel_code} ****{a.account_number_last4}
                            </span>
                            <span className="text-xs text-ink-500">{a.account_holder_name}</span>
                          </span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => { setWdOpen(false); setAcctOpen(true); }}
                        className="flex h-10 items-center justify-center gap-2 rounded-btn border border-dashed border-line text-sm font-semibold text-ink-500 hover:bg-surface"
                      >
                        <Plus size={15} strokeWidth={2} /> Tambah rekening
                      </button>
                    </div>
                  </div>
                )}

                <div className="mb-4">
                  <label className="mb-1.5 block text-sm font-semibold text-ink-700">Nominal penarikan</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder={`Min. ${formatRupiah(wdSummary?.minimum_withdrawal ?? 50000)}`}
                    value={wdAmount}
                    onChange={(e) => setWdAmount(e.target.value.replace(/\D/g, ''))}
                    className="h-12 w-full rounded-btn bg-surface px-4 text-base font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-link"
                  />
                  <button
                    type="button"
                    onClick={() => setWdAmount(String(wdSummary?.withdrawable_balance ?? 0))}
                    className="mt-1 text-xs font-semibold text-link hover:underline"
                  >
                    Tarik semua
                  </button>
                </div>

                <div className="mb-4">
                  <label className="mb-1.5 block text-sm font-semibold text-ink-700">Konfirmasi password</label>
                  <input
                    type="password"
                    value={wdPassword}
                    onChange={(e) => setWdPassword(e.target.value)}
                    placeholder="Password akun kamu"
                    className="h-12 w-full rounded-btn bg-surface px-4 text-base focus:outline-none focus:ring-2 focus:ring-link"
                  />
                </div>

                {wdError && (
                  <p className="mb-3 rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">{wdError}</p>
                )}

                <button
                  type="button"
                  onClick={handleWithdraw}
                  disabled={wdSubmitting || !wdAccountId}
                  className="h-12 w-full rounded-btn bg-brand text-base font-bold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
                >
                  {wdSubmitting ? 'Memproses...' : 'Konfirmasi Penarikan'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah Rekening */}
      {acctOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center">
          <div className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl bg-canvas p-6 shadow-float md:mx-auto md:max-w-sm md:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-bold text-ink-900">Tambah Rekening</p>
              <button
                type="button"
                onClick={() => setAcctOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface"
                aria-label="Tutup"
              >
                <X size={16} strokeWidth={2} />
              </button>
            </div>

            <div className="mb-4">
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">Bank / E-wallet</label>
              <select
                value={acctChannel}
                onChange={(e) => setAcctChannel(e.target.value)}
                className="h-12 w-full rounded-btn bg-surface px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link"
              >
                <option value="">Pilih bank atau e-wallet</option>
                {channels.filter((c) => c.category === 'bank').length > 0 && (
                  <optgroup label="Bank">
                    {channels.filter((c) => c.category === 'bank').map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </optgroup>
                )}
                {channels.filter((c) => c.category === 'ewallet').length > 0 && (
                  <optgroup label="E-Wallet">
                    {channels.filter((c) => c.category === 'ewallet').map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="mb-4">
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">Nomor rekening / nomor HP</label>
              <input
                type="text"
                inputMode="numeric"
                value={acctNumber}
                onChange={(e) => setAcctNumber(e.target.value)}
                placeholder="Contoh: 1234567890"
                className="h-12 w-full rounded-btn bg-surface px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link"
              />
            </div>

            <div className="mb-4">
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">Nama pemilik rekening</label>
              <input
                type="text"
                value={acctHolder}
                onChange={(e) => setAcctHolder(e.target.value)}
                placeholder="Sesuai nama di bank"
                className="h-12 w-full rounded-btn bg-surface px-4 text-base text-ink-900 focus:outline-none focus:ring-2 focus:ring-link"
              />
            </div>

            <div className="mb-4">
              <label className="mb-1.5 block text-sm font-semibold text-ink-700">Konfirmasi password</label>
              <input
                type="password"
                value={acctPassword}
                onChange={(e) => setAcctPassword(e.target.value)}
                placeholder="Password akun kamu"
                className="h-12 w-full rounded-btn bg-surface px-4 text-base focus:outline-none focus:ring-2 focus:ring-link"
              />
            </div>

            {acctError && (
              <p className="mb-3 rounded-btn bg-brand-light px-3 py-2 text-sm text-danger">{acctError}</p>
            )}

            <button
              type="button"
              onClick={handleAddAccount}
              disabled={acctSubmitting}
              className="h-12 w-full rounded-btn bg-brand text-base font-bold text-white hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50"
            >
              {acctSubmitting ? 'Menyimpan...' : 'Simpan Rekening'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryFilterRow({ period, onPeriod }) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto px-4 py-2">
      {PERIOD_OPTS.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onPeriod(opt.key)}
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
            period === opt.key ? 'bg-brand text-white' : 'bg-surface text-ink-500 hover:bg-line'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function SummaryRow({ label, value, positive, danger }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-ink-500">{label}</span>
      <span className={`font-semibold tabular-nums ${positive ? 'text-success' : danger ? 'text-danger' : 'text-ink-900'}`}>
        {value}
      </span>
    </div>
  );
}
