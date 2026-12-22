import { Link } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { RingConnector } from '../../../components/Lantern';
import { useProfile } from '../../../components/ProfileContext';
import { quranIndex } from '../../../services/quran';
import { isValidSelection, modeAvailability } from '../logic/range';
import { bankSizeForSelection } from '../logic/bank';
import type { QuizMode, RangeSelection } from '../../../types/quiz';
import { MODE_LABELS, modeDescription, modeIcon, selectionTitle } from '../../../lib/quizLabels';

interface ModeStyle {
  surface: string;
  offset: 'primary' | 'accent' | 'highlight';
  pill: string;
  tilt: string;
}

const MODE_ORDER: QuizMode[] = ['sambung_ayat', 'sambung_surat', 'tebak_surat'];

const MODE_STYLES: Record<QuizMode, ModeStyle> = {
  sambung_ayat: {
    surface: 'bg-mint-surface',
    offset: 'primary',
    pill: 'bg-primary text-on-primary',
    tilt: '-rotate-1',
  },
  sambung_surat: {
    surface: 'bg-pink-surface',
    offset: 'accent',
    pill: 'bg-accent text-on-accent',
    tilt: 'rotate-1',
  },
  tebak_surat: {
    surface: 'bg-yellow-surface',
    offset: 'highlight',
    pill: 'bg-highlight text-on-highlight',
    tilt: '-rotate-1',
  },
};

const OFFSET_CLASS = {
  primary: 'bg-primary',
  accent: 'bg-accent',
  highlight: 'bg-highlight',
} as const;

/** Rentang yang dipakai untuk menilai ketersediaan mode: ingatan terakhir atau bawaan pemula. */
function availabilitySelection(last: RangeSelection | undefined): { selection: RangeSelection; isRemembered: boolean } {
  if (last && isValidSelection(last)) return { selection: last, isRemembered: true };
  return { selection: { category: 'juz30', juz: 30, portion: '1/2_akhir' }, isRemembered: false };
}

/** H-04 Pilih Mode: tiga kartu miring bertumpuk dengan pengait; mode nonaktif diberi alasan. */
export function ModePage() {
  const { profile } = useProfile();
  const { selection, isRemembered } = availabilitySelection(profile?.lastSelection);
  const isChallenge = profile?.lastChallenge === true;

  return (
    <PageShell>
      <PageBody>
        <BackHeader
          to="/beranda"
          eyebrow="Petualangan Muraja'ah"
          title="Pilih Mode"
          backLabel="Kembali ke beranda"
        />

        <p className="ink-border flex items-start gap-gutter-sm rounded-card bg-surface-subtle px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant">
          <span className="material-symbols-outlined text-[20px] leading-none text-on-surface" aria-hidden="true">
            tune
          </span>
          <span>
            {isRemembered ? 'Ketersediaan mengikuti rentang terakhirmu: ' : 'Rentang awal untuk pemula: '}
            <strong className="font-label text-label-md text-on-surface">{selectionTitle(selection)}</strong>. Rentang
            bisa diubah setelah memilih mode.
          </span>
        </p>

        <main className="flex flex-col items-center pb-gutter-lg">
          {MODE_ORDER.map((mode, index) => {
            const availability = modeAvailability(mode, selection, quranIndex, isChallenge);
            const style = MODE_STYLES[mode];
            const bankSize = availability.enabled
              ? bankSizeForSelection(mode, selection, quranIndex, isChallenge)
              : 0;
            const isLastUsed = profile?.lastMode === mode;

            return (
              <div key={mode} className="contents">
                {index > 0 ? <RingConnector tone={index === 1 ? 'highlight' : 'primary'} /> : null}
                <div className={`relative w-full ${style.tilt}`}>
                  <div
                    className={`ink-border absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-card ${
                      availability.enabled ? OFFSET_CLASS[style.offset] : 'bg-outline-muted'
                    }`}
                    aria-hidden="true"
                  />
                  {availability.enabled ? (
                    <Link
                      to={`/mode/${mode}/rentang`}
                      className={`press ink-border relative flex flex-col gap-gutter-md rounded-card p-gutter-lg text-on-surface hover:-translate-y-0.5 min-[400px]:p-gutter-xl ${style.surface}`}
                    >
                      <div className="flex items-center justify-between gap-gutter-md">
                        <div className="flex min-w-0 items-center gap-gutter-md">
                          <div className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface">
                            <span className="material-symbols-outlined text-[24px] leading-none text-on-surface" aria-hidden="true">
                              {modeIcon(mode)}
                            </span>
                          </div>
                          <div className="flex min-w-0 flex-col gap-gutter-xs">
                            <h2 className="font-headline text-headline-md text-on-surface">{MODE_LABELS[mode]}</h2>
                            <p className="text-pretty font-body text-body-md text-on-surface-variant">
                              {modeDescription(mode)}
                            </p>
                          </div>
                        </div>
                        <span className="material-symbols-outlined mt-gutter-xs shrink-0 text-[24px] leading-none text-on-surface" aria-hidden="true">
                          arrow_forward
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-gutter-sm border-t border-outline-muted pt-gutter-sm">
                        <span className="font-label text-label-md text-on-surface-variant">
                          {isLastUsed ? 'Terakhir dimainkan · ' : ''}
                          {bankSize} soal siap di bank
                        </span>
                        <span className={`ink-border shrink-0 rounded-full px-gutter-md py-gutter-xs font-label text-label-md ${style.pill}`}>
                          Mulai
                        </span>
                      </div>
                    </Link>
                  ) : (
                    <div
                      aria-disabled="true"
                      className="ink-border relative flex flex-col gap-gutter-md rounded-card bg-surface p-gutter-lg text-on-surface min-[400px]:p-gutter-xl"
                    >
                      <div className="flex items-center justify-between gap-gutter-md">
                        <div className="flex min-w-0 items-center gap-gutter-md">
                          <div className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-subtle">
                            <span className="material-symbols-outlined text-[24px] leading-none text-on-surface-variant" aria-hidden="true">
                              {modeIcon(mode)}
                            </span>
                          </div>
                          <div className="flex min-w-0 flex-col gap-gutter-xs">
                            <h2 className="font-headline text-headline-md text-on-surface-variant">{MODE_LABELS[mode]}</h2>
                            <p className="text-pretty font-body text-body-md text-on-surface-variant">
                              {modeDescription(mode)}
                            </p>
                          </div>
                        </div>
                        <span className="material-symbols-outlined shrink-0 text-[22px] leading-none text-on-surface-variant" aria-hidden="true">
                          lock
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-gutter-sm border-t border-outline-muted pt-gutter-sm">
                        <span className="flex items-start gap-gutter-xs font-body text-body-md text-error">
                          <span className="material-symbols-outlined text-[18px] leading-none" aria-hidden="true">
                            info
                          </span>
                          <span>{availability.reason ?? 'Mode ini belum tersedia untuk rentang tersebut.'}</span>
                        </span>
                        <span className="ink-border shrink-0 rounded-full bg-surface-subtle px-gutter-md py-gutter-xs font-label text-label-md text-on-surface-variant">
                          Nonaktif
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </main>
      </PageBody>
    </PageShell>
  );
}
