import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessageSquare, Pencil, Star, Trash2 } from 'lucide-react';
import {
  deleteReplyRequest,
  getPartnerReviewSummaryRequest,
  getPartnerReviewsRequest,
  replyReviewRequest,
  updateReplyRequest,
} from '../api';
import ReviewCard from '../components/ReviewCard';
import StarDisplay from '../components/StarDisplay';
import { formatWibDateTime } from '../../../lib/format';

// ─── Ringkasan rating ─────────────────────────────────────────────────────────

function RatingSummary({ summary }) {
  if (!summary) return <div className="h-28 animate-pulse rounded-2xl bg-surface" />;

  const { avg, total, distribution = {} } = summary;

  if (!total) {
    return (
      <div className="rounded-2xl bg-canvas p-5 shadow-sm text-center">
        <p className="text-sm font-semibold text-ink-500">Belum ada ulasan</p>
        <p className="mt-1 text-xs text-ink-400">Ulasan dari Customer akan muncul di sini.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-canvas p-5 shadow-sm">
      <div className="flex items-start gap-5">
        {/* Angka besar */}
        <div className="shrink-0 text-center">
          <p className="text-5xl font-extrabold tabular-nums text-ink-900">
            {Number(avg).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </p>
          <StarDisplay value={avg} size={18} className="mt-1 justify-center" />
          <p className="mt-1 text-xs text-ink-500">{total} ulasan</p>
        </div>

        {/* Sebaran bintang */}
        <div className="flex-1 space-y-1.5">
          {[5, 4, 3, 2, 1].map((s) => {
            const count = distribution[s] ?? 0;
            const pct   = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={s} className="flex items-center gap-2 text-xs">
                <span className="w-3 shrink-0 text-right tabular-nums text-ink-700">{s}</span>
                <Star size={11} strokeWidth={2} className="shrink-0 fill-accent text-accent" aria-hidden="true" />
                <div className="flex-1 overflow-hidden rounded-full bg-line h-2">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 tabular-nums text-ink-400">{count}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Slot balasan Mitra ───────────────────────────────────────────────────────

function ReplySlot({ review, onReplyChange }) {
  const [mode, setMode]       = useState('view'); // view | compose | editing
  const [text, setText]       = useState('');
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');

  const reply = review.reply;

  const handleSubmit = async () => {
    if (!text.trim()) { setError('Balasan tidak boleh kosong.'); return; }
    setSaving(true); setError('');
    try {
      await replyReviewRequest(review.id, text.trim());
      setMode('view'); setText('');
      onReplyChange?.();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal mengirim balasan.');
    } finally { setSaving(false); }
  };

  const handleUpdate = async () => {
    if (!text.trim()) { setError('Balasan tidak boleh kosong.'); return; }
    setSaving(true); setError('');
    try {
      await updateReplyRequest(reply.id, text.trim());
      setMode('view'); setText('');
      onReplyChange?.();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal memperbarui balasan.');
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await deleteReplyRequest(reply.id);
      setMode('view');
      onReplyChange?.();
    } catch { /* silent */ }
    finally { setSaving(false); }
  };

  // Sudah ada balasan
  if (reply && mode === 'view') {
    return (
      <div className="rounded-btn bg-link-light p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold text-link-dark">Balasanmu</p>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => { setMode('editing'); setText(reply.reply); setError(''); }}
              className="flex h-7 w-7 items-center justify-center rounded text-ink-500 hover:bg-link hover:text-white"
              aria-label="Edit balasan"
            >
              <Pencil size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              className="flex h-7 w-7 items-center justify-center rounded text-ink-500 hover:bg-danger hover:text-white disabled:opacity-50"
              aria-label="Hapus balasan"
            >
              <Trash2 size={13} strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm text-ink-700">{reply.reply}</p>
        {reply.edited_at && (
          <p className="mt-0.5 text-xs text-ink-400 italic">(diedit {formatWibDateTime(reply.edited_at)})</p>
        )}
      </div>
    );
  }

  // Form balas / edit balasan
  if (mode === 'compose' || mode === 'editing') {
    return (
      <div className="flex flex-col gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Tulis balasanmu..."
          autoFocus
          className="w-full rounded-btn bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link"
        />
        {error && <p className="text-xs text-danger">{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => { setMode('view'); setText(''); setError(''); }}
            disabled={saving}
            className="h-9 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={mode === 'editing' ? handleUpdate : handleSubmit}
            disabled={saving || !text.trim()}
            className="h-9 flex-1 rounded-btn bg-link text-sm font-semibold text-white hover:bg-link-hover disabled:opacity-50"
          >
            {saving ? 'Mengirim...' : mode === 'editing' ? 'Perbarui' : 'Kirim'}
          </button>
        </div>
      </div>
    );
  }

  // Belum ada balasan
  return (
    <button
      type="button"
      onClick={() => { setMode('compose'); setText(''); setError(''); }}
      className="flex h-9 w-full items-center justify-center gap-1.5 rounded-btn bg-link-light text-sm font-semibold text-link-dark hover:bg-link/10"
    >
      <MessageSquare size={15} strokeWidth={1.75} aria-hidden="true" />
      Balas Ulasan
    </button>
  );
}

// ─── Halaman Utama ────────────────────────────────────────────────────────────

export default function PartnerReviewsPage() {
  const [sp, setSp] = useSearchParams();
  const rating     = Number(sp.get('rating')    || 0);
  const sort       = sp.get('sort')     || 'latest';
  const q          = sp.get('q')        || '';
  const unreplied  = sp.get('unreplied') === '1';

  const setParam = (key, value) => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, String(value)); else next.delete(key);
      return next;
    });
  };

  const [summary, setSummary]     = useState(null);
  const [reviews, setReviews]     = useState([]);
  const [page, setPage]           = useState(1);
  const [lastPage, setLastPage]   = useState(1);
  const [loading, setLoading]     = useState(false);
  const [toast, setToast]         = useState('');

  const loadSummary = useCallback(() => {
    getPartnerReviewSummaryRequest().then(setSummary).catch(() => {});
  }, []);

  const loadReviews = useCallback((pg = 1) => {
    setLoading(true);
    getPartnerReviewsRequest({
      rating:    rating || undefined,
      sort,
      q:         q || undefined,
      unreplied: unreplied || undefined,
      page:      pg,
      per_page:  15,
    })
      .then((res) => {
        setReviews((prev) => pg === 1 ? res.data : [...prev, ...res.data]);
        setPage(pg);
        setLastPage(res.meta.last_page);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [rating, sort, q, unreplied]);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { loadReviews(1); }, [loadReviews]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 4000); };

  const handleReplyChange = () => {
    loadSummary();
    loadReviews(1);
    showToast('Balasan diperbarui.');
  };

  return (
    <div className="mx-auto max-w-2xl pb-28 pt-2">
      <h1 className="px-4 py-4 text-xl font-extrabold tracking-tight text-ink-900">Ulasan</h1>

      {/* Ringkasan */}
      <div className="px-4">
        <RatingSummary summary={summary} />
      </div>

      {/* Filter */}
      <div className="mt-4 flex flex-wrap items-center gap-2 px-4 py-1">
        {/* Bintang */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {[0, 5, 4, 3, 2, 1].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setParam('rating', s)}
              className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                rating === s ? 'bg-accent text-white' : 'bg-surface text-ink-500 hover:bg-line'
              }`}
            >
              {s === 0 ? 'Semua' : <>{s}<Star size={11} strokeWidth={2} className={rating === s ? 'fill-white text-white' : 'fill-accent text-accent'} /></>}
            </button>
          ))}
        </div>

        {/* Urutan */}
        <select
          value={sort}
          onChange={(e) => setParam('sort', e.target.value)}
          className="h-8 rounded-btn border border-line bg-canvas px-2 text-xs text-ink-700 focus:outline-none"
        >
          <option value="latest">Terbaru</option>
          <option value="oldest">Terlama</option>
          <option value="highest">Rating tertinggi</option>
          <option value="lowest">Rating terendah</option>
        </select>

        {/* Toggle belum dibalas */}
        <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-btn border border-line bg-canvas px-2.5 text-xs font-semibold text-ink-700">
          <input
            type="checkbox"
            checked={unreplied}
            onChange={(e) => setParam('unreplied', e.target.checked ? '1' : '')}
            className="accent-brand"
          />
          Belum dibalas
          {summary?.unreplied_count > 0 && (
            <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-white">
              {summary.unreplied_count}
            </span>
          )}
        </label>

        {/* Pencarian */}
        <form
          onSubmit={(e) => { e.preventDefault(); setParam('q', new FormData(e.target).get('q')); }}
          className="flex items-center gap-1"
        >
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari nama / layanan..."
            className="h-8 w-36 rounded-btn border border-line bg-canvas px-2 text-xs placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link-soft"
          />
          <button type="submit" className="h-8 rounded-btn bg-surface px-2 text-xs font-semibold text-ink-700 hover:bg-line">
            Cari
          </button>
        </form>
      </div>

      {/* Daftar ulasan */}
      <div className="mt-3 flex flex-col gap-3 px-4">
        {loading && reviews.length === 0 ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-surface" />)}
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center">
            <Star size={36} strokeWidth={1.25} className="text-ink-200" aria-hidden="true" />
            <p className="text-sm font-semibold text-ink-700">Belum ada ulasan</p>
            <p className="text-xs text-ink-500">Ulasan dari Customer akan tampil di sini.</p>
          </div>
        ) : (
          reviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              showAuthor
              showService
              replySlot={
                <ReplySlot review={review} onReplyChange={handleReplyChange} />
              }
            />
          ))
        )}

        {page < lastPage && !loading && (
          <button
            type="button"
            onClick={() => loadReviews(page + 1)}
            className="h-10 w-full rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
          >
            Muat lebih banyak
          </button>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink-900 px-5 py-3 text-sm font-medium text-white shadow-float">
          {toast}
        </div>
      )}
    </div>
  );
}
