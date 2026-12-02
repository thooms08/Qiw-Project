import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

/**
 * Lightbox layar penuh untuk foto chat.
 */
export default function Lightbox({ imageUrl, onClose }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [imageUrl, onClose]);

  return (
    <AnimatePresence>
      {imageUrl && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/90 p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau gambar"
        >
          <button
            type="button"
            aria-label="Tutup pratinjau"
            onClick={onClose}
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 active:scale-95"
          >
            <X size={22} strokeWidth={2} aria-hidden="true" />
          </button>

          {failed ? (
            <p className="text-sm font-medium text-white">
              Gambar gagal dimuat. Tautan mungkin kedaluwarsa, muat ulang halaman.
            </p>
          ) : (
            <motion.img
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              src={imageUrl}
              alt="Pratinjau gambar chat"
              onError={() => setFailed(true)}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-full rounded-2xl object-contain"
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
