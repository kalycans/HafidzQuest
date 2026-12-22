import { BookOpen, CheckCircle2, Flame, HelpCircle, Sparkles, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { QuizMode } from '../../types/quiz';
import { modeLabel } from '../../lib/quizLabels';
import { Button } from '../Button';
import { StackedCard } from '../StackedCard';

export const SKIP_RULES_SESSION_KEY = 'hafidzquest.skipRulesThisSession';

export function shouldSkipRulesModal(): boolean {
  try {
    return window.sessionStorage.getItem(SKIP_RULES_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSkipRulesModal(skip: boolean): void {
  try {
    if (skip) window.sessionStorage.setItem(SKIP_RULES_SESSION_KEY, '1');
    else window.sessionStorage.removeItem(SKIP_RULES_SESSION_KEY);
  } catch {
    // Abaikan bila sessionStorage diblokir
  }
}

interface QuizRulesModalProps {
  open: boolean;
  mode: QuizMode;
  rangeSummary: string;
  questionCount: number;
  /** 'prestart' menampilkan "Mulai Main" & "Ubah Rentang"; 'in_game' menampilkan "Lanjutkan". */
  variant: 'prestart' | 'in_game';
  onStart?: () => void;
  onClose: () => void;
}

function modeRuleText(mode: QuizMode): string {
  if (mode === 'sambung_ayat') {
    return 'Dengarkan potongan ayat yang dibacakan, lalu pilih lanjutan ayat yang tepat.';
  }
  if (mode === 'sambung_surat') {
    return 'Dengarkan atau baca akhir surat (1–2 ayat pendek), lalu pilih ayat pertama dari surat berikutnya.';
  }
  return 'Dengarkan bacaan ayat, lalu pilih nama surat yang tepat sesuai rentang Juz & Surat terpilih.';
}

/**
 * Modal Aturan Main & Penilaian yang ramah anak (tosca & kuning, tanpa karakter bermata/alat musik).
 * Sinkron dengan aturan skor, akurasi, Lentera Harian, dan penyimpanan offline Dexie -> Supabase.
 */
export function QuizRulesModal({
  open,
  mode,
  rangeSummary,
  questionCount,
  variant,
  onStart,
  onClose,
}: QuizRulesModalProps) {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleConfirmStart = () => {
    if (dontShowAgain) setSkipRulesModal(true);
    onStart?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-rules-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/50 px-page-margin py-gutter-xl"
      onClick={onClose}
    >
      <div className="w-full max-w-md" onClick={(event) => event.stopPropagation()}>
        <StackedCard
          offset="primary"
          className="flex flex-col gap-gutter-md bg-surface p-gutter-xl"
        >
          {/* Header */}
          <div className="flex items-center gap-gutter-md">
            <div className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-mint-surface">
              <HelpCircle className="h-6 w-6 text-on-mint-surface" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="font-label text-label-md text-on-surface-variant">
                {modeLabel(mode)} · {questionCount} soal
              </span>
              <h2 id="quiz-rules-title" className="font-headline text-headline-md text-on-surface">
                Aturan Main &amp; Penilaian
              </h2>
            </div>
          </div>

          <p className="ink-border rounded-card bg-surface-subtle px-gutter-md py-gutter-xs font-label text-label-md text-on-surface">
            Rentang: {rangeSummary}
          </p>

          {/* Aturan Main */}
          <div className="ink-border flex flex-col gap-gutter-sm rounded-card bg-mint-surface p-gutter-md">
            <div className="flex items-start gap-gutter-sm">
              <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-on-mint-surface" aria-hidden="true" />
              <p className="font-body text-body-md text-on-mint-surface">{modeRuleText(mode)}</p>
            </div>
            <div className="flex items-start gap-gutter-sm">
              <Volume2 className="mt-0.5 h-5 w-5 shrink-0 text-on-mint-surface" aria-hidden="true" />
              <p className="font-body text-body-md text-on-surface-variant">
                Audio soal otomatis diputar saat mulai &amp; pindah soal (bila diam 10 dtk dibaca
                ulang, 20 dtk dianggap tawaqquf). Tanpa musik latar; SFX bisa diatur dari tombol
                suara.
              </p>
            </div>
          </div>

          {/* Rincian Penilaian */}
          <div className="ink-border flex flex-col gap-gutter-xs rounded-card bg-yellow-surface p-gutter-md">
            <span className="font-label text-label-md text-on-yellow-surface">
              Penilaian &amp; Lentera Harian
            </span>
            <ul className="flex flex-col gap-1 font-body text-body-md text-on-surface">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  <strong>+10 poin</strong> setiap jawaban benar; akurasi dihitung dari jawaban
                  benar dibagi total soal.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <Flame className="mt-0.5 h-4 w-4 shrink-0 text-on-yellow-surface" aria-hidden="true" />
                <span>
                  Selesaikan minimal <strong>1 sesi hari ini</strong> untuk menyalakan{' '}
                  <strong>Lentera Harian</strong>.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                <span className="text-on-surface-variant">
                  Ayat yang salah dicatat untuk bahan muraja&apos;ah &amp; pantauan pembimbing.
                  Hasil tersimpan aman di perangkat (offline) dan otomatis tersinkron saat online.
                </span>
              </li>
            </ul>
          </div>

          {variant === 'prestart' ? (
            <>
              <label className="flex cursor-pointer items-center gap-gutter-sm font-body text-body-md text-on-surface-variant">
                <input
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={(e) => setDontShowAgain(e.target.checked)}
                  className="ink-border h-4 w-4 rounded-sm accent-primary"
                />
                <span>Jangan tampilkan lagi untuk sesi ini</span>
              </label>

              <div className="flex flex-col gap-gutter-sm pt-1">
                <Button type="button" variant="primary" icon="play_arrow" onClick={handleConfirmStart}>
                  Mulai Main
                </Button>
                <Button type="button" variant="secondary" onClick={onClose}>
                  Ubah Rentang
                </Button>
              </div>
            </>
          ) : (
            <Button type="button" variant="primary" onClick={onClose}>
              Kembali ke Permainan
            </Button>
          )}
        </StackedCard>
      </div>
    </div>
  );
}
