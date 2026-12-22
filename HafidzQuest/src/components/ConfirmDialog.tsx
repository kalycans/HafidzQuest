import { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Dialog konfirmasi di tengah layar dengan lapisan redup solid.
 * Escape membatalkan; fokus awal jatuh ke tombol Batal.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 px-page-margin py-gutter-xl">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="relative w-full max-w-[420px]"
      >
        <div className="ink-border absolute inset-0 translate-x-2 translate-y-2 rounded-lg bg-accent" aria-hidden="true" />
        <div className="ink-border relative flex flex-col items-center gap-gutter-lg rounded-lg bg-surface p-gutter-xl text-center">
          <div className="ink-border inline-flex h-16 w-16 items-center justify-center rounded-full bg-pink-surface">
            <span className="material-symbols-outlined text-[30px] leading-none text-error" aria-hidden="true">
              warning
            </span>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <h2 id="confirm-dialog-title" className="font-headline text-headline-lg text-on-surface">
              {title}
            </h2>
            <p id="confirm-dialog-desc" className="text-pretty font-body text-body-md text-on-surface-variant">
              {description}
            </p>
          </div>
          {error ? (
            <p role="alert" className="w-full rounded-field bg-pink-surface px-gutter-md py-gutter-sm font-body text-body-md text-error ink-border">
              {error}
            </p>
          ) : null}
          <div className="grid w-full grid-cols-2 gap-gutter-md pt-gutter-xs">
            <button
              ref={cancelRef}
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="press ink-border ink-stack-shadow inline-flex min-h-12 w-full items-center justify-center rounded-full bg-mint-surface px-gutter-lg py-3 font-label text-label-lg text-on-mint-surface disabled:opacity-40 disabled:shadow-none"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className="press ink-border ink-stack-shadow inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-gutter-lg py-3 font-label text-label-lg text-on-accent disabled:opacity-40 disabled:shadow-none"
            >
              {busy ? 'Menghapus...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
