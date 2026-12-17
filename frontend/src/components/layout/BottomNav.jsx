import { NavLink } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';

/**
 * Navigasi bawah (mobile), versi bar melayang berbentuk pill.
 * Bar terpisah dari tepi layar, item aktif ditandai warna link
 * + pill lembut yang meluncur antar item (layoutId).
 *
 * Catatan layout: bar ini melayang di atas konten, jadi halaman
 * perlu padding bawah sekitar 7rem (pb-28) di mobile agar konten
 * paling bawah tidak tertutup.
 */
export default function BottomNav({ items }) {
  const reduceMotion = useReducedMotion();

  const pillTransition = reduceMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 420, damping: 34 };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:hidden">
      <nav
        aria-label="Navigasi utama"
        className="pointer-events-auto mx-auto flex max-w-md items-stretch gap-2 rounded-full border border-line bg-canvas/85 p-2 shadow-[0_8px_24px_rgba(16,17,20,0.08),0_2px_6px_rgba(16,17,20,0.04)] backdrop-blur-md"
      >
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end ?? (item.to === '/' || item.to === '/partner')}
            className={({ isActive }) =>
              [
                'relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1',
                'text-[11px] font-semibold transition-colors active:scale-95',
                isActive ? 'text-link' : 'text-ink-500 hover:text-ink-700',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    transition={pillTransition}
                    className="absolute inset-0 rounded-full bg-link-light"
                    aria-hidden="true"
                  />
                )}

                {/* Ukuran ikon dikunci di sini (20px), apa pun ukuran bawaan ikonnya */}
                <span className="relative z-10 flex h-5 w-5 items-center justify-center [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0">
                  {item.icon}
                  {item.badge > 0 && (
                    <span
                      className="absolute -right-3 -top-2.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white ring-2 ring-canvas"
                      aria-label={`${item.badge} belum dibaca`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </span>

                <span className="relative z-10">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}