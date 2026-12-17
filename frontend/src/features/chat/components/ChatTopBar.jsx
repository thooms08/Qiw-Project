import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { BadgeCheck, ChevronLeft, MessageCircle } from 'lucide-react';
import ChatAvatar from './ChatAvatar';

/**
 * Top bar ruang chat: identitas lawan bicara + tombol kembali.
 *
 * props:
 * - other : { name, photo, is_verified, type_name }
 * - backTo : path tujuan tombol kembali (default: -1)
 * - serviceSlug : slug layanan asal (customer side, tautan kembali ke detail)
 */
export default function ChatTopBar({ other, backTo, serviceSlug }) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-canvas/80 px-3 backdrop-blur-md">
      <motion.button
        type="button"
        whileTap={{ scale: 0.9 }}
        aria-label="Kembali"
        onClick={() => (backTo ? navigate(backTo) : window.history.back())}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 transition-colors hover:bg-line"
      >
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
      </motion.button>

      <ChatAvatar name={other?.name} photo={other?.photo} size={40} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-base font-bold text-ink-900">{other?.name ?? 'Lawan bicara'}</p>
          {other?.is_verified && (
            <BadgeCheck size={16} strokeWidth={2} className="shrink-0 text-link" aria-label="Mitra terverifikasi" />
          )}
        </div>
        <p className="truncate text-xs text-ink-500">
          {other?.type_name ?? 'Percakapan QIW'}
        </p>
      </div>

      {serviceSlug && (
        <button
          type="button"
          onClick={() => navigate(`/beranda/katalog/${serviceSlug}`)}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-link-light px-3 text-xs font-semibold text-link-dark transition-colors hover:bg-link-soft active:scale-95"
        >
          <MessageCircle size={14} strokeWidth={2} aria-hidden="true" />
          Layanan
        </button>
      )}
    </header>
  );
}
