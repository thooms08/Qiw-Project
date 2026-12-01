import { NavLink } from 'react-router-dom';

/**
 * Navigasi bawah (mobile). Item aktif ditandai warna link
 * + pill lembut di belakang ikon. Desktop memakai top nav (hidden di lg).
 */
export default function BottomNav({ items }) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-10 flex items-stretch border-t border-line bg-canvas/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end ?? (item.to === '/' || item.to === '/partner')}
          className={({ isActive }) =>
            [
              'flex flex-1 flex-col items-center justify-center gap-0.5',
              'min-h-14 pt-2 pb-1 text-xs font-semibold transition-colors',
              isActive ? 'text-link' : 'text-ink-500 hover:text-ink-700',
            ].join(' ')
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={[
                  'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                  isActive ? 'bg-link-light' : 'bg-transparent',
                ].join(' ')}
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
