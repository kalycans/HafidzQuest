import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AppIcon } from './AppIcon';
import { Button, buttonClasses } from './Button';
import { StackedCard } from './StackedCard';

/** Keadaan memuat: ikon berputar + teks (status tidak hanya warna/gerakan). */
export function LoadingState({ label = 'Memuat materi...' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-gutter-md py-gutter-xl text-center">
      <span className="ink-border inline-flex h-14 w-14 items-center justify-center rounded-full bg-yellow-surface">
        <AppIcon name="progress_activity" className="h-7 w-7 animate-spin text-on-surface" />
      </span>
      <p className="font-body text-body-md text-on-surface-variant">{label}</p>
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Tautan alternatif, mis. kembali ke beranda. */
  backTo?: string;
  backLabel?: string;
}

/** Keadaan gagal: ikon, judul, penjelasan, dan tombol coba lagi. */
export function ErrorState({
  title = 'Materi belum berhasil dimuat',
  message,
  onRetry,
  retryLabel = 'Coba lagi',
  backTo,
  backLabel = 'Kembali',
}: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col gap-gutter-lg">
      <StackedCard
        offset="accent"
        className="flex flex-col items-center gap-gutter-sm bg-surface p-gutter-xl text-center"
      >
        <span className="ink-border inline-flex h-14 w-14 items-center justify-center rounded-full bg-pink-surface">
          <AppIcon name="wifi_off" className="h-7 w-7 text-error" />
        </span>
        <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
        <p className="max-w-sm text-pretty font-body text-body-md text-on-surface-variant">{message}</p>
      </StackedCard>
      <div className="flex flex-col gap-gutter-sm">
        {onRetry ? (
          <Button onClick={onRetry} icon="refresh">
            {retryLabel}
          </Button>
        ) : null}
        {backTo ? (
          <Link to={backTo} className={buttonClasses('secondary')}>
            {backLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon: string;
  title: string;
  message: string;
  children?: ReactNode;
}

/** Keadaan kosong: ikon, judul, penjelasan, dan aksi lanjutan. */
export function EmptyState({ icon, title, message, children }: EmptyStateProps) {
  return (
    <StackedCard offset="highlight" className="flex flex-col items-center gap-gutter-md bg-surface p-gutter-xl text-center">
      <span className="ink-border inline-flex h-16 w-16 items-center justify-center rounded-full bg-yellow-surface">
        <AppIcon name={icon} className="h-8 w-8 text-on-surface" />
      </span>
      <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
      <p className="max-w-sm text-pretty font-body text-body-md text-on-surface-variant">{message}</p>
      {children ? <div className="w-full pt-gutter-xs">{children}</div> : null}
    </StackedCard>
  );
}

interface NoticeProps {
  icon: string;
  title: string;
  children: ReactNode;
  tone?: 'mint' | 'pink' | 'yellow';
}

/** Catatan informasi di dalam kartu (mis. fitur yang menunggu server). */
export function Notice({ icon, title, children, tone = 'mint' }: NoticeProps) {
  const toneClass =
    tone === 'pink'
      ? 'bg-pink-surface text-on-pink-surface'
      : tone === 'yellow'
        ? 'bg-yellow-surface text-on-yellow-surface'
        : 'bg-mint-surface text-on-mint-surface';
  return (
    <div className={`ink-border flex items-start gap-gutter-md rounded-card p-gutter-lg ${toneClass}`}>
      <span className="ink-border inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface">
        <AppIcon name={icon} className="h-[22px] w-[22px] text-on-surface" />
      </span>
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <h2 className="font-title text-title-md">{title}</h2>
        <div className="text-pretty font-body text-body-md text-on-surface-variant">{children}</div>
      </div>
    </div>
  );
}
