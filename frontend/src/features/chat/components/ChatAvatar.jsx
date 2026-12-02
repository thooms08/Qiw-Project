import { useState } from 'react';

/**
 * Avatar chat dengan fallback inisial nama (background tint biru).
 */
export default function ChatAvatar({ name, photo, size = 40, className = '' }) {
  const [failed, setFailed] = useState(false);

  const initials = (name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const dimension = { width: size, height: size };

  if (!photo || failed) {
    return (
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center rounded-full bg-link-light text-xs font-bold text-link-dark ${className}`}
        style={dimension}
      >
        {initials}
      </span>
    );
  }

  return (
    <img
      src={photo}
      alt={name ?? 'Lawan bicara'}
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full object-cover ${className}`}
      style={dimension}
    />
  );
}
