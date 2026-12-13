import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import StarDisplay from './StarDisplay';
import StarPicker from './StarPicker';
import { formatWibDateTime } from '../../../lib/format';

/**
 * Kartu ulasan reusable — dipakai di sisi Customer (riwayat) dan sisi Mitra (daftar).
 *
 * Props:
 *  review        — objek ulasan
 *  showAuthor    — tampilkan nama Customer (untuk sisi Mitra)
 *  showService   — tampilkan nama layanan
 *  canEdit       — tampilkan tombol edit/hapus (Customer)
 *  onEdit        — callback (review) => void, terima objek ulasan yang sudah diedit
 *  onDelete      — callback () => void
 *  replySlot     — node JSX untuk slot balasan Mitra (bisa kosong)
 */
export default function ReviewCard({
  review,
  showAuthor = false,
  showService = false,
  canEdit = false,
  onEdit,
  onDelete,
  replySlot,
}) {
  const [editing, setEditing] = useState(false);
  const [editRating, setEditRating] = useState(review.rating);
  const [editComment, setEditComment] = useState(review.comment ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    if (!editRating) { setError('Bintang wajib dipilih.'); return; }
    setSaving(true);
    setError('');
    try {
      await onEdit?.({ rating: editRating, comment: editComment.trim() || null });
      setEditing(false);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal menyimpan ulasan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-canvas p-4 shadow-sm">
      {/* Header */}
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          {showAuthor && (
            <p className="text-sm font-semibold text-ink-900">{review.author_name ?? 'Pelanggan QIW'}</p>
          )}
          {showService && review.service_title && (
            <p className="truncate text-xs text-ink-500">{review.service_title}</p>
          )}
          <div className="mt-1 flex items-center gap-2">
            <StarDisplay value={review.rating} size={14} />
            <span className="text-xs text-ink-400">{formatWibDateTime(review.created_at)}</span>
            {review.edited_at && (
              <span className="text-xs text-ink-400 italic">(diedit)</span>
            )}
          </div>
        </div>

        {canEdit && !editing && (
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => { setEditing(true); setEditRating(review.rating); setEditComment(review.comment ?? ''); setError(''); }}
              className="flex h-8 w-8 items-center justify-center rounded-btn text-ink-500 hover:bg-surface hover:text-link-dark"
              aria-label="Edit ulasan"
            >
              <Pencil size={15} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => onDelete?.()}
              className="flex h-8 w-8 items-center justify-center rounded-btn text-ink-500 hover:bg-brand-light hover:text-danger"
              aria-label="Hapus ulasan"
            >
              <Trash2 size={15} strokeWidth={1.75} />
            </button>
          </div>
        )}
      </div>

      {/* Konten ulasan */}
      {editing ? (
        <div className="mt-2 flex flex-col gap-3">
          <StarPicker value={editRating} onChange={setEditRating} />
          <textarea
            value={editComment}
            onChange={(e) => setEditComment(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Ceritakan pengalamanmu (opsional)..."
            className="w-full rounded-btn bg-surface px-3 py-2 text-sm text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-link"
          />
          {error && <p className="text-xs text-danger">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={saving}
              className="h-9 flex-1 rounded-btn bg-surface text-sm font-semibold text-ink-700 hover:bg-line disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !editRating}
              className="h-9 flex-1 rounded-btn bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      ) : (
        review.comment && (
          <p className="mt-1 text-sm leading-relaxed text-ink-700">{review.comment}</p>
        )
      )}

      {/* Balasan Mitra */}
      {!editing && replySlot && (
        <div className="mt-3 border-t border-line pt-3">
          {replySlot}
        </div>
      )}
    </div>
  );
}
