import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { Category, Portion, QuizMode, RangeSelection } from '../../../types/quiz';
import { PageBody, PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { Button } from '../../../components/Button';
import { GenqupaCtaModal } from '../../../components/GenqupaCtaModal';
import { QuizRulesModal, shouldSkipRulesModal } from '../../../components/quiz/QuizRulesModal';
import { StackedCard } from '../../../components/StackedCard';
import { unlockSfxAudio } from '../../../utils/quizSfx';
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
  resolveRange,
  surahScope,
  surahsInJuz,
} from '../logic/range';
import { modeLabel, portionLabel } from '../../../lib/quizLabels';
import { parseSurahRangePortion, surahRangePortion } from '../../../lib/surahRange';

function isQuizMode(value: string | undefined): value is QuizMode {
  return value === 'sambung_ayat' || value === 'sambung_surat' || value === 'tebak_surat';
}

interface SurahBounds {
  from: number;
  to: number;
}

function boundsForScope(category: Category, juz: number): SurahBounds {
  const scope = surahScope(category, juz, quranIndex);
  return { from: scope?.first ?? 78, to: scope?.last ?? 114 };
}

function initialBounds(selection: RangeSelection | null): SurahBounds {
  const category = selection?.category ?? 'juz30';
  const juz = category === 'juz_lain' ? (selection?.juz ?? 1) : 30;
  const scope = surahScope(category, juz, quranIndex);
  const range = selection ? parseSurahRangePortion(selection.portion) : null;
  if (scope && range && range.from >= scope.first && range.to <= scope.last) {
    return { from: range.from, to: range.to };
  }
  return boundsForScope(category, juz);
}

