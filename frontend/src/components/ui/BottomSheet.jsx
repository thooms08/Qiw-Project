import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';

/**
 * Dialog responsif: bottom sheet di mobile, modal terpusat di tablet/desktop (sm+).
 */
export default function BottomSheet({ open, onClose, title, children, footer }) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            key="backdrop"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-ink-900/50 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={reduceMotion ? false : { opacity: 0, y: 36, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="relative z-10 flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-canvas pb-[max(1rem,env(safe-area-inset-bottom))] shadow-float sm:rounded-3xl sm:border sm:border-line sm:pb-0"
          >
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <div className="h-1.5 w-10 rounded-full bg-ink-300" />
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 pb-3 pt-3 sm:pt-4">
              <h2 className="text-base font-extrabold tracking-tight text-ink-900 sm:text-lg">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-ink-500 transition-colors hover:bg-line hover:text-ink-900 active:scale-95"
              >
                <X size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4">{children}</div>

            {footer && (
              <div className="border-t border-line bg-canvas px-5 py-3.5">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
