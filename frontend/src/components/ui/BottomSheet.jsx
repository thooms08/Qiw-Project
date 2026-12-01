import { AnimatePresence, motion } from 'motion/react';

/**
 * Bottom sheet reusable: muncul dari bawah, bisa di-drag untuk menutup.
 */
export default function BottomSheet({ open, onClose, title, children, footer }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-ink-900/40"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 700) onClose();
            }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-lg flex-col rounded-t-3xl bg-canvas pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-float"
          >
            <div className="flex justify-center pt-2.5" aria-hidden="true">
              <div className="h-1.5 w-10 rounded-full bg-ink-300" />
            </div>
            <div className="flex items-center justify-between px-5 pb-1 pt-3">
              <h2 className="text-lg font-bold text-ink-900">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="-mr-2 rounded-btn px-2 py-1 text-sm font-semibold text-ink-500 transition-colors hover:bg-surface"
              >
                Tutup
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto px-5 py-4">{children}</div>
            {footer && (
              <div className="border-t border-line px-5 pb-1 pt-4">{footer}</div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
