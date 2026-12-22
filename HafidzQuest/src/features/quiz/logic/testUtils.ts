// Bantuan tes: memuat data Al-Qur'an nyata hasil scripts/fetch-quran.mjs.
// Tidak ada teks ayat yang diketik di berkas tes (NFR-13).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import rawIndex from '../../../data/quran-index.json';
import type { QuranIndex, QuranSource, SurahText } from '../../../types/quran';
import type { Category, Portion, RangeSelection, StoredBank } from '../../../types/quiz';
import { createEmptyBank, bankKeyFor } from './session';

export const testIndex = rawIndex as unknown as QuranIndex;

const surahCache = new Map<number, SurahText>();

export function loadSurah(n: number): SurahText {
  const cached = surahCache.get(n);
  if (cached) return cached;
  const file = join(process.cwd(), 'public', 'data', 'surah', `${String(n).padStart(3, '0')}.json`);
  const text = JSON.parse(readFileSync(file, 'utf8')) as SurahText;
  if (text.nomor !== n || text.ayat.length !== text.jumlahAyat) {
    throw new Error(`Data surat ${n} tidak konsisten`);
  }
  surahCache.set(n, text);
  return text;
}

/** Sumber dengan semua surat termuat (untuk tes logika murni). */
export const fullSource: QuranSource = {
  index: testIndex,
  surah: (n) => loadSurah(n),
};

export function sel(category: Category, juz: number, portion: Portion): RangeSelection {
  return { category, juz, portion };
}

export const juz30 = (portion: Portion) => sel('juz30', 30, portion);
export const juzLain = (juz: number, portion: Portion) => sel('juz_lain', juz, portion);

export function makeBank(args: {
  profileId?: string;
  mode: StoredBank['mode'];
  selection: RangeSelection;
  questions: StoredBank['questions'];
  optionCount?: number;
  isChallenge?: boolean;
}): StoredBank {
  const profileId = args.profileId ?? 'profil-tes';
  const optionCount = args.optionCount ?? 4;
  const isChallenge = args.isChallenge ?? false;
  return createEmptyBank({
    key: bankKeyFor({ profileId, mode: args.mode, selection: args.selection, optionCount, isChallenge }),
    profileId,
    mode: args.mode,
    selection: args.selection,
    optionCount,
    isChallenge,
    source: 'equran.id',
    questions: args.questions,
    nowIso: '2026-12-21T08:00:00.000Z',
  });
}
