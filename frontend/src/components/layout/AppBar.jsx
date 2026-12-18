import { useNavigate } from "react-router-dom";

export default function AppBar({
  title,
  showBack = false,
  actions,
  className = "",
}) {
  const navigate = useNavigate();

  return (
    <header
      className={[
        "sticky top-0 z-10",
        "bg-canvas border-b border-line",
        "flex items-center gap-3",
        "h-14 px-4",
        className,
      ].join(" ")}
    >
      {showBack && (
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center justify-center w-10 h-10 -ml-2 rounded-btn text-ink-700 hover:bg-surface transition-colors"
          aria-label="Kembali"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
      )}
      <h1 className="flex-1 text-base font-semibold text-ink-900 truncate">
        {title}
      </h1>
      {actions && <div className="flex items-center gap-1">{actions}</div>}
    </header>
  );
}
