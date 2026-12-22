import { Link } from 'react-router-dom';

interface BackHeaderProps {
  to: string;
  eyebrow: string;
  title: string;
  backLabel: string;
}

/** Baris atas dengan tombol kembali bulat 48 px dan judul halaman. */
export function BackHeader({ to, eyebrow, title, backLabel }: BackHeaderProps) {
  return (
    <header className="flex items-center gap-gutter-md">
      <Link
        to={to}
        aria-label={backLabel}
        className="press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface text-on-surface ink-border hover:bg-mint-surface"
      >
        <span className="material-symbols-outlined text-[24px] leading-none" aria-hidden="true">
          arrow_back
        </span>
      </Link>
      <div className="flex min-w-0 flex-col">
        <span className="font-label text-label-md text-on-surface-variant">{eyebrow}</span>
        <h1 className="font-headline text-headline-lg text-on-surface">{title}</h1>
      </div>
    </header>
  );
}
