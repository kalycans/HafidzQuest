import { Link } from 'react-router-dom';

interface ProgressHeaderProps {
  backTo: string;
  backLabel: string;
  eyebrow: string;
  current: number;
  total: number;
}

/** Baris atas permainan: tombol keluar bulat, nama mode, dan bilah progres "3 dari 10". */
export function ProgressHeader({ backTo, backLabel, eyebrow, current, total }: ProgressHeaderProps) {
  const percent = total > 0 ? Math.min(100, Math.max(0, (current / total) * 100)) : 0;
  return (
    <header className="flex items-center gap-gutter-md">
      <Link
        to={backTo}
        aria-label={backLabel}
        className="press ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface text-on-surface hover:bg-mint-surface"
      >
        <span className="material-symbols-outlined text-[24px] leading-none" aria-hidden="true">
          arrow_back
        </span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="truncate font-label text-label-md text-on-surface-variant">{eyebrow}</span>
          <span className="shrink-0 font-label text-label-md tabular-nums text-on-surface">
            {current} dari {total}
          </span>
        </div>
        <div
          className="ink-border h-3 w-full overflow-hidden rounded-full bg-mint-surface"
          role="progressbar"
          aria-valuenow={current}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuetext={`Soal ${current} dari ${total}`}
          aria-label={`Progres soal ${current} dari ${total}`}
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </header>
  );
}
