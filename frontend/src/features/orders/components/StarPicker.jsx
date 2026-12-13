import { useState } from 'react';
import { Star } from 'lucide-react';

/**
 * Pemilih bintang interaktif 1–5.
 * Mendukung layar sentuh dan keyboard (Enter/Space).
 */
export default function StarPicker({ value = 0, onChange, size = 28, disabled = false }) {
  const [hover, setHover] = useState(0);

  return (
    <div
      className="flex items-center gap-0.5"
      role="group"
      aria-label="Pilih rating"
    >
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          disabled={disabled}
          onClick={() => onChange?.(s)}
          onMouseEnter={() => setHover(s)}
          onMouseLeave={() => setHover(0)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChange?.(s); }
          }}
          className="p-0.5 transition-transform active:scale-90 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label={`${s} bintang`}
          aria-pressed={value === s}
        >
          <Star
            size={size}
            strokeWidth={1.75}
            className={
              s <= (hover || value)
                ? 'fill-accent text-accent'
                : 'text-line'
            }
            aria-hidden="true"
          />
        </button>
      ))}
      {value > 0 && (
        <span className="ml-2 text-sm font-semibold text-ink-900">{value}/5</span>
      )}
    </div>
  );
}
