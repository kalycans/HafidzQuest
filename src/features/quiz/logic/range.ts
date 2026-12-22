import type { QuranIndex, RubInfo, SurahMeta } from '../../../types/quran';
import type {
  Category,
  CountChoices,
  ModeAvailability,
  Portion,
  QuizMode,
  RangeSelection,
  StandardPortion,
} from '../../../types/quiz';
import { parseSurahRangePortion } from '../../../lib/surahRange';

// Rentang hafalan dan syarat mode (FR-04, FR-07, FR-08, FR-30, BR-13, BR-14, BR-16, AC-04, AC-16, AC-20).
// Batas rub' dan hizb berasal dari metadata mushaf (QuranIndex.rubs), tidak diketik manual.

export const BANK_TARGET = 60;
export const ALL_COUNTS = [10, 20, 30, 50] as const;
export const ALL_MODES: readonly QuizMode[] = ['sambung_ayat', 'sambung_surat', 'tebak_surat'];

export const JUZ_30 = 30;
export const LAST_RUB = 240;
export const FIRST_SURAH = 1;
export const LAST_SURAH = 114;
export const AN_NAS = 114;
export const AN_NABA = 78;
export const AL_INSYIQAQ = 84;
export const AL_BURUJ = 85;

/** Pilihan porsi lama; tetap diterima agar riwayat dan pilihan terakhir tetap terbaca. */
export function portionsForCategory(category: Category): StandardPortion[] {
  if (category === 'juz30') return ['1/8', '1/4', '1/2_awal', '1/2_akhir', 'full'];
  if (category === 'custom') return ['full'];
  return ['1/8', '1/4', '1/2_awal', 'full'];
}

/** Mengambil 8 rub' pembentuk Juz j (1..30). */
export function rubsForJuz(juz: number, index: QuranIndex): RubInfo[] {
  if (!Number.isInteger(juz) || juz < 1 || juz > 30) return [];
  const base = (juz - 1) * 8 + 1;
  return index.rubs.filter((r) => r.rub >= base && r.rub <= base + 7).sort((x, y) => x.rub - y.rub);
}

/** Daftar surat yang seluruhnya atau sebagian berada di dalam Juz j (termasuk surat lintas juz). */
export function surahsInJuz(juz: number, index: QuranIndex): SurahMeta[] {
  const rubs = rubsForJuz(juz, index);
  if (rubs.length === 0) return [];
  const firstSurah = rubs[0].start[0];
  const lastSurah = rubs[rubs.length - 1].end[0];
  return index.surahs.filter((s) => s.n >= firstSurah && s.n <= lastSurah);
}

export function isValidSelection(selection: RangeSelection): boolean {
  const { category, juz, portion } = selection;
  if (!Number.isInteger(juz)) return false;
  if (category === 'juz30') {
    if (juz !== JUZ_30) return false;
  } else if (category === 'juz_lain') {
    if (juz < 1 || juz > 29) return false;
  } else if (category === 'custom') {
    if (juz < 1 || juz > 30) return false;
    const endJuz = selection.endJuz ?? juz;
    if (!Number.isInteger(endJuz) || endJuz < juz || endJuz > 30) return false;
    if (selection.startSurah !== undefined && (!Number.isInteger(selection.startSurah) || selection.startSurah < 1 || selection.startSurah > LAST_SURAH)) {
      return false;
    }
    if (selection.endSurah !== undefined && (!Number.isInteger(selection.endSurah) || selection.endSurah < 1 || selection.endSurah > LAST_SURAH)) {
      return false;
    }
  } else {
    return false;
  }
  if (portionsForCategory(category).includes(portion as StandardPortion)) return true;
  const surahRange = parseSurahRangePortion(portion);
  if (!surahRange) return false;
  if (category === 'juz30') {
    return surahRange.from >= AN_NABA && surahRange.to <= LAST_SURAH;
  }
  return true;
}

export function surahMeta(index: QuranIndex, s: number): SurahMeta | undefined {
  const meta = index.surahs[s - 1];
  return meta && meta.n === s ? meta : undefined;
}

