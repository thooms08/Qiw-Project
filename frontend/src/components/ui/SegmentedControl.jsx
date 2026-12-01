import { motion } from 'motion/react';

/**
 * Segmented control: pilihan tab berderet dengan indikator aktif bergeser.
 *
 * props:
 * - options : [{ value, label }]
 * - value   : value aktif
 * - onChange(value)
 * - size    : 'sm' | 'md'
 * - layoutId: unik per instans (untuk animasi indikator)
 */
export default function SegmentedControl({
  options,
  value,
  onChange,
  size = 'md',
  layoutId = 'segmented',
  className = '',
}) {
  const isMd = size === 'md';

  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 rounded-full bg-surface p-1 ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={[
              'relative rounded-full font-semibold transition-colors',
              isMd ? 'h-9 px-4 text-sm' : 'h-7 px-3 text-xs',
              active ? 'text-white' : 'text-ink-500 hover:text-ink-700',
            ].join(' ')}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-ink-900"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
