export default function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <svg
        width="96"
        height="72"
        viewBox="0 0 96 72"
        fill="none"
        aria-hidden="true"
      >
        <rect x="8" y="14" width="80" height="48" rx="12" fill="#EFF5FF" />
        <circle cx="48" cy="34" r="9" fill="#FFC629" />
        <path
          d="M20 56c6-8 14-12 20-8s12 2 16-4 12-6 20 2"
          stroke="#E5322D"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <rect
          x="34"
          y="8"
          width="28"
          height="6"
          rx="3"
          fill="#1F5FD6"
          opacity="0.4"
        />
      </svg>
      <p className="text-base font-bold text-ink-900">{title}</p>
      {description && (
        <p className="max-w-xs text-sm text-ink-500">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