export interface ResolvedRange {
  selection: RangeSelection;
  /** Rub' yang membentuk rentang; kosong untuk rentang per surat. */
  rubs: RubInfo[];
  /** Nomor surat yang ayatnya ada di dalam rentang, urut naik. */
  surahs: number[];
  start: { s: number; a: number };
  end: { s: number; a: number };
  ayahCount: number;
  /** true bila rentang ditentukan per surat utuh. */
  bySurah: boolean;
  contains(s: number, a: number): boolean;
}

export interface SurahScope {
  first: number;
  last: number;
  surahs: number[];
}

/** Rentang surat yang bisa dipilih untuk kategori dan juz tertentu. */
export function surahScope(category: Category, juz: number, index: QuranIndex): SurahScope | null {
  if (!Number.isInteger(juz)) return null;
  let first: number;
  let last: number;
  if (category === 'juz30') {
    if (juz !== JUZ_30) return null;
    first = AN_NABA;
    last = LAST_SURAH;
  } else if (category === 'juz_lain') {
    if (juz < 1 || juz > 29) return null;
    const rubs = index.rubs.filter((r) => r.juz === juz);
    if (rubs.length === 0) return null;
    first = Math.min(...rubs.map((r) => r.start[0]));
    last = Math.max(...rubs.map((r) => r.end[0]));
  } else {
    return null;
  }
  const surahs: number[] = [];
  for (let s = first; s <= last; s++) {
    if (!surahMeta(index, s)) return null;
    surahs.push(s);
  }
  return { first, last, surahs };
}

function ayahInRange(start: { s: number; a: number }, end: { s: number; a: number }, s: number, a: number) {
  if (s < start.s || s > end.s) return false;
  if (s === start.s && a < start.a) return false;
  if (s === end.s && a > end.a) return false;
  return true;
}

/** Daftar rub' untuk pilihan porsi. Kosong untuk rentang surat. */
export function rubsForSelection(selection: RangeSelection, index: QuranIndex): RubInfo[] {
  if (!isValidSelection(selection)) return [];
  if (parseSurahRangePortion(selection.portion)) return [];
  if (selection.category === 'juz30') {
    // 1/8 Juz 30 = 1 rub' terakhir, dihitung dari An-Nas ke belakang; 1/4 = 2 rub' terakhir.
    const firstRub =
      selection.portion === '1/8' ? LAST_RUB : selection.portion === '1/4' ? LAST_RUB - 1 : null;
    if (firstRub === null) return [];
    return index.rubs.filter((r) => r.rub >= firstRub && r.rub <= LAST_RUB).sort((x, y) => x.rub - y.rub);
  }
  // Juz 1-29: juz j mencakup rub' (j-1)*8+1 s.d. j*8.
  const base = (selection.juz - 1) * 8 + 1;
  const span =
    selection.portion === '1/8'
      ? 1
      : selection.portion === '1/4'
        ? 2
        : selection.portion === '1/2_awal'
          ? 4
          : 8;
  return index.rubs.filter((r) => r.rub >= base && r.rub <= base + span - 1).sort((x, y) => x.rub - y.rub);
}

function surahSpanForJuz30(portion: Portion): [number, number] | null {
  if (portion === '1/2_awal') return [AN_NABA, AL_INSYIQAQ];
  if (portion === '1/2_akhir') return [AL_BURUJ, LAST_SURAH];
  if (portion === 'full') return [AN_NABA, LAST_SURAH];
  return null;
}

function resolveSurahSpan(
  selection: RangeSelection,
  from: number,
  to: number,
  index: QuranIndex,
): ResolvedRange | null {
  const surahs: number[] = [];
  let ayahCount = 0;
  for (let s = from; s <= to; s++) {
    const meta = surahMeta(index, s);
    if (!meta) return null;
    surahs.push(s);
    ayahCount += meta.count;
  }
  const endMeta = surahMeta(index, to)!;
  return {
    selection,
    rubs: [],
    surahs,
    start: { s: from, a: 1 },
    end: { s: to, a: endMeta.count },
    ayahCount,
    bySurah: true,
    contains: (s, a) => s >= from && s <= to && a >= 1 && a <= (surahMeta(index, s)?.count ?? 0),
  };
}

