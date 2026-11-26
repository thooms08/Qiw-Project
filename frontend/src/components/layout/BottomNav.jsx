import { NavLink } from 'react-router-dom';

export default function BottomNav({ items }) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-10 bg-canvas border-t border-line flex items-stretch pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/' || item.to === '/partner'}
          className={({ isActive }) =>
            [
              'flex-1 flex flex-col items-center justify-center gap-0.5',
              'pt-2 pb-1 min-h-14',
              'text-xs font-semibold transition-colors',
              isActive ? 'text-link' : 'text-ink-500 hover:text-ink-700',
            ].join(' ')
          }
        >
          {item.icon}
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
