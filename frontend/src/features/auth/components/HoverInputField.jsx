import { AnimatePresence, motion } from "motion/react";
import { AlertCircle } from "lucide-react";

/**
 * Input field dengan hover micro-interaction, ikon dinamis, dan pesan error jelas per kolom.
 */
export default function HoverInputField({
  id,
  label,
  hint,
  icon: Icon,
  focused,
  error,
  invalid = false,
  rightSlot,
  ref,
  ...props
}) {
  const isInvalid = Boolean(error || invalid);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-ink-700">
        {label}
      </label>

      <div
        className={[
          "group flex h-12 items-center gap-3 rounded-btn px-3.5 transition-all duration-150",
          isInvalid
            ? "bg-brand-light ring-2 ring-danger"
            : focused
              ? "bg-canvas ring-2 ring-link shadow-sm"
              : "bg-surface hover:-translate-y-0.5 hover:bg-line/60 hover:shadow-sm",
        ].join(" ")}
      >
        <Icon
          size={18}
          strokeWidth={1.85}
          className={[
            "shrink-0 transition-colors",
            isInvalid
              ? "text-danger"
              : focused
                ? "text-link"
                : "text-ink-500 group-hover:text-ink-700",
          ].join(" ")}
          aria-hidden="true"
        />
        <input
          ref={ref}
          id={id}
          aria-invalid={isInvalid ? "true" : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-ink-900 placeholder:text-ink-300 focus:outline-none"
          {...props}
        />
        {rightSlot}
      </div>

      {hint && !error && <p className="text-xs text-ink-500">{hint}</p>}

      <AnimatePresence mode="wait">
        {error && (
          <motion.p
            key={error}
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="flex items-start gap-1.5 text-sm font-medium text-danger"
          >
            <AlertCircle
              size={15}
              strokeWidth={2}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
