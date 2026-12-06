import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, Loader2, Trash2, User } from 'lucide-react';
import { deletePhotoRequest, uploadPhotoRequest } from '../api';

const MAX_SIZE = 2 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Komponen unggah foto profil.
 * - Pratinjau sebelum kirim
 * - Progres upload
 * - Tombol hapus (Customer saja)
 * - Mitra tidak bisa hapus, hanya ganti
 */
export default function PhotoUpload({ photoUrl, displayName, isPartner, onSuccess }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const initials = (displayName ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  const handlePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED.includes(file.type)) {
      setError('Foto harus berformat JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAX_SIZE) {
      setError('Ukuran foto maksimal 2 MB.');
      return;
    }
    setError('');
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
  };

  const handleUpload = async () => {
    if (!preview) return;
    setUploading(true);
    setProgress(0);
    try {
      const result = await uploadPhotoRequest(preview.file, setProgress);
      URL.revokeObjectURL(preview.url);
      setPreview(null);
      onSuccess?.(result.photo_url);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Hapus foto profil? Akan diganti dengan inisial nama.')) return;
    setDeleting(true);
    try {
      await deletePhotoRequest();
      onSuccess?.(null);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Gagal menghapus foto.');
    } finally {
      setDeleting(false);
    }
  };

  const cancelPreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
    setError('');
  };

  const currentSrc = preview?.url ?? photoUrl;

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Avatar */}
      <div className="relative">
        <div className="h-24 w-24 overflow-hidden rounded-full bg-link-light">
          {currentSrc ? (
            <img
              src={currentSrc}
              alt={displayName}
              className="h-full w-full object-cover"
              onError={(e) => { e.target.style.display = 'none'; }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-link-dark">
              {initials || <User size={36} strokeWidth={1.5} className="text-link" />}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white shadow-sm transition-all hover:bg-brand-hover active:scale-90 disabled:opacity-50"
          aria-label="Ganti foto profil"
        >
          <Camera size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {/* Progres */}
      {uploading && (
        <div className="flex w-full max-w-xs flex-col items-center gap-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
            <motion.div
              className="h-full rounded-full bg-brand"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.2 }}
            />
          </div>
          <p className="text-xs text-ink-500">Mengunggah {progress}%...</p>
        </div>
      )}

      {/* Pratinjau / konfirmasi */}
      {preview && !uploading && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleUpload}
            className="h-9 rounded-btn bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover active:scale-95"
          >
            Simpan foto ini
          </button>
          <button
            type="button"
            onClick={cancelPreview}
            className="h-9 rounded-btn bg-surface px-4 text-sm font-semibold text-ink-700 hover:bg-line active:scale-95"
          >
            Batal
          </button>
        </div>
      )}

      {/* Panduan + tombol hapus */}
      {!preview && (
        <div className="flex flex-col items-center gap-1">
          <p className="text-xs text-ink-500">JPG, PNG, WebP - maks. 2 MB</p>
          {isPartner && (
            <p className="text-xs text-ink-500">Gunakan foto wajah yang jelas.</p>
          )}
          {!isPartner && photoUrl && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="mt-1 flex items-center gap-1 text-xs font-semibold text-danger hover:underline disabled:opacity-50"
            >
              <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
              {deleting ? 'Menghapus...' : 'Hapus foto'}
            </button>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handlePick}
        aria-label="Pilih foto profil"
      />
    </div>
  );
}
