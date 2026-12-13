import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { getAdminWithdrawalsRequest } from '../api';
import AdminStatusBadge from '../components/AdminStatusBadge';
import Alert from '../../../components/ui/Alert';
import Button from '../../../components/ui/Button';
import { formatRupiah, formatWibDateTime } from '../../../lib/format';

const STATUS_TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'submitted', label: 'Diajukan' },
  { key: 'processing', label: 'Diproses' },
  { key: 'succeeded', label: 'Sukses' },
  { key: 'failed', label: 'Gagal' },
];

export default function AdminWithdrawalsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || 'all';
  const flagged = searchParams.get('flagged') || '';

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminWithdrawalsRequest({
      status,
      flagged: flagged || undefined,
      page,
      per_page: 20,
    })
      .then(setResult)
      .catch(() => setError('Gagal memuat daftar penarikan.'))
      .finally(() => setLoading(false));
  }, [status, flagged, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [status, flagged]);

  const setParam = (key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) { next.set(key, value); } else { next.delete(key); }
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Pantau Penarikan Saldo
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Pantau penarikan saldo Mitra dan rekening yang ditandai ketidakcocokan nama. Hanya-baca.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {result?.counts && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Diajukan', count: result.counts.submitted, cls: 'text-link-dark' },
            { label: 'Diproses', count: result.counts.processing, cls: 'text-link-dark' },
            { label: 'Sukses', count: result.counts.succeeded, cls: 'text-success' },
            { label: 'Gagal', count: result.counts.failed, cls: 'text-danger' },
            { label: 'Rekening ditandai', count: result.counts.flagged_accounts, cls: 'text-accent-dark' },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-canvas p-4 shadow-sm">
              <p className="text-xs font-semibold text-ink-500">{item.label}</p>
              <p className={`mt-1 text-2xl font-extrabold tabular-nums ${item.cls}`}>{item.count}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-surface p-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setParam('status', tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                status === tab.key
                  ? 'bg-canvas text-ink-900 shadow-sm'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={flagged === '1'}
            onChange={(e) => setParam('flagged', e.target.checked ? '1' : '')}
            className="accent-brand"
          />
          Hanya rekening ditandai
          <Flag size={13} className="text-danger" />
        </label>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : !result?.data?.length ? (
        <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
          Tidak ada penarikan ditemukan.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Mitra</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Pemegang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Dibuat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((w) => (
                  <tr key={w.id} className="hover:bg-surface">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-ink-900">
                          {w.reference_id}
                        </span>
                        {w.name_mismatch_flagged && (
                          <Flag
                            size={12}
                            className="shrink-0 text-danger"
                            aria-label="Nama rekening tidak cocok KTP"
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink-900">{w.partner_name ?? '-'}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink-900">
                      {formatRupiah(w.amount)}
                    </td>
                    <td className="px-4 py-3 text-ink-700">{w.channel_code}</td>
                    <td className="px-4 py-3 text-ink-700">
                      {w.account_holder_name}
                      {w.account_number_last4 && (
                        <span className="ml-1 text-xs text-ink-400">•••{w.account_number_last4}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge status={w.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {formatWibDateTime(w.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.meta && result.meta.last_page > 1 && (
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-ink-500 tabular-nums">
                Halaman {result.meta.current_page} dari {result.meta.last_page}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button>
                <Button variant="secondary" disabled={page >= result.meta.last_page} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
