/*
 * variant: 'primary' | 'secondary' | 'ghost' | 'destructive'
 */
export default function Button({
  children,
  variant = "primary",
  type = "button",
  disabled = false,
  isLoading = false,
  fullWidth = false,
  onClick,
  className = "",
  ...props
}) {
  const base = [
    "inline-flex items-center justify-center gap-2",
    "h-12 px-6 rounded-btn",
    "text-base font-semibold",
    "transition-colors duration-150",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
    "disabled:opacity-50 disabled:cursor-not-allowed",
    fullWidth ? "w-full" : "",
  ].join(" ");

  const variants = {
    primary:
      "bg-brand text-white hover:bg-brand-hover active:bg-brand-hover focus-visible:ring-brand",
    secondary:
      "border border-link text-link bg-transparent hover:bg-link-light active:bg-link-soft focus-visible:ring-link",
    ghost:
      "text-link bg-transparent hover:bg-link-light active:bg-link-soft focus-visible:ring-link",
    destructive:
      "border border-danger text-danger bg-transparent hover:bg-brand-light active:bg-brand-soft focus-visible:ring-danger",
  };

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      onClick={onClick}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <>
          <Spinner />
          <span>Memuat...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

function Spinner() {
  return (
    <svg
      className="animate-spin h-4 w-4"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}
