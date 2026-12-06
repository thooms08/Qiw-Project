import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle, ChevronDown, ChevronUp } from 'lucide-react';

/**
 * Kartu section profil yang bisa dilipat.
 * Simpanan per section (tombol Simpan & status) dikelola di sini.
 */
export default function ProfileSection({
  title,
  children,
  defaultOpen = true,
  onSave,
  saving = false,
  saveLabel = 'Simpan',
  successMessage = '',
  hideFooter = false,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [success, setSuccess] = useState('');

  const handleSave = async () => {
    setSuccess('');
    if (onSave) {
      const msg = await onSave();
      if (msg) {
        setSuccess(msg);
        setTimeout(() => setSuccess(''), 4000);
      }
    }
  };

  return (
    <div className="rounded-2xl bg-canvas overflow-hidden shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-surface"
      >
        <span className="text-base font-bold text-ink-900">{title}</span>
        {open
          ? <ChevronUp size={18} strokeWidth={2} className="shrink-0 text-ink-500" aria-hidden="true" />
          : <ChevronDown size={18} strokeWidth={2} className="shrink-0 text-ink-500" aria-hidden="true" />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-line px-5 pb-5 pt-4">
              {children}

              {!hideFooter && onSave && (
                <div className="mt-5 flex flex-col gap-2">
                  {success && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-1.5 text-sm font-semibold text-success"
                    >
                      <CheckCircle size={15} strokeWidth={2} aria-hidden="true" />
                      {success}
                    </motion.p>
                  )}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="h-11 rounded-btn bg-brand px-6 text-sm font-semibold text-white transition-all hover:bg-brand-hover active:scale-[0.98] disabled:opacity-50 self-start"
                  >
                    {saving ? 'Menyimpan...' : saveLabel}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