export function resolveRange(selection: RangeSelection, index: QuranIndex): ResolvedRange | null {
  if (!isValidSelection(selection)) return null;

  if (selection.category === 'custom') {
    const startJuz = selection.juz;
    const endJuz = selection.endJuz ?? startJuz;
    const startRubs = rubsForJuz(startJuz, index);
    const endRubs = rubsForJuz(endJuz, index);
    if (startRubs.length === 0 || endRubs.length === 0) return null;

    const validStartSurahs = surahsInJuz(startJuz, index);
    const validEndSurahs = surahsInJuz(endJuz, index);

    const firstStartRub = startRubs[0];
    const lastEndRub = endRubs[endRubs.length - 1];

    let start: { s: number; a: number };
    if (selection.startSurah !== undefined) {
      if (!validStartSurahs.some((m) => m.n === selection.startSurah)) return null;
      start =
        selection.startSurah === firstStartRub.start[0]
          ? { s: firstStartRub.start[0], a: firstStartRub.start[1] }
          : { s: selection.startSurah, a: 1 };
    } else {
      start = { s: firstStartRub.start[0], a: firstStartRub.start[1] };
    }

    let end: { s: number; a: number };
    if (selection.endSurah !== undefined) {
      if (!validEndSurahs.some((m) => m.n === selection.endSurah)) return null;
      const endMeta = surahMeta(index, selection.endSurah);
      if (!endMeta) return null;
      end =
        selection.endSurah === lastEndRub.end[0]
          ? { s: lastEndRub.end[0], a: lastEndRub.end[1] }
          : { s: selection.endSurah, a: endMeta.count };
    } else {
      end = { s: lastEndRub.end[0], a: lastEndRub.end[1] };
    }

    if (start.s > end.s || (start.s === end.s && start.a > end.a)) return null;

    const surahs: number[] = [];
    let ayahCount = 0;
    for (let s = start.s; s <= end.s; s++) {
      const meta = surahMeta(index, s);
      if (!meta) return null;
      surahs.push(s);
      const fromA = s === start.s ? start.a : 1;
      const toA = s === end.s ? end.a : meta.count;
      ayahCount += Math.max(0, toA - fromA + 1);
    }

    const rubs = index.rubs
      .filter((r) => r.rub >= startRubs[0].rub && r.rub <= endRubs[endRubs.length - 1].rub)
      .sort((x, y) => x.rub - y.rub);

    return {
      selection,
      rubs,
      surahs,
      start,
      end,
      ayahCount,
      bySurah: selection.startSurah !== undefined || selection.endSurah !== undefined,
      contains: (s, a) => ayahInRange(start, end, s, a),
    };
  }

  const surahRange = parseSurahRangePortion(selection.portion);
  if (surahRange) {
    const scope = surahScope(selection.category, selection.juz, index);
    if (!scope || surahRange.from < scope.first || surahRange.to > scope.last) return null;
    return resolveSurahSpan(selection, surahRange.from, surahRange.to, index);
  }

  if (selection.category === 'juz30') {
    const span = surahSpanForJuz30(selection.portion);
    if (span) return resolveSurahSpan(selection, span[0], span[1], index);
  }

  const rubs = rubsForSelection(selection, index);
  if (rubs.length === 0) return null;
  const start = { s: rubs[0].start[0], a: rubs[0].start[1] };
  const last = rubs[rubs.length - 1];
  const end = { s: last.end[0], a: last.end[1] };
  const surahs: number[] = [];
  for (let s = start.s; s <= end.s; s++) surahs.push(s);
  const ayahCount = rubs.reduce((sum, r) => sum + r.count, 0);
  return {
    selection,
    rubs,
    surahs,
    start,
    end,
    ayahCount,
    bySurah: false,
    contains: (s, a) => ayahInRange(start, end, s, a),
  };
}

/** Surat yang akhirnya (ayat terakhirnya) masuk rentang dan boleh menjadi soal Sambung Surat. */
export function eligibleEndingSurahs(range: ResolvedRange, index: QuranIndex): number[] {
  const out: number[] = [];
  for (const s of range.surahs) {
    if (s === AN_NAS) continue; // BR-14
    const meta = surahMeta(index, s);
    if (!meta) continue;
    // Ayat terakhir surat harus berada di dalam rentang.
    if (range.contains(s, meta.count)) out.push(s);
  }
  return out;
}

/**
 * Pilihan jumlah soal berdasarkan ukuran bank (FR-09, BR-18, AC-19, AC-20).
 * Bank < 10: sesi memakai semua soal (forcedCount). Bank >= 10: hanya jumlah yang <= ukuran bank.
 */
