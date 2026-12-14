import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';

/**
 * Navigasi bawah (mobile). Item aktif ditandai warna link
 * + pill lembut yang bergeser halus (layoutId).
 */
export default function BottomNav({ items }) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-10 flex items-stretch border-t border-line bg-canvas/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end ?? (item.to === '/' || item.to === '/partner')}
          className={({ isActive }) =>
            [
              'relative flex flex-1 flex-col items-center justify-center gap-0.5',
              'min-h-14 pt-2 pb-1 text-xs font-semibold transition-colors active:scale-95',
              isActive ? 'text-link' : 'text-ink-500 hover:text-ink-700',
            ].join(' ')
          }
        >
          {({ isActive }) => (
            <>
              {item.badge > 0 && (
                <span
                  className="absolute left-1/2 top-0.5 z-10 flex h-5 min-w-[20px] -translate-x-3.5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white ring-2 ring-canvas"
                  aria-label={`${item.badge} belum dibaca`}
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
              <span className="relative flex h-7 w-12 items-center justify-center">
                {isActive && (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-link-light"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{item.icon}</span>
              </span>
              <span>{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
