import type { QuizMode, RangeSelection } from '../../types/quiz';
import type { AyahRef } from '../../types/quran';

export const RECENT_QUESTIONS_MAX = 60;

/** Format kunci riwayat soal: `surah:startAyah:mode`. */
export function recentKeyFor(mode: QuizMode, candidate: AyahRef): string {
  return `${candidate.s}:${candidate.a}:${mode}`;
}

export function juzScopeOf(selection: RangeSelection): string {
  if (selection.category === 'custom') {
    return `custom:${selection.juz}-${selection.endJuz ?? selection.juz}:${selection.startSurah ?? 'all'}-${selection.endSurah ?? 'all'}`;
  }
  return `${selection.category}:${selection.juz}:${selection.portion}`;
}

function storageKey(studentId: string, mode: QuizMode, selection: RangeSelection): string {
  return `hafidzquest.recent:${studentId}:${mode}:${juzScopeOf(selection)}`;
}

/**
 * Membaca daftar `recentQuestionKeys` (urut terlama -> terbaru, maks 60 item)
 * untuk kombinasi `student_id + mode + juzScope`.
 */
export function getRecentQuestionKeys(
  studentId: string,
  mode: QuizMode,
  selection: RangeSelection,
): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(studentId, mode, selection));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

/**
 * Menyimpan `recentQuestionKeys` terbaru (maks 60 item terakhir) dengan
 * mempertahankan urutan dari yang paling lama hingga paling baru.
 */
export function recordRecentQuestionKeys(
  studentId: string,
  mode: QuizMode,
  selection: RangeSelection,
  newKeys: string[],
): string[] {
  const prev = getRecentQuestionKeys(studentId, mode, selection);
  const newSet = new Set(newKeys);
  const merged = [...prev.filter((k) => !newSet.has(k)), ...newKeys];
  const trimmed =
    merged.length > RECENT_QUESTIONS_MAX
      ? merged.slice(merged.length - RECENT_QUESTIONS_MAX)
      : merged;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        storageKey(studentId, mode, selection),
        JSON.stringify(trimmed),
      );
    } catch {
      // Abaikan bila localStorage diblokir
    }
  }
  return trimmed;
}
