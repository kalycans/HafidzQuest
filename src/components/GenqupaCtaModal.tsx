import { useEffect } from 'react';
import { Button } from './Button';
import { StackedCard } from './StackedCard';

export const GENQUPA_REGISTER_URL = 'https://rufizh.genqupa.com';

interface GenqupaCtaModalProps {
  open: boolean;
  reason: 'quota_exhausted' | 'locked_feature';
  onClose: () => void;
}

/**
 * Modal ramah anak yang mengajak Santri Umum bergabung ke Santri GenQuPa
 * saat kuota harian habis atau mencoba membuka fitur penuh (Juz 1-29 / >10 soal).
 * Warna netral & tosca/kuning, tanpa pink, dan tanpa ilustrasi bermata.
 */
export function GenqupaCtaModal({ open, reason, onClose }: GenqupaCtaModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const title =
    reason === 'quota_exhausted'
      ? 'Kuota latihan hari ini sudah selesai!'
      : 'Fitur khusus Santri GenQuPa';
  const description =
    reason === 'quota_exhausted'
      ? 'MasyaAllah, kamu sudah menyelesaikan kuota latihan Santri Umum hari ini. Yuk gabung menjadi Santri GenQuPa untuk muraja’ah sepuasnya setiap hari!'
      : 'Akses Juz 1–29, semua pilihan rentang surat, dan pilihan hingga 50 soal terbuka penuh untuk Santri GenQuPa bersama pembimbing kelas.';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="genqupa-cta-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 px-page-margin py-gutter-xl"
      onClick={onClose}
    >
      <div className="w-full max-w-md" onClick={(event) => event.stopPropagation()}>
        <StackedCard
          offset="primary"
          className="flex flex-col items-center gap-gutter-lg bg-surface p-gutter-xl text-center"
        >
          <div className="ink-border inline-flex h-16 w-16 items-center justify-center rounded-full bg-mint-surface">
            <span
              className="material-symbols-outlined text-[32px] leading-none text-on-mint-surface"
              aria-hidden="true"
            >
              school
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <h2 id="genqupa-cta-title" className="font-headline text-headline-md text-on-surface">
              {title}
            </h2>
            <p className="text-pretty font-body text-body-md text-on-surface-variant">
              {description}
            </p>
          </div>

          <div className="ink-border w-full rounded-card bg-yellow-surface px-gutter-md py-gutter-sm text-left">
            <p className="font-label text-label-md text-on-yellow-surface">
              Keuntungan Santri GenQuPa:
            </p>
            <ul className="mt-1 list-disc pl-5 font-body text-body-md text-on-surface">
              <li>Akses penuh Juz 1 sampai Juz 30</li>
              <li>Pilihan 10, 20, 30, hingga 50 soal per sesi</li>
              <li>Progres hafalan dipantau langsung oleh ustadz/ustadzah</li>
            </ul>
          </div>

          <div className="flex w-full flex-col gap-gutter-sm">
            <a
              href={GENQUPA_REGISTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="press ink-border ink-stack-shadow-sm inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-gutter-lg py-gutter-md font-label text-label-lg text-on-primary"
            >
              <span className="material-symbols-outlined text-[20px] leading-none" aria-hidden="true">
                open_in_new
              </span>
              <span>Gabung Santri GenQuPa</span>
            </a>
            <Button type="button" variant="secondary" onClick={onClose}>
              Nanti saja
            </Button>
          </div>
        </StackedCard>
      </div>
    </div>
  );
}
