import { Star } from "lucide-react";

export default function StarDisplay({ value = 0, size = 16, className = "" }) {
  if (!value) {
    return (
      <div
        className={`flex items-center gap-0.5 ${className}`}
        aria-label="Belum ada rating"
      >
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            size={size}
            strokeWidth={1.75}
            className="text-line"
            aria-hidden="true"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-0.5 ${className}`}
      aria-label={`${value} dari 5 bintang`}
    >
      {[1, 2, 3, 4, 5].map((s) => {
        const diff = value - (s - 1);
        const isFull = diff >= 1;
        const isHalf = !isFull && diff >= 0.4;
        return (
          <span key={s} className="relative inline-flex" aria-hidden="true">
            {/* Background star (empty) */}
            <Star size={size} strokeWidth={1.75} className="text-line" />
            {/* Filled overlay */}
            {(isFull || isHalf) && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: isFull ? "100%" : "55%" }}
              >
                <Star
                  size={size}
                  strokeWidth={1.75}
                  className="fill-accent text-accent"
                />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
