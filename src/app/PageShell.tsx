import type { ReactNode } from 'react';

interface PageShellProps {
  children: ReactNode;
  /** Kelas tambahan untuk kolom halaman. */
  className?: string;
}

/** Kolom santri: maksimal 560 px, di tengah, tinggi minimal satu layar penuh. */
export function PageShell({ children, className = '' }: PageShellProps) {
  return (
    <div className={`mx-auto flex min-h-dvh w-full max-w-[560px] flex-col bg-surface text-on-surface ${className}`}>
      {children}
    </div>
  );
}

interface PageBodyProps {
  children: ReactNode;
  className?: string;
}

/** Isi halaman dengan margin layar dan jarak antarbagian. */
export function PageBody({ children, className = '' }: PageBodyProps) {
  return (
    <div className={`flex flex-1 flex-col gap-gutter-xl px-page-margin py-gutter-xl ${className}`}>
      {children}
    </div>
  );
}
