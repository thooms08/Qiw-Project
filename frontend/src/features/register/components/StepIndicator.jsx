import { motion } from 'motion/react';
import { Check } from 'lucide-react';

const STEP_LABELS = ['Pekerjaan', 'Akun', 'Identitas', 'Domisili', 'Data fisik', 'Berkas', 'Kirim'];

/**
 * Indikator progres wizard (stepper) horizontal.
 * currentStep: 1-7
 */
export default function StepIndicator({ currentStep }) {
  return (
    <nav aria-label="Langkah pendaftaran" className="w-full overflow-x-auto">
      <ol className="flex items-center gap-0 min-w-max px-1">
        {STEP_LABELS.map((label, index) => {
          const step = index + 1;
          const done = step < currentStep;
          const active = step === currentStep;

          return (
            <li key={step} className="flex items-center">
              <div className="flex flex-col items-center">
                <motion.div
                  layout
                  className={[
                    'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors',
                    done
                      ? 'bg-link text-white'
                      : active
                        ? 'bg-brand text-white'
                        : 'bg-surface text-ink-500',
                  ].join(' ')}
                >
                  {done ? (
                    <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <span>{step}</span>
                  )}
                </motion.div>
                <span
                  className={[
                    'mt-1 text-center text-xs font-semibold leading-tight',
                    active ? 'text-brand' : done ? 'text-link' : 'text-ink-300',
                  ].join(' ')}
                  style={{ maxWidth: 56 }}
                >
                  {label}
                </span>
              </div>

              {step < STEP_LABELS.length && (
                <div
                  className={[
                    'mx-1 h-0.5 w-6 flex-shrink-0 rounded-full transition-colors',
                    done ? 'bg-link' : 'bg-line',
                  ].join(' ')}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
