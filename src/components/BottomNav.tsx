import { NavLink } from 'react-router-dom';
import { AppIcon } from './AppIcon';

const ITEMS = [
  { to: '/beranda', label: 'Beranda', icon: 'home' },
  { to: '/hasil', label: 'Hasil', icon: 'fact_check' },
  { to: '/profil', label: 'Profil', icon: 'person' },
] as const;

/** Navigasi bawah santri: Beranda, Hasil, Profil. Disembunyikan saat bermain. */
export function BottomNav() {
  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky bottom-0 z-10 mt-auto border-t-2 border-outline bg-surface px-page-margin py-gutter-sm"
    >
      <div className="grid grid-cols-3 gap-gutter-sm">
        {ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              [
                'press inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full px-gutter-sm py-gutter-xs font-label text-label-md',
                isActive
                  ? 'ink-border bg-primary text-on-primary'
                  : 'bg-surface text-on-surface-variant hover:bg-mint-surface hover:text-on-surface',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <AppIcon name={item.icon} className="h-[22px] w-[22px]" filled={isActive} />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
