import { Star } from 'lucide-react';

/**
 * Rating bintang: size 'sm' (14) | 'md' (16) | 'lg' (18).
 */
export default function StarRating({ value = 0, size = 'sm', showValue = false }) {
  const px = { sm: 14, md: 16, lg: 18 }[size] ?? 14;
  const rounded = Math.round(value * 2) / 2;

  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`Rating ${value} dari 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = rounded >= star;
        const half = !filled && rounded >= star - 0.5;
        return (
          <Star
            key={star}
            size={px}
            aria-hidden="true"
            className={
              filled
                ? 'fill-accent text-accent-muted'
                : half
                  ? 'fill-accent text-ink-300'
                  : 'fill-transparent text-ink-300'
            }
            strokeWidth={1.75}
          />
        );
      })}
      {showValue && (
        <span className="ml-1 text-sm font-semibold text-ink-900">
          {value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
        </span>
      )}
    </span>
  );
}
