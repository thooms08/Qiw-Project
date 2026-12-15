import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Download, RefreshCw, X } from 'lucide-react';

const DISMISS_KEY = 'qiw_pwa_install_dismissed';

/**
 * Banner kecil untuk memasang aplikasi (PWA) dan memuat versi baru.
 * Terhubung ke public/pwa.js lewat event window.
 */
export default function PwaPrompt() {
  const reduceMotion = useReducedMotion();
  const [canInstall, setCanInstall] = useState(false);
  const [hasUpdate, setHasUpdate] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncInstall = () => setCanInstall(Boolean(window.qiwPwa?.canInstall()));
    const onUpdate = () => setHasUpdate(true);
    const onInstalled = () => setCanInstall(false);

    syncInstall();
    window.addEventListener('qiw:pwa-install-available', syncInstall);
    window.addEventListener('qiw:pwa-installed', onInstalled);
    window.addEventListener('qiw:pwa-update', onUpdate);
    if (window.qiwPwa?.hasUpdate()) setHasUpdate(true);

    return () => {
      window.removeEventListener('qiw:pwa-install-available', syncInstall);
      window.removeEventListener('qiw:pwa-installed', onInstalled);
      window.removeEventListener('qiw:pwa-update', onUpdate);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* penyimpanan tidak tersedia */
    }
  };

  const install = async () => {
    await window.qiwPwa?.install();
    setCanInstall(false);
  };

  const showUpdate = hasUpdate;
  const showInstall = !showUpdate && canInstall && !dismissed;
  const visible = showUpdate || showInstall;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={showUpdate ? 'update' : 'install'}
          role="status"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          className="fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink-900 p-3 pl-4 text-white shadow-float lg:bottom-6"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15">
            {showUpdate ? (
              <RefreshCw size={17} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Download size={17} strokeWidth={2} aria-hidden="true" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight">
              {showUpdate ? 'Versi baru tersedia' : 'Pasang aplikasi QIW'}
            </p>
            <p className="mt-0.5 text-xs text-white/70">
              {showUpdate
                ? 'Muat ulang untuk memakai tampilan terbaru.'
                : 'Buka lebih cepat dari layar utama.'}
            </p>
          </div>

          <button
            type="button"
            onClick={showUpdate ? () => window.qiwPwa?.applyUpdate() : install}
            className="h-10 shrink-0 rounded-btn bg-white px-3.5 text-sm font-semibold text-ink-900 transition-transform active:scale-95"
          >
            {showUpdate ? 'Muat ulang' : 'Pasang'}
          </button>

          {!showUpdate && (
            <button
              type="button"
              onClick={dismiss}
              aria-label="Tutup"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 active:scale-95"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
