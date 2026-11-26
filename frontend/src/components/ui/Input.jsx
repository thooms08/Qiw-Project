/**
 * Input field QIW — label selalu di atas, bukan placeholder sebagai label.
 */
export default function Input({
  id,
  label,
  type = 'text',
  error,
  hint,
  required = false,
  className = '',
  ...props
}) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-semibold text-ink-700"
        >
          {label}
          {required && (
            <span className="text-brand ml-0.5" aria-hidden="true">*</span>
          )}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        required={required}
        aria-describedby={
          error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
        }
        aria-invalid={error ? 'true' : undefined}
        className={[
          'h-12 px-4 rounded-btn text-base text-ink-900 bg-canvas',
          'border placeholder:text-ink-300',
          'focus:outline-none focus:ring-2 focus:ring-link-soft focus:ring-offset-0',
          'transition-colors duration-150',
          'disabled:bg-surface disabled:cursor-not-allowed',
          error
            ? 'border-danger focus:border-danger'
            : 'border-line focus:border-link',
        ].join(' ')}
        {...props}
      />
      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="flex items-start gap-1 text-sm text-danger"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
          </svg>
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${inputId}-hint`} className="text-sm text-ink-500">
          {hint}
        </p>
      )}
    </div>
  );
}
