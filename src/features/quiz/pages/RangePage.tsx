import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { Category, Portion, QuizMode, RangeSelection } from '../../../types/quiz';
import { PageBody, PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { Button } from '../../../components/Button';
import { GenqupaCtaModal } from '../../../components/GenqupaCtaModal';
import { StackedCard } from '../../../components/StackedCard';
import { useOnlineStatus } from '../../../components/useOnlineStatus';
import { useProfile } from '../../../components/ProfileContext';
import {
  UMUM_DAILY_QUOTA,
  UMUM_MAX_SESSION_QUESTIONS,
  getUmumRemainingQuota,
} from '../../../services/db/repository';
import { prefetchQuranSource, quranIndex, surahMetaOf } from '../../../services/quran';
import { toLocalDateString } from '../logic/lantern';
import { bankSizeForSelection } from '../logic/bank';
import {
  ALL_COUNTS,
  countChoices,
  defaultCount,
  isCountAllowed,
  isValidSelection,
  modeAvailability,
  portionsForCategory,
  resolveRange,
} from '../logic/range';
import { modeLabel, PORTION_LABELS, portionLabel } from '../../../lib/quizLabels';

function isQuizMode(value: string | undefined): value is QuizMode {
  return value === 'sambung_ayat' || value === 'sambung_surat' || value === 'tebak_surat';
}

/** H-05 Pilih Rentang: kategori juz, porsi, nomor juz (1-29), jumlah soal, jumlah pilihan, lalu Mulai. */
export function RangePage() {
  const params = useParams();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const online = useOnlineStatus();
  const mode = isQuizMode(params.mode) ? params.mode : null;

  const last = profile?.lastSelection;
  const validLast = last && isValidSelection(last) ? last : null;
  const lastIsLain = validLast?.category === 'juz_lain';

  const [category, setCategory] = useState<Category>(validLast?.category ?? 'juz30');
  const [juzLain, setJuzLain] = useState<number>(lastIsLain ? validLast.juz : 1);
  const [juz30Portion, setJuz30Portion] = useState<Portion>(
    validLast?.category === 'juz30' && portionsForCategory('juz30').includes(validLast.portion)
      ? validLast.portion
      : '1/2_akhir',
  );
  const [juzLainPortion, setJuzLainPortion] = useState<Portion>(
    lastIsLain && portionsForCategory('juz_lain').includes(validLast.portion) ? validLast.portion : '1/8',
  );
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [optionCount, setOptionCount] = useState<3 | 4>(profile?.lastOptionCount === 3 ? 3 : 4);
  const [ctaModal, setCtaModal] = useState<'quota_exhausted' | 'locked_feature' | null>(null);

  const isUmum = profile?.type === 'umum';
  const today = toLocalDateString(new Date());
  const remainingQuota = getUmumRemainingQuota(profile, today);
  const UMUM_ALLOWED_PORTIONS: readonly Portion[] = ['1/8', '1/4', '1/2_akhir'];

  const selection = useMemo<RangeSelection>(
    () =>
      category === 'juz30'
        ? { category: 'juz30', juz: 30, portion: juz30Portion }
        : { category: 'juz_lain', juz: juzLain, portion: juzLainPortion },
    [category, juz30Portion, juzLain, juzLainPortion],
  );

  const range = useMemo(() => resolveRange(selection, quranIndex), [selection]);
  const availability = useMemo(
    () => (mode ? modeAvailability(mode, selection, quranIndex, false) : { enabled: false }),
    [mode, selection],
  );
  const bankSize =
    mode && availability.enabled ? bankSizeForSelection(mode, selection, quranIndex, false) : 0;
  const choices = useMemo(() => countChoices(bankSize), [bankSize]);
  const effectiveCount = isCountAllowed(choices, selectedCount) ? selectedCount : defaultCount(choices);
  const canStart = mode !== null && availability.enabled && bankSize > 0;

  // Panaskan materi rentang yang sedang dipilih (jeda singkat agar tidak memuat
  // setiap ketukan pilihan) sehingga menekan "Mulai" tidak menunggu unduhan.
  useEffect(() => {
    if (!mode || !availability.enabled || !online) return;
    const timer = window.setTimeout(() => prefetchQuranSource(selection), 250);
    return () => window.clearTimeout(timer);
  }, [mode, availability.enabled, online, selection]);

  if (!mode) {
    return <Navigate to="/mode" replace />;
  }

  const startMeta = range ? surahMetaOf(range.start.s) : undefined;
  const endMeta = range ? surahMetaOf(range.end.s) : undefined;
  const activePortion = category === 'juz30' ? juz30Portion : juzLainPortion;
  const setActivePortion = (portion: Portion) => {
    if (category === 'juz30') setJuz30Portion(portion);
    else setJuzLainPortion(portion);
  };
  const portions = portionsForCategory(category);
  const disabledCounts = choices.options.filter((opt) => !opt.enabled);
  const maxAvailable = choices.available.length > 0 ? Math.max(...choices.available) : 0;

  const handleStart = () => {
    if (!canStart) return;
    if (isUmum && remainingQuota <= 0) {
      setCtaModal('quota_exhausted');
      return;
    }
    const cappedCount =
      isUmum && choices.forcedCount === null
        ? Math.min(effectiveCount, UMUM_MAX_SESSION_QUESTIONS, remainingQuota)
        : effectiveCount;
    const query = new URLSearchParams({
      mode,
      category: selection.category,
      juz: String(selection.juz),
      portion: selection.portion,
      count: choices.forcedCount !== null ? 'all' : String(cappedCount),
      options: String(optionCount),
    });
    navigate(`/main/baru?${query.toString()}`);
  };

  return (
    <PageShell>
      <PageBody className="justify-between">
        <div className="flex flex-col gap-gutter-xl">
          <BackHeader
            to="/mode"
            eyebrow={modeLabel(mode)}
            title="Pilih Rentang"
            backLabel="Kembali ke pilih mode"
          />

          {isUmum ? (
            <div
              role="status"
              className="ink-border flex items-center justify-between gap-gutter-sm rounded-card bg-yellow-surface px-gutter-md py-gutter-sm"
            >
              <span className="font-body text-body-md text-on-yellow-surface">
                Kuota Santri Umum hari ini:{' '}
                <strong className="font-label text-label-md tabular-nums">
                  {remainingQuota}/{UMUM_DAILY_QUOTA} soal
                </strong>
              </span>
              {remainingQuota <= 0 ? (
                <button
                  type="button"
                  onClick={() => setCtaModal('quota_exhausted')}
                  className="ink-border rounded-full bg-primary px-gutter-md py-gutter-xs font-label text-label-md text-on-primary"
                >
                  Gabung GenQuPa
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Kategori juz: Juz 30 atau Juz 1-29 */}
          <section aria-label="Pilihan juz" className="flex flex-col gap-gutter-md">
            <div
              role="group"
              aria-label="Kelompok juz"
              className="ink-border grid grid-cols-2 gap-gutter-sm rounded-full bg-mint-surface p-1"
            >
              <button
                type="button"
                aria-pressed={category === 'juz30'}
                onClick={() => setCategory('juz30')}
                className={`press inline-flex min-h-12 items-center justify-center rounded-full px-gutter-md font-label text-label-lg ${
                  category === 'juz30' ? 'ink-border bg-primary text-on-primary' : 'bg-mint-surface text-on-mint-surface'
                }`}
              >
                Juz 30
              </button>
              <button
                type="button"
                aria-pressed={category === 'juz_lain'}
                onClick={() => {
                  if (isUmum) {
                    setCtaModal('locked_feature');
                    return;
                  }
                  setCategory('juz_lain');
                }}
                className={`press inline-flex min-h-12 items-center justify-center gap-1 rounded-full px-gutter-md font-label text-label-lg ${
                  category === 'juz_lain'
                    ? 'ink-border bg-primary text-on-primary'
                    : 'bg-mint-surface text-on-mint-surface'
                }`}
              >
                <span>Juz 1-29</span>
                {isUmum ? (
                  <span className="material-symbols-outlined text-[16px] leading-none" aria-hidden="true">
                    lock
                  </span>
                ) : null}
              </button>
            </div>

            {/* Pratinjau rentang terpilih */}
            <StackedCard offset="highlight" className="flex items-center gap-gutter-md bg-surface p-gutter-lg">
              <div className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-yellow-surface">
                <span className="material-symbols-outlined text-[24px] leading-none text-on-surface" aria-hidden="true">
                  menu_book
                </span>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-title text-title-md text-on-surface">
                  {category === 'juz30' ? "Juz 'Amma (Juz 30)" : `Juz ${juzLain}`}
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  {startMeta && endMeta && range
                    ? `QS. ${startMeta.name} s.d. QS. ${endMeta.name} · ${range.ayahCount} ayat`
                    : 'Rentang belum tersedia'}
                </span>
              </div>
            </StackedCard>
          </section>

          {/* Nomor juz untuk Juz 1-29 */}
          {category === 'juz_lain' ? (
            <section aria-label="Nomor juz" className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-on-surface">Pilih nomor juz</h2>
              <div className="grid grid-cols-5 gap-gutter-sm min-[400px]:grid-cols-6" role="group" aria-label="Nomor juz 1 sampai 29">
                {Array.from({ length: 29 }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={juzLain === n}
                    aria-label={`Juz ${n}`}
                    onClick={() => setJuzLain(n)}
                    className={`press ink-border inline-flex min-h-12 items-center justify-center rounded-full font-label text-label-lg tabular-nums ${
                      juzLain === n
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface text-on-surface hover:bg-mint-surface'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {/* Porsi bagian */}
          <section aria-label="Porsi hafalan" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-on-surface">Porsi bagian</h2>
            <div className="flex flex-wrap gap-gutter-sm">
              {portions.map((portion) => {
                const active = activePortion === portion;
                const lockedForUmum = isUmum && !UMUM_ALLOWED_PORTIONS.includes(portion);
                return (
                  <button
                    key={portion}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (lockedForUmum) {
                        setCtaModal('locked_feature');
                        return;
                      }
                      setActivePortion(portion);
                    }}
                    className={`press ink-border inline-flex min-h-12 items-center justify-center gap-1 rounded-full px-gutter-lg font-label text-label-lg ${
                      active
                        ? 'bg-primary text-on-primary'
                        : lockedForUmum
                          ? 'border-dashed bg-surface-subtle text-on-surface-variant'
                          : 'bg-surface text-on-surface hover:bg-mint-surface'
                    }`}
                  >
                    <span>{PORTION_LABELS[portion]}</span>
                    {lockedForUmum ? (
                      <span className="material-symbols-outlined text-[16px] leading-none" aria-hidden="true">
                        lock
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Mode tidak tersedia untuk rentang ini (AC-16) */}
          {!availability.enabled ? (
            <div
              role="alert"
              className="ink-border flex items-start gap-gutter-sm rounded-card bg-pink-surface p-gutter-md"
            >
              <span className="material-symbols-outlined text-[22px] leading-none text-error" aria-hidden="true">
                info
              </span>
              <p className="font-body text-body-md text-on-surface">
                <strong className="font-title text-title-md">{modeLabel(mode)} belum bisa dimainkan di rentang ini.</strong>{' '}
                {availability.reason ?? 'Pilih rentang atau porsi lain.'}
              </p>
            </div>
          ) : null}

          {/* Jumlah soal: 10 (default), 20, 30, 50 */}
          <section aria-label="Jumlah soal" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-on-surface">Jumlah soal</h2>
            <div className="grid grid-cols-4 gap-gutter-sm" role="group" aria-label="Pilihan jumlah soal">
              {ALL_COUNTS.map((count) => {
                const option = choices.options.find((o) => o.count === count);
                const lockedForUmum = isUmum && count > UMUM_MAX_SESSION_QUESTIONS;
                const enabled = availability.enabled && option?.enabled === true && !lockedForUmum;
                const active = enabled && effectiveCount === count;
                const reason = lockedForUmum
                  ? 'Khusus Santri GenQuPa'
                  : (option?.reason ?? availability.reason);
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={!enabled && !lockedForUmum}
                    aria-pressed={active}
                    aria-label={enabled ? `${count} soal` : `${count} soal, nonaktif: ${reason ?? 'belum tersedia'}`}
                    title={enabled ? undefined : reason}
                    aria-describedby="count-note"
                    onClick={() => {
                      if (lockedForUmum) {
                        setCtaModal('locked_feature');
                        return;
                      }
                      setSelectedCount(count);
                    }}
                    className={`press ink-border inline-flex min-h-12 items-center justify-center gap-1 rounded-full font-label text-label-lg tabular-nums disabled:cursor-not-allowed ${
                      active
                        ? 'bg-primary text-on-primary'
                        : enabled
                          ? 'bg-surface text-on-surface hover:bg-mint-surface'
                          : 'border-dashed bg-surface-subtle text-on-surface-variant'
                    }`}
                  >
                    <span>{count}</span>
                    {lockedForUmum ? (
                      <span className="material-symbols-outlined text-[14px] leading-none" aria-hidden="true">
                        lock
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p id="count-note" className="font-body text-body-md text-on-surface-variant">
              {!availability.enabled
                ? 'Aktifkan mode dengan memilih rentang lain terlebih dahulu.'
                : choices.forcedCount !== null
                  ? `Bank soal rentang ini berisi ${bankSize} soal, jadi sesi memakai semua soal.`
                  : disabledCounts.length > 0
                    ? `Bank soal rentang ini berisi ${bankSize} soal. Pilihan di atas ${maxAvailable} soal belum tersedia.`
                    : `Bank soal rentang ini berisi ${bankSize} soal, cukup untuk semua pilihan.`}
            </p>
          </section>

          {/* Jumlah pilihan jawaban: 4 (default) atau 3 (FR-26) */}
          <section aria-label="Jumlah pilihan jawaban" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-on-surface">Jumlah pilihan jawaban</h2>
            <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Pilihan jumlah jawaban">
              {([4, 3] as const).map((n) => {
                const active = optionCount === n;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setOptionCount(n)}
                    className={`press ink-border inline-flex min-h-12 items-center justify-center rounded-full px-gutter-lg font-label text-label-lg tabular-nums ${
                      active ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface hover:bg-mint-surface'
                    }`}
                  >
                    {n} pilihan
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <footer className="flex flex-col gap-gutter-sm pb-gutter-sm pt-gutter-sm">
          <Button onClick={handleStart} disabled={!canStart} icon="play_arrow">
            Mulai
          </Button>
          {!canStart ? (
            <p className="text-center font-body text-body-md text-on-surface-variant">
              {availability.enabled
                ? 'Belum ada soal untuk rentang ini. Pilih rentang lain.'
                : `Pilih rentang lain agar mode ${modeLabel(mode)} aktif.`}
            </p>
          ) : (
            <p className="text-center font-body text-body-md text-on-surface-variant">
              {modeLabel(mode)} · {category === 'juz30' ? 'Juz 30' : `Juz ${juzLain}`} · {portionLabel(activePortion)},{' '}
              {choices.forcedCount !== null ? `${bankSize} soal` : `${effectiveCount} soal`}
            </p>
          )}
        </footer>
      </PageBody>
      <GenqupaCtaModal
        open={ctaModal !== null}
        reason={ctaModal ?? 'locked_feature'}
        onClose={() => setCtaModal(null)}
      />
    </PageShell>
  );
}
