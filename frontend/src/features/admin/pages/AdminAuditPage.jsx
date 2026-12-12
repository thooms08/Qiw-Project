import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { getAdminAuditLogDetailRequest, getAdminAuditLogsRequest } from '../api';
import Alert from '../../../components/ui/Alert';
import Button from '../../../components/ui/Button';
import { formatWibDateTime } from '../../../lib/format';

export default function AdminAuditPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const adminId = searchParams.get('admin_id') || '';
  const action = searchParams.get('action') || '';
  const dateFrom = searchParams.get('date_from') || '';
  const dateTo = searchParams.get('date_to') || '';

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [admins, setAdmins] = useState([]);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminAuditLogsRequest({
      admin_id: adminId || undefined,
      action: action || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      page,
      per_page: 25,
    })
      .then((res) => {
        setResult(res);
        if (res.admins) setAdmins(res.admins);
      })
      .catch(() => setError('Gagal memuat jejak audit.'))
      .finally(() => setLoading(false));
  }, [adminId, action, dateFrom, dateTo, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [adminId, action, dateFrom, dateTo]);

  const setParam = (key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) { next.set(key, value); } else { next.delete(key); }
      return next;
    });
  };

  const openDetail = async (id) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      setDetail(await getAdminAuditLogDetailRequest(id));
    } catch {
      setDetailError('Gagal memuat detail jejak audit.');
    } finally {
      setDetailLoading(false);
    }
  };

  const ACTION_GROUP_OPTS = [
    { value: '', label: 'Semua tindakan' },
    { value: 'partner_registration', label: 'Pendaftaran Mitra' },
    { value: 'additional_proof', label: 'Bukti Tambahan' },
    { value: 'user', label: 'Kelola Pengguna' },
    { value: 'refund', label: 'Refund' },
    { value: 'setting', label: 'Pengaturan' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
          Jejak Audit
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Semua tindakan Admin yang mengubah data. Hanya-baca dan permanen.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-3">
        {admins.length > 0 && (
          <select
            value={adminId}
            onChange={(e) => setParam('admin_id', e.target.value)}
            className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
          >
            <option value="">Semua Admin</option>
            {admins.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        )}

        <select
          value={action}
          onChange={(e) => setParam('action', e.target.value)}
          className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
        >
          {ACTION_GROUP_OPTS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setParam('date_from', e.target.value)}
            className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
          />
          <span className="text-xs text-ink-500">s.d.</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setParam('date_to', e.target.value)}
            className="h-9 rounded-btn border border-line bg-canvas px-3 text-sm text-ink-700 focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : !result?.data?.length ? (
        <div className="rounded-2xl bg-canvas p-10 text-center text-sm text-ink-500 shadow-sm">
          Tidak ada entri jejak audit ditemukan.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-canvas shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-semibold text-ink-500">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">Tindakan</th>
                  <th className="px-4 py-3">Objek</th>
                  <th className="px-4 py-3">Alasan</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((log) => (
                  <tr key={log.id} className="hover:bg-surface">
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {formatWibDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink-900">{log.admin_name}</td>
                    <td className="px-4 py-3 text-ink-700">{log.action_label}</td>
                    <td className="px-4 py-3 text-ink-700">
                      {log.target_label && (
                        <span className="line-clamp-1">{log.target_label}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink-500">
                      {log.reason ? (
                        <span className="line-clamp-1 italic">{log.reason}</span>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        className="h-8 gap-1 px-2.5 text-xs"
                        onClick={() => openDetail(log.id)}
                      >
                        <Eye size={14} /> Lihat
                      </Button>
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

      {/* Drawer detail */}
      {selectedId !== null && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-ink-900/45 sm:items-center sm:p-4"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-canvas shadow-float sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Detail Jejak Audit</h2>
              <button type="button" onClick={() => setSelectedId(null)} className="text-xs font-semibold text-ink-500 hover:text-ink-900">Tutup</button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {detailLoading && <div className="h-32 animate-pulse rounded-2xl bg-surface" />}
              {detailError && <Alert variant="error">{detailError}</Alert>}
              {detail && (
                <div className="flex flex-col gap-4 text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs font-semibold text-ink-500">Admin</p>
                      <p className="font-semibold text-ink-900">{detail.admin_name}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-500">Waktu</p>
                      <p className="text-ink-700">{formatWibDateTime(detail.created_at)}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs font-semibold text-ink-500">Tindakan</p>
                      <p className="font-semibold text-ink-900">{detail.action_label}</p>
                      <p className="text-xs text-ink-400">{detail.action}</p>
                    </div>
                    {detail.target_label && (
                      <div className="col-span-2">
                        <p className="text-xs font-semibold text-ink-500">Objek</p>
                        <p className="text-ink-900">{detail.target_label}</p>
                      </div>
                    )}
                    {detail.reason && (
                      <div className="col-span-2">
                        <p className="text-xs font-semibold text-ink-500">Alasan</p>
                        <p className="mt-1 rounded-btn bg-brand-light p-2 text-sm text-danger">{detail.reason}</p>
                      </div>
                    )}
                  </div>

                  {(detail.old_values || detail.new_values) && (
                    <div className="rounded-btn bg-surface p-3">
                      <p className="mb-2 text-xs font-semibold text-ink-700">Perubahan Nilai</p>
                      <div className="grid grid-cols-2 gap-3">
                        {detail.old_values && (
                          <div>
                            <p className="text-xs text-ink-500">Sebelum</p>
                            <pre className="mt-1 overflow-auto rounded bg-brand-light p-2 text-xs text-danger">
                              {JSON.stringify(detail.old_values, null, 2)}
                            </pre>
                          </div>
                        )}
                        {detail.new_values && (
                          <div>
                            <p className="text-xs text-ink-500">Sesudah</p>
                            <pre className="mt-1 overflow-auto rounded bg-green-50 p-2 text-xs text-success">
                              {JSON.stringify(detail.new_values, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {detail.metadata && Object.keys(detail.metadata).length > 0 && (
                    <div>
                      <p className="mb-1 text-xs font-semibold text-ink-500">Metadata</p>
                      <pre className="overflow-auto rounded bg-surface p-2 text-xs text-ink-700">
                        {JSON.stringify(detail.metadata, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