export function countChoices(bankSize: number): CountChoices {
  if (bankSize < 10) {
    return {
      available: [],
      options: ALL_COUNTS.map((count) => ({
        count,
        enabled: false,
        reason: `Bank soal untuk rentang ini hanya berisi ${bankSize} soal.`,
      })),
      forcedCount: Math.max(0, bankSize),
    };
  }
  const available = ALL_COUNTS.filter((c) => c <= bankSize);
  return {
    available: [...available],
    options: ALL_COUNTS.map((count) =>
      count <= bankSize
        ? { count, enabled: true }
        : {
            count,
            enabled: false,
            reason: `Bank soal untuk rentang ini berisi ${bankSize} soal, belum cukup untuk ${count} soal.`,
          },
    ),
    forcedCount: null,
  };
}

export function defaultCount(choices: CountChoices): number {
  if (choices.forcedCount !== null) return choices.forcedCount;
  return choices.available.includes(10) ? 10 : (choices.available[0] ?? 0);
}

export function isCountAllowed(choices: CountChoices, count: number): boolean {
  if (choices.forcedCount !== null) return count === choices.forcedCount;
  return choices.available.includes(count);
}

/** Ketersediaan mode untuk rentang tertentu (FR-08, BR-16, AC-16). */
export function modeAvailability(
  mode: QuizMode,
  selection: RangeSelection,
  index: QuranIndex,
  isChallenge = false,
): ModeAvailability {
  const range = resolveRange(selection, index);
  if (!range) return { enabled: false, reason: 'Rentang hafalan belum dipilih.' };

  if (mode === 'sambung_surat') {
    const endings = eligibleEndingSurahs(range, index);
    if (endings.length === 0) {
      return {
        enabled: false,
        reason: 'Belum ada akhir surat yang bisa ditanyakan di rentang ini. Pilih rentang surat lain.',
      };
    }
    return { enabled: true };
  }

  if (mode === 'tebak_surat') {
    let count = 0;
    const { duplicates, basmalah } = duplicateAndBasmalahSets(index);
    const surahsWithCandidate = new Set<number>();
    for (const s of range.surahs) {
      const meta = surahMeta(index, s);
      if (!meta) continue;
      for (let a = 1; a <= meta.count; a++) {
        if (!range.contains(s, a)) continue;
        if (basmalah.has(`${s}:${a}`) || duplicates.has(`${s}:${a}`)) continue;
        count++;
        surahsWithCandidate.add(s);
      }
    }
    if (count === 0 || surahsWithCandidate.size < 2) {
      return { enabled: false, reason: 'Butuh minimal 2 surat dalam rentang ini.' };
    }
    return { enabled: true };
  }

  // sambung_ayat: butuh ayat yang bukan ayat terakhir surat dan masih punya ayat lanjutan di rentang.
  const { duplicates, basmalah } = duplicateAndBasmalahSets(index);
  for (const s of range.surahs) {
    const meta = surahMeta(index, s);
    if (!meta) continue;
    for (let a = 1; a < meta.count; a++) {
      if (!range.contains(s, a) || !range.contains(s, a + 1)) continue;
      if (basmalah.has(`${s}:${a}`) || basmalah.has(`${s}:${a + 1}`)) continue;
      if (isChallenge && (duplicates.has(`${s}:${a}`) || duplicates.has(`${s}:${a + 1}`))) continue;
      return { enabled: true };
    }
  }
  return { enabled: false, reason: 'Belum ada ayat lanjutan yang bisa ditanyakan di rentang ini.' };
}

export function allModeAvailability(
  selection: RangeSelection,
  index: QuranIndex,
  isChallenge = false,
): Record<QuizMode, ModeAvailability> {
  return {
    sambung_ayat: modeAvailability('sambung_ayat', selection, index, isChallenge),
    sambung_surat: modeAvailability('sambung_surat', selection, index, isChallenge),
    tebak_surat: modeAvailability('tebak_surat', selection, index, isChallenge),
  };
}

function duplicateAndBasmalahSets(index: QuranIndex) {
  return {
    duplicates: new Set(index.duplicateAyahs.map(([s, a]) => `${s}:${a}`)),
    basmalah: new Set(index.basmalahAyahs.map(([s, a]) => `${s}:${a}`)),
  };
}
