import { motion } from 'motion/react';
import { Check } from 'lucide-react';

const STEP_LABELS = ['Pekerjaan', 'Akun', 'Identitas', 'Domisili', 'Data fisik', 'Berkas', 'Kirim'];
const STEP_FULL_LABELS = [
  'Pilih jenis pekerjaan',
  'Buat akun Mitra',
  'Identitas & KTP',
  'Alamat domisili',
  'Data fisik & keahlian',
  'Unggah berkas wajib',
  'Tinjau & kirim',
];

/**
 * Indikator progres wizard (stepper) 7 langkah tanpa scroll horizontal.
 * Menyesuaikan penuh pada layar mobile (320px+) dan desktop.
 */
export default function StepIndicator({ currentStep }) {
  const safeStep = Math.max(1, Math.min(STEP_LABELS.length, currentStep));

  return (
    <nav aria-label="Langkah pendaftaran" className="w-full">
      <ol className="grid w-full grid-cols-7 items-start">
        {STEP_LABELS.map((label, idx) => {
          const stepNum = idx + 1;
          const isDone = stepNum < safeStep;
          const isActive = stepNum === safeStep;

          return (
            <li
              key={label}
              aria-current={isActive ? 'step' : undefined}
              className="flex min-w-0 flex-col items-center"
            >
              <div className="relative flex w-full items-center justify-center">
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className={[
                      'absolute left-0 right-1/2 top-1/2 h-0.5 -translate-y-1/2 transition-colors duration-300',
                      stepNum <= safeStep ? 'bg-success' : 'bg-line',
                    ].join(' ')}
                  />
                )}
                {idx < STEP_LABELS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={[
                      'absolute left-1/2 right-0 top-1/2 h-0.5 -translate-y-1/2 transition-colors duration-300',
                      stepNum < safeStep ? 'bg-success' : 'bg-line',
                    ].join(' ')}
                  />
                )}

                <motion.span
                  initial={false}
                  animate={{ scale: isActive ? 1.06 : 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className={[
                    'relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors sm:h-8 sm:w-8',
                    isDone
                      ? 'bg-success text-white'
                      : isActive
                        ? 'bg-brand text-white ring-4 ring-brand-light'
                        : 'border border-line bg-canvas text-ink-500',
                  ].join(' ')}
                >
                  {isDone ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : stepNum}
                </motion.span>
              </div>

              <span
                className={[
                  'mt-1.5 hidden w-full truncate px-0.5 text-center text-[11px] sm:block',
                  isActive
                    ? 'font-bold text-brand'
                    : isDone
                      ? 'font-semibold text-ink-700'
                      : 'font-medium text-ink-500',
                ].join(' ')}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Ringkasan langkah aktif di layar mobile agar tetap terbaca jelas tanpa memadatkan kolom */}
      <div className="mt-2.5 flex items-center justify-between rounded-xl bg-surface px-3 py-1.5 sm:hidden">
        <span className="truncate text-xs font-bold text-ink-900">
          {STEP_FULL_LABELS[safeStep - 1]}
        </span>
        <span className="ml-2 shrink-0 text-[11px] font-bold text-brand">
          {safeStep} dari {STEP_LABELS.length}
        </span>
      </div>
    </nav>
  );
}