/** H-05 Pilih Rentang: kategori juz, nomor juz (1-29), pilihan surat (Full/rentang), jumlah soal, lalu Mulai. */
export function RangePage() {
  const params = useParams();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const online = useOnlineStatus();
  const mode = isQuizMode(params.mode) ? params.mode : null;

  const last = profile?.lastSelection;
  const validLast = last && isValidSelection(last) ? last : null;
  const lastIsLain = validLast?.category === 'juz_lain';
  const lastHasSurahRange = validLast ? parseSurahRangePortion(validLast.portion) !== null : false;

  const [category, setCategory] = useState<Category>(validLast?.category ?? 'juz30');
  const [juzLain, setJuzLain] = useState<number>(lastIsLain ? validLast.juz : 1);
  const [selectionMode, setSelectionMode] = useState<'full' | 'range'>(
    lastHasSurahRange ? 'range' : 'full',
  );
  const [surahBounds, setSurahBounds] = useState<SurahBounds>(() => initialBounds(validLast));
  const [customStartJuz, setCustomStartJuz] = useState<number>(
    validLast?.category === 'custom' ? validLast.juz : 30,
  );
  const [customEndJuz, setCustomEndJuz] = useState<number>(
    validLast?.category === 'custom' ? (validLast.endJuz ?? validLast.juz) : 30,
  );
  const [customStartSurah, setCustomStartSurah] = useState<number | undefined>(
    validLast?.category === 'custom' ? validLast.startSurah : undefined,
  );
  const [customEndSurah, setCustomEndSurah] = useState<number | undefined>(
    validLast?.category === 'custom' ? validLast.endSurah : undefined,
  );
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [optionCount, setOptionCount] = useState<3 | 4>(profile?.lastOptionCount === 3 ? 3 : 4);
  const [isExpertVoice, setIsExpertVoice] = useState<boolean>(false);
  const [ctaModal, setCtaModal] = useState<'quota_exhausted' | 'locked_feature' | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const isUmum = profile?.type === 'umum';
  const today = toLocalDateString(new Date());
  const remainingQuota = getUmumRemainingQuota(profile, today);
  const activeJuz = category === 'juz30' ? 30 : juzLain;
  const scope = useMemo(() => surahScope(category, activeJuz, quranIndex), [category, activeJuz]);
  const scopeSurahs = scope?.surahs ?? [];
  const fromSurah = Math.min(Math.max(surahBounds.from, scope?.first ?? 78), scope?.last ?? 114);
  const toSurah = Math.min(Math.max(surahBounds.to, fromSurah), scope?.last ?? 114);
  const portion: Portion =
    selectionMode === 'full' ? 'full' : surahRangePortion(fromSurah, toSurah);

  const selection = useMemo<RangeSelection>(() => {
    if (category === 'juz30') {
      return { category: 'juz30', juz: 30, portion };
    }
    if (category === 'custom') {
      return {
        category: 'custom',
        juz: customStartJuz,
        endJuz: customEndJuz,
        startSurah: customStartSurah,
        endSurah: customEndSurah,
        portion: 'full',
      };
    }
    return { category: 'juz_lain', juz: juzLain, portion };
  }, [category, portion, juzLain, customStartJuz, customEndJuz, customStartSurah, customEndSurah]);

  const startJuzSurahs = useMemo(
    () => surahsInJuz(customStartJuz, quranIndex),
    [customStartJuz],
  );
  const endJuzSurahs = useMemo(
    () => surahsInJuz(customEndJuz, quranIndex),
    [customEndJuz],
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
  const disabledCounts = choices.options.filter((opt) => !opt.enabled);
  const maxAvailable = choices.available.length > 0 ? Math.max(...choices.available) : 0;

  const resetBoundsFor = (nextCategory: Category, nextJuz: number) => {
    setSurahBounds(boundsForScope(nextCategory, nextJuz));
  };

  const handleFromChange = (value: number) => {
    const nextFrom = Math.min(Math.max(value, scope?.first ?? 78), scope?.last ?? 114);
    setSurahBounds((current) => ({
      from: nextFrom,
      to: Math.max(nextFrom, Math.min(Math.max(current.to, nextFrom), scope?.last ?? 114)),
    }));
  };

  const handleToChange = (value: number) => {
    const nextTo = Math.min(Math.max(value, scope?.first ?? 78), scope?.last ?? 114);
    setSurahBounds((current) => ({
      from: Math.min(Math.max(current.from, scope?.first ?? 78), nextTo),
      to: nextTo,
    }));
  };

  const navigateToPlay = () => {
    if (!canStart) return;
    unlockSfxAudio();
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
    if (selection.category === 'custom') {
      query.set('endJuz', String(selection.endJuz ?? selection.juz));
      if (selection.startSurah !== undefined) {
        query.set('startSurah', String(selection.startSurah));
      }
      if (selection.endSurah !== undefined) {
        query.set('endSurah', String(selection.endSurah));
      }
    }
    if (isExpertVoice) {
      query.set('expert', '1');
    }
    navigate(`/main/baru?${query.toString()}`);
  };

  const handleStart = () => {
    if (!canStart) return;
    if (isUmum && remainingQuota <= 0) {
      setCtaModal('quota_exhausted');
      return;
    }
    if (shouldSkipRulesModal()) {
      navigateToPlay();
      return;
    }
    setRulesOpen(true);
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

          {/* Kategori juz: Juz 30, Juz 1-29, atau Rentang Juz & Surat */}
          <section aria-label="Pilihan juz" className="flex flex-col gap-gutter-md">
            <div
              role="group"
              aria-label="Kelompok juz"
              className="ink-border grid grid-cols-3 gap-gutter-xs rounded-full bg-mint-surface p-1"
            >
              <button
                type="button"
                aria-pressed={category === 'juz30'}
                onClick={() => {
                  setCategory('juz30');
                  resetBoundsFor('juz30', 30);
                }}
                className={`press inline-flex min-h-12 items-center justify-center rounded-full px-gutter-sm font-label text-label-md sm:text-label-lg ${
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
                  resetBoundsFor('juz_lain', juzLain);
                }}
                className={`press inline-flex min-h-12 items-center justify-center gap-1 rounded-full px-gutter-sm font-label text-label-md sm:text-label-lg ${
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
              <button
                type="button"
                aria-pressed={category === 'custom'}
                onClick={() => {
                  if (isUmum) {
                    setCtaModal('locked_feature');
                    return;
                  }
                  setCategory('custom');
                }}
                className={`press inline-flex min-h-12 items-center justify-center gap-1 rounded-full px-gutter-sm font-label text-label-md sm:text-label-lg ${
                  category === 'custom'
                    ? 'ink-border bg-primary text-on-primary'
                    : 'bg-mint-surface text-on-mint-surface'
                }`}
              >
                <span>Juz &amp; Surat</span>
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
                  {category === 'juz30'
                    ? "Juz 'Amma (Juz 30)"
                    : category === 'custom'
                      ? customStartJuz === customEndJuz
                        ? `Juz ${customStartJuz}`
                        : `Juz ${customStartJuz} s.d. Juz ${customEndJuz}`
                      : `Juz ${juzLain}`}
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  {startMeta && endMeta && range
                    ? category === 'custom'
                      ? customStartJuz === customEndJuz
                        ? `QS. ${startMeta.name} s.d. QS. ${endMeta.name} (Juz ${customStartJuz}) · ${range.ayahCount} ayat`
                        : `QS. ${startMeta.name} (Juz ${customStartJuz}) s.d. QS. ${endMeta.name} (Juz ${customEndJuz}) · ${range.ayahCount} ayat`
                      : `QS. ${startMeta.name} s.d. QS. ${endMeta.name} · ${range.ayahCount} ayat`
                    : 'Rentang kosong atau tidak valid (pastikan Juz Akhir >= Juz Awal).'}
                </span>
              </div>
            </StackedCard>
          </section>

          {/* Rentang Juz & Surat (Awal ke Akhir) */}
          {category === 'custom' ? (
            <section aria-label="Rentang Juz dan Surat" className="flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-md text-on-surface">Rentang Juz &amp; Surat</h2>
              <div className="grid gap-gutter-md sm:grid-cols-2">
                {/* Awal */}
                <div className="ink-border flex flex-col gap-gutter-sm rounded-card bg-mint-surface p-gutter-md">
                  <span className="font-label text-label-md text-on-mint-surface">Awal</span>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="juz-awal" className="font-label text-label-md text-on-surface-variant">
                      Juz Awal
                    </label>
                    <select
                      id="juz-awal"
                      value={customStartJuz}
                      onChange={(e) => {
                        const nextJuz = Number(e.target.value);
                        setCustomStartJuz(nextJuz);
                        setCustomStartSurah(undefined);
                        if (customEndJuz < nextJuz) {
                          setCustomEndJuz(nextJuz);
                          setCustomEndSurah(undefined);
                        }
                      }}
                      className="ink-border min-h-11 rounded-field bg-surface px-gutter-md font-body text-body-md text-on-surface"
                    >
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                        <option key={j} value={j}>
                          Juz {j}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="surat-awal" className="font-label text-label-md text-on-surface-variant">
                      Surat Awal (opsional)
                    </label>
                    <select
                      id="surat-awal"
                      value={customStartSurah ?? ''}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : undefined;
                        setCustomStartSurah(val);
                        if (
                          val !== undefined &&
                          customEndJuz === customStartJuz &&
                          customEndSurah !== undefined &&
                          customEndSurah < val
                        ) {
                          setCustomEndSurah(val);
                        }
                      }}
                      className="ink-border min-h-11 rounded-field bg-surface px-gutter-md font-body text-body-md text-on-surface"
                    >
                      <option value="">Semua surat di Juz ini</option>
                      {startJuzSurahs.map((s) => (
                        <option key={s.n} value={s.n}>
                          {s.n}. {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Akhir */}
                <div className="ink-border flex flex-col gap-gutter-sm rounded-card bg-surface-subtle p-gutter-md">
                  <span className="font-label text-label-md text-on-surface">Akhir</span>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="juz-akhir" className="font-label text-label-md text-on-surface-variant">
                      Juz Akhir
                    </label>
                    <select
                      id="juz-akhir"
                      value={customEndJuz}
                      onChange={(e) => {
                        const nextEnd = Number(e.target.value);
                        setCustomEndJuz(nextEnd);
                        setCustomEndSurah(undefined);
                      }}
                      className="ink-border min-h-11 rounded-field bg-surface px-gutter-md font-body text-body-md text-on-surface"
                    >
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                        <option key={j} value={j} disabled={j < customStartJuz}>
                          Juz {j}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="surat-akhir" className="font-label text-label-md text-on-surface-variant">
                      Surat Akhir (opsional)
                    </label>
                    <select
                      id="surat-akhir"
                      value={customEndSurah ?? ''}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : undefined;
                        setCustomEndSurah(val);
                      }}
                      className="ink-border min-h-11 rounded-field bg-surface px-gutter-md font-body text-body-md text-on-surface"
                    >
                      <option value="">Semua surat di Juz ini</option>
                      {endJuzSurahs.map((s) => (
                        <option
                          key={s.n}
                          value={s.n}
                          disabled={
                            customEndJuz === customStartJuz &&
                            customStartSurah !== undefined &&
                            s.n < customStartSurah
                          }
                        >
                          {s.n}. {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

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
                    onClick={() => {
                      setJuzLain(n);
                      resetBoundsFor('juz_lain', n);
                    }}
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

          {/* Pilihan surat: Full atau rentang surat (Juz 30 / Juz 1-29) */}
          {category !== 'custom' ? (
            <section aria-label="Pilihan surat" className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-on-surface">Pilih surat</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Pilih seluruh {category === 'juz30' ? 'Juz 30' : `Juz ${juzLain}`} atau tentukan sendiri dari
                surat apa sampai surat apa sesuai hafalanmu.
              </p>
              <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Cara memilih surat">
                <button
                  type="button"
                  aria-pressed={selectionMode === 'full'}
                  onClick={() => setSelectionMode('full')}
                  className={`press ink-border inline-flex min-h-12 items-center justify-center rounded-full px-gutter-lg font-label text-label-lg ${
                    selectionMode === 'full'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface text-on-surface hover:bg-mint-surface'
                  }`}
                >
                  Full
                </button>
                <button
                  type="button"
                  aria-pressed={selectionMode === 'range'}
                  onClick={() => setSelectionMode('range')}
                  className={`press ink-border inline-flex min-h-12 items-center justify-center rounded-full px-gutter-lg font-label text-label-lg ${
                    selectionMode === 'range'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface text-on-surface hover:bg-mint-surface'
                  }`}
                >
                  Pilih rentang surat
                </button>
              </div>

              {selectionMode === 'range' ? (
                <div className="grid grid-cols-1 gap-gutter-md min-[400px]:grid-cols-2">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">Dari surat</span>
                    <select
                      aria-label="Surat awal"
                      value={fromSurah}
                      onChange={(event) => handleFromChange(Number(event.target.value))}
                      className="ink-border min-h-12 w-full rounded-field bg-surface px-gutter-md py-gutter-sm font-body text-body-md text-on-surface"
                    >
                      {scopeSurahs.map((s) => (
                        <option key={s} value={s}>
                          {s}. {surahMetaOf(s)?.name ?? `Surat ${s}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">Sampai surat</span>
                    <select
                      aria-label="Surat akhir"
                      value={toSurah}
                      onChange={(event) => handleToChange(Number(event.target.value))}
                      className="ink-border min-h-12 w-full rounded-field bg-surface px-gutter-md py-gutter-sm font-body text-body-md text-on-surface"
                    >
                      {scopeSurahs.map((s) => (
                        <option key={s} value={s}>
                          {s}. {surahMetaOf(s)?.name ?? `Surat ${s}`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : (
                <p className="ink-border rounded-card bg-surface-subtle px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant">
                  Seluruh bagian {category === 'juz30' ? 'Juz 30' : `Juz ${juzLain}`} akan dimainkan.
                </p>
              )}
            </section>
          ) : null}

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
                {availability.reason ?? 'Pilih rentang surat lain.'}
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

          {/* Mode Jawaban: Pilihan Ganda atau Mode Expert (Suara) */}
          <section aria-label="Mode jawaban" className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-on-surface">Mode jawaban</h2>
            <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Pilihan mode jawaban">
              <button
                type="button"
                aria-pressed={!isExpertVoice}
                onClick={() => setIsExpertVoice(false)}
                className={`press ink-border inline-flex min-h-12 items-center justify-center rounded-full px-gutter-lg font-label text-label-lg ${
                  !isExpertVoice ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface hover:bg-mint-surface'
                }`}
              >
                Pilihan ganda
              </button>
              <button
                type="button"
                aria-pressed={isExpertVoice}
                onClick={() => setIsExpertVoice(true)}
                className={`press ink-border inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full px-gutter-lg font-label text-label-lg ${
                  isExpertVoice ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface hover:bg-mint-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[18px] leading-none" aria-hidden="true">
                  mic
                </span>
                <span>Mode Expert (Suara)</span>
              </button>
            </div>
          </section>

          {/* Jumlah pilihan jawaban: 4 (default) atau 3 (FR-26) */}
          {!isExpertVoice ? (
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
          ) : null}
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
              {modeLabel(mode)} ·{' '}
              {category === 'juz30'
                ? 'Juz 30'
                : category === 'custom'
                  ? customStartJuz === customEndJuz
                    ? `Juz ${customStartJuz}`
                    : `Juz ${customStartJuz} s.d. Juz ${customEndJuz}`
                  : `Juz ${juzLain}`}{' '}
              · {portionLabel(selection.portion)},{' '}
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
      <QuizRulesModal
        open={rulesOpen}
        mode={mode}
        rangeSummary={
          startMeta && endMeta && range
            ? `QS. ${startMeta.name} s.d. QS. ${endMeta.name} (${range.ayahCount} ayat)`
            : 'Rentang terpilih'
        }
        questionCount={
          choices.forcedCount !== null
            ? bankSize
            : isUmum
              ? Math.min(effectiveCount, UMUM_MAX_SESSION_QUESTIONS, remainingQuota)
              : effectiveCount
        }
        variant="prestart"
        onStart={() => {
          setRulesOpen(false);
          navigateToPlay();
        }}
        onClose={() => setRulesOpen(false)}
      />
    </PageShell>
  );
}
