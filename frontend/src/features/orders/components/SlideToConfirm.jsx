import { useRef, useState } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { CheckCircle, ChevronRight } from 'lucide-react';

/**
 * Komponen geser untuk konfirmasi (seperti aplikasi ojek online).
 * onConfirm() dipanggil saat ambang tercapai.
 * Mendukung layar sentuh, mouse, dan keyboard (Space/Enter).
 */
export default function SlideToConfirm({ label = 'Geser untuk selesai', onConfirm, disabled = false }) {
  const trackRef = useRef(null);
  const [confirmed, setConfirmed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const x = useMotionValue(0);

  const THUMB = 56; // lebar tombol geser (px)
  const THRESHOLD = 0.75; // 75% track width

  const getTrackWidth = () => (trackRef.current?.offsetWidth ?? 300) - THUMB;

  const bgOpacity = useTransform(x, [0, getTrackWidth()], [0, 1]);

  const handleDragEnd = () => {
    setDragging(false);
    const progress = x.get() / getTrackWidth();
    if (progress >= THRESHOLD) {
      setConfirmed(true);
      onConfirm?.();
    } else {
      // Kembali ke awal
      x.set(0);
    }
  };

  const handleKeyDown = (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !disabled && !confirmed) {
      setConfirmed(true);
      onConfirm?.();
    }
  };

  if (confirmed) {
    return (
      <div className="flex h-14 items-center justify-center gap-2 rounded-full bg-success text-white">
        <CheckCircle size={20} strokeWidth={2} aria-hidden="true" />
        <span className="text-base font-bold">Terkonfirmasi</span>
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      className="relative flex h-14 items-center overflow-hidden rounded-full bg-surface"
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      onKeyDown={handleKeyDown}
    >
      {/* Background progres */}
      <motion.div
        className="absolute inset-0 rounded-full bg-success"
        style={{ opacity: bgOpacity }}
      />

      {/* Label */}
      <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-semibold text-ink-500">
        {label}
      </p>

      {/* Tombol geser */}
      {!disabled && (
        <motion.button
          type="button"
          drag="x"
          dragConstraints={{ left: 0, right: getTrackWidth() }}
          dragElastic={0}
          dragMomentum={false}
          style={{ x }}
          onDragStart={() => setDragging(true)}
          onDragEnd={handleDragEnd}
          aria-hidden="true"
          className="relative z-10 flex h-14 w-14 cursor-grab items-center justify-center rounded-full bg-brand text-white shadow-sm transition-colors hover:bg-brand-hover active:cursor-grabbing active:scale-95 disabled:opacity-50"
        >
          <ChevronRight size={22} strokeWidth={2.5} />
        </motion.button>
      )}

      {/* Cadangan tombol aksesibilitas */}
      {disabled && (
        <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-surface">
          <ChevronRight size={22} strokeWidth={2} className="text-ink-300" />
        </div>
      )}
    </div>
  );
}
