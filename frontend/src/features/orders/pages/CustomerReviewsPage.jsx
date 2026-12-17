import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import {
  deleteReviewRequest,
  getMyReviewsRequest,
  getPendingReviewsRequest,
  updateReviewRequest,
} from '../api';
import ReviewCard from '../components/ReviewCard';
import { formatWibDateTime } from '../../../lib/format';

// ─── Tab ──────────────────────────────────────────────────────────────────────

const TABS = [
  { key: 'pending', label: 'Belum Diulas' },
  { key: 'mine',    label: 'Ulasan Saya' },
];

// ─── Filter bar ───────────────────────────────────────────────────────────────

function FilterBar({ rating, onRating, sort, onSort, q, onQ }) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2">
      {/* Filter bintang */}
      <div className="flex items-center gap-1 overflow-x-auto">
        {[0, 5, 4, 3, 2, 1].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onRating(s)}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              rating === s
                ? 'bg-accent text-white'
                : 'bg-surface text-ink-500 hover:bg-line'
            }`}
          >
            {s === 0 ? 'Semua' : (
              <>
                {s}
                <Star size={11} strokeWidth={2} className={rating === s ? 'fill-white text-white' : 'fill-accent text-accent'} />
              </>
            )}
          </button>
        ))}
      </div>

      {/* Urutan */}
      <select
        value={sort}
        onChange={(e) => onSort(e.target.value)}
        className="h-8 rounded-btn border border-line bg-canvas px-2 text-xs text-ink-700 focus:outline-none focus:ring-2 focus:ring-link-soft"
      >
        <option value="latest">Terbaru</option>
        <option value="oldest">Terlama</option>
      </select>

      {/* Pencarian */}
      <form
        onSubmit={(e) => { e.preventDefault(); onQ(new FormData(e.target).get('q')); }}
        className="flex items-center gap-1"
      >
        <input
          name="q"
          defaultValue={q}
          placeholder="Cari layanan..."
          className="h-8 w-36 rounded-btn border border-line bg-canvas px-2 text-xs placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link-soft"
        />
        <button type="submit" className="h-8 rounded-btn bg-surface px-2 text-xs font-semibold text-ink-700 hover:bg-line">
          Cari
        </button>
      </form>
    </div>
  );
}

// ─── Halaman Utama ────────────────────────────────────────────────────────────

export default function CustomerReviewsPage() {
  const [sp, setSp] = useSearchParams();
  const tab    = sp.get('tab')    || 'pending';
  const rating = Number(sp.get('rating') || 0);
  const sort   = sp.get('sort')   || 'latest';
  const q      = sp.get('q')      || '';

  const setParam = (key, value) => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, String(value)); else next.delete(key);
      return next;
    });
  };

  // ── Tab: Belum Diulas ──────────────────────────────────────────────────────
  const [pending, setPending]           = useState([]);
  const [pendingPage, setPendingPage]   = useState(1);
  const [pendingLast, setPendingLast]   = useState(1);
  const [pendingLoading, setPendingLoading] = useState(false);

  const loadPending = useCallback((pg = 1) => {
    setPendingLoading(true);
    getPendingReviewsRequest(pg)
      .then((res) => {
        setPending((prev) => pg === 1 ? res.data : [...prev, ...res.data]);
        setPendingPage(pg);
        setPendingLast(res.meta.last_page);
      })
      .catch(() => {})
      .finally(() => setPendingLoading(false));
  }, []);

  // ── Tab: Ulasan Saya ───────────────────────────────────────────────────────
  const [reviews, setReviews]         = useState([]);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsLast, setReviewsLast] = useState(1);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [toast, setToast]             = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const loadReviews = useCallback((pg = 1) => {
    setReviewsLoading(true);
    getMyReviewsRequest({ rating: rating || undefined, sort, q: q || undefined, page: pg, per_page: 15 })
      .then((res) => {
        setReviews((prev) => pg === 1 ? res.data : [...prev, ...res.data]);
        setReviewsPage(pg);
        setReviewsLast(res.meta.last_page);
      })
      .catch(() => {})
      .finally(() => setReviewsLoading(false));
  }, [rating, sort, q]);

  useEffect(() => {
    if (tab === 'pending') loadPending(1);
    else loadReviews(1);
  }, [tab, loadPending, loadReviews]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleEdit = async (review, payload) => {
    await updateReviewRequest(review.id, payload);
    showToast('Ulasan diperbarui.');
    loadReviews(1);
  };

  const handleDelete = async (id) => {
    await deleteReviewRequest(id);
    setDeleteConfirmId(null);
    showToast('Ulasan dihapus.');
    loadReviews(1);
  };

  return (
    <div className="mx-auto max-w-2xl pb-28 pt-2">
      <h1 className="px-4 py-4 text-xl font-extrabold tracking-tight text-ink-900">Ulasan</h1>

      {/* Tab */}
      <div className="flex gap-1 border-b border-line px-4">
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

      {/* ─── Belum Diulas ─────────────────────────────────────────────────── */}
      {tab === 'pending' && (
        <div className="mt-3 flex flex-col gap-3 px-4">
          {pendingLoading && pending.length === 0 ? (
            <SkeletonList />
          ) : pending.length === 0 ? (
            <EmptyState
              title="Semua pesanan sudah diulas"
              desc="Selesaikan pesanan untuk memberikan ulasan kepada Mitra."
            />
          ) : (
            pending.map((item) => (
              <div key={item.order_code} className="rounded-2xl bg-canvas p-4 shadow-sm">
                <p className="text-sm font-bold text-ink-900">{item.service_title}</p>
                <p className="mt-0.5 text-xs text-ink-500">{item.partner_name}</p>
                <p className="mt-0.5 text-xs text-ink-400">{formatWibDateTime(item.completed_at)}</p>
                <Link
                  to={`/beranda/pesanan/${item.order_code}`}
                  className="mt-3 flex h-9 items-center justify-center rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover"
                >
                  Beri Ulasan
                </Link>
              </div>
            ))
          )}
          {pendingPage < pendingLast && !pendingLoading && (
            <button
              type="button"
              onClick={() => loadPending(pendingPage + 1)}
              className="h-10 w-full rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
            >
              Muat lebih banyak
            </button>
          )}
        </div>
      )}

      {/* ─── Ulasan Saya ──────────────────────────────────────────────────── */}
      {tab === 'mine' && (
        <>
          <FilterBar
            rating={rating}
            onRating={(v) => setParam('rating', v)}
            sort={sort}
            onSort={(v) => setParam('sort', v)}
            q={q}
            onQ={(v) => setParam('q', v)}
          />

          <div className="mt-2 flex flex-col gap-3 px-4">
            {reviewsLoading && reviews.length === 0 ? (
              <SkeletonList />
            ) : reviews.length === 0 ? (
              <EmptyState
                title="Belum ada ulasan"
                desc="Ulasan kamu setelah pesanan selesai akan muncul di sini."
              />
            ) : (
              reviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  showService
                  canEdit
                  onEdit={(payload) => handleEdit(review, payload)}
                  onDelete={() => setDeleteConfirmId(review.id)}
                  replySlot={
                    review.reply ? (
                      <div className="rounded-btn bg-surface p-3">
                        <p className="text-xs font-semibold text-ink-500">Balasan Mitra</p>
                        <p className="mt-1 text-sm text-ink-700">{review.reply.reply}</p>
                        {review.reply.edited_at && (
                          <p className="mt-0.5 text-xs text-ink-400 italic">
                            (diedit {formatWibDateTime(review.reply.edited_at)})
                          </p>
                        )}
                      </div>
                    ) : null
                  }
                />
              ))
            )}

            {reviewsPage < reviewsLast && !reviewsLoading && (
              <button
                type="button"
                onClick={() => loadReviews(reviewsPage + 1)}
                className="h-10 w-full rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
              >
                Muat lebih banyak
              </button>
            )}
          </div>
        </>
      )}

      {/* Dialog konfirmasi hapus */}
      {deleteConfirmId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-ink-900/50 md:items-center"
          onClick={() => setDeleteConfirmId(null)}
        >
          <div
            className="w-full rounded-t-3xl bg-canvas p-6 shadow-float md:mx-auto md:max-w-sm md:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-2 text-lg font-bold text-ink-900">Hapus ulasan?</p>
            <p className="mb-5 text-sm text-ink-500">Ulasan yang dihapus tidak dapat dipulihkan dan tidak akan dihitung dalam rating Mitra.</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="h-11 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deleteConfirmId)}
                className="h-11 flex-1 rounded-btn bg-danger text-sm font-semibold text-white hover:bg-danger/90"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink-900 px-5 py-3 text-sm font-medium text-white shadow-float">
          {toast}
        </div>
      )}
    </div>
  );
}

function SkeletonList() {
  return (
    <div className="flex flex-col gap-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
      ))}
    </div>
  );
}

function EmptyState({ title, desc }) {
  return (
    <div className="flex flex-col items-center gap-2 py-14 text-center">
      <Star size={36} strokeWidth={1.25} className="text-ink-200" aria-hidden="true" />
      <p className="text-sm font-semibold text-ink-700">{title}</p>
      <p className="text-xs text-ink-500">{desc}</p>
    </div>
  );
}
