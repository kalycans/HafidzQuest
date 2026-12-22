import type { QuizMode } from '../../../types/quiz';
import type { GameSessionRecord, WrongItemRecord } from '../../../services/supabase/auth';

// Perhitungan progres dashboard admin (FR-19, FR-20, FR-21, BR-07).
// Fungsi murni tanpa React/DOM agar mudah diuji dan dipakai ulang oleh Superadmin maupun Guru.

export interface SessionAnswerRecord {
  questionNo?: number;
  questionKey?: string;
  surahNumber?: number | null;
  ayahNumber?: number | null;
  selectedSurah?: number | null;
  selectedAyah?: number | null;
  isCorrect?: boolean;
  answeredAt?: string;
  label?: string;
  promptText?: string;
  selectedText?: string;
  correctText?: string;
}

export interface ProgressFilter {
  /** Tanggal awal inklusif, format YYYY-MM-DD. */
  from?: string;
  /** Tanggal akhir inklusif, format YYYY-MM-DD. */
  to?: string;
  mode?: QuizMode | 'all';
}

export interface ProgressSummary {
  totalSessions: number;
  totalQuestions: number;
  totalCorrect: number;
  /** Akurasi gabungan: total benar / total soal dijawab (BR-07). */
  accuracyPercent: number;
  activeDays: number;
  lanternDays: number;
  lastPlayedAt: string | null;
}

export interface ModeRangeProgress {
  key: string;
  mode: string;
  juz: number;
  portion: string;
  sessions: number;
  questions: number;
  correct: number;
  accuracyPercent: number;
  lastPlayedAt: string | null;
}

export interface SurahAccuracy {
  surahNumber: number;
  total: number;
  correct: number;
  accuracyPercent: number;
}

export interface WrongVerseStat {
  key: string;
  label: string;
  promptText: string;
  correctText: string;
  wrongCount: number;
  surahNumber?: number;
  ayahNumber?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function normalizeAnswers(value: unknown): SessionAnswerRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord) as SessionAnswerRecord[];
}

export function normalizeWrongItems(value: unknown): WrongItemRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord) as WrongItemRecord[];
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Tanggal lokal perangkat (BR-10). Memakai local_date dari server bila tersedia. */
export function localDateKey(session: Pick<GameSessionRecord, 'played_at' | 'local_date'>): string {
  if (typeof session.local_date === 'string' && session.local_date.length >= 10) {
    return session.local_date.slice(0, 10);
  }
  const date = new Date(session.played_at);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function filterSessions(
  sessions: GameSessionRecord[],
  filter: ProgressFilter,
): GameSessionRecord[] {
  const from = filter.from?.trim() || '';
  const to = filter.to?.trim() || '';
  const mode = filter.mode && filter.mode !== 'all' ? filter.mode : null;

  return sessions.filter((session) => {
    if (mode && session.mode !== mode) return false;
    const date = localDateKey(session);
    if (from && date && date < from) return false;
    if (to && date && date > to) return false;
    return true;
  });
}

export function summarizeProgress(sessions: GameSessionRecord[]): ProgressSummary {
  let totalQuestions = 0;
  let totalCorrect = 0;
  let lanternDays = 0;
  let lastPlayedAt: string | null = null;
  const activeDates = new Set<string>();

  for (const session of sessions) {
    const questions = Math.max(0, Number(session.question_count) || 0);
    const correct = Math.max(0, Math.min(questions, Number(session.correct_count) || 0));
    totalQuestions += questions;
    totalCorrect += correct;

    const date = localDateKey(session);
    if (date) activeDates.add(date);
    if (session.lantern_lit) lanternDays += 1;

    if (!lastPlayedAt || session.played_at > lastPlayedAt) {
      lastPlayedAt = session.played_at;
    }
  }

  return {
    totalSessions: sessions.length,
    totalQuestions,
    totalCorrect,
    accuracyPercent:
      totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
    activeDays: activeDates.size,
    lanternDays,
    lastPlayedAt,
  };
}

export function groupProgressByModeRange(sessions: GameSessionRecord[]): ModeRangeProgress[] {
  const groups = new Map<
    string,
    {
      mode: string;
      juz: number;
      portion: string;
      sessions: number;
      questions: number;
      correct: number;
      lastPlayedAt: string | null;
    }
  >();

  for (const session of sessions) {
    const key = `${session.mode}|${session.juz}|${session.portion}`;
    const questions = Math.max(0, Number(session.question_count) || 0);
    const correct = Math.max(0, Math.min(questions, Number(session.correct_count) || 0));
    const current = groups.get(key);
    if (current) {
      current.sessions += 1;
      current.questions += questions;
      current.correct += correct;
      if (!current.lastPlayedAt || session.played_at > current.lastPlayedAt) {
        current.lastPlayedAt = session.played_at;
      }
    } else {
      groups.set(key, {
        mode: session.mode,
        juz: session.juz,
        portion: session.portion,
        sessions: 1,
        questions,
        correct,
        lastPlayedAt: session.played_at,
      });
    }
  }

  return [...groups.entries()]
    .map(([key, value]) => ({
      key,
      ...value,
      accuracyPercent:
        value.questions > 0 ? Math.round((value.correct / value.questions) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.sessions !== a.sessions) return b.sessions - a.sessions;
      if (a.mode !== b.mode) return a.mode.localeCompare(b.mode);
      if (a.juz !== b.juz) return a.juz - b.juz;
      return a.portion.localeCompare(b.portion);
    });
}

export function accuracyBySurah(sessions: GameSessionRecord[]): SurahAccuracy[] {
  const map = new Map<number, { total: number; correct: number }>();

  for (const session of sessions) {
    for (const answer of normalizeAnswers(session.answers)) {
      const surahNumber = Number(answer.surahNumber);
      if (!Number.isFinite(surahNumber) || surahNumber <= 0) continue;
      if (typeof answer.isCorrect !== 'boolean') continue;
      const current = map.get(surahNumber) ?? { total: 0, correct: 0 };
      current.total += 1;
      if (answer.isCorrect) current.correct += 1;
      map.set(surahNumber, current);
    }
  }

  return [...map.entries()]
    .map(([surahNumber, value]) => ({
      surahNumber,
      total: value.total,
      correct: value.correct,
      accuracyPercent:
        value.total > 0 ? Math.round((value.correct / value.total) * 100) : 0,
    }))
    .sort((a, b) => a.surahNumber - b.surahNumber);
}

export function topWrongVerses(sessions: GameSessionRecord[], limit = 10): WrongVerseStat[] {
  const map = new Map<string, WrongVerseStat>();

  const add = (stat: Omit<WrongVerseStat, 'wrongCount'>) => {
    const current = map.get(stat.key);
    if (current) {
      current.wrongCount += 1;
      if (!current.label && stat.label) current.label = stat.label;
      if (!current.promptText && stat.promptText) current.promptText = stat.promptText;
      if (!current.correctText && stat.correctText) current.correctText = stat.correctText;
    } else {
      map.set(stat.key, { ...stat, wrongCount: 1 });
    }
  };

  for (const session of sessions) {
    const answers = normalizeAnswers(session.answers);
    if (answers.length > 0) {
      for (const answer of answers) {
        if (answer.isCorrect !== false) continue;
        const surahNumber =
          typeof answer.surahNumber === 'number' && answer.surahNumber > 0
            ? answer.surahNumber
            : undefined;
        const ayahNumber =
          typeof answer.ayahNumber === 'number' && answer.ayahNumber > 0
            ? answer.ayahNumber
            : undefined;
        const label = answer.label?.trim() || '';
        const correctText = answer.correctText?.trim() || '';
        const promptText = answer.promptText?.trim() || '';
        const key =
          surahNumber && ayahNumber
            ? `ayat:${surahNumber}:${ayahNumber}`
            : `soal:${label || correctText || promptText || answer.questionNo || 'tanpa-label'}`;
        add({ key, label, promptText, correctText, surahNumber, ayahNumber });
      }
      continue;
    }

    // Data lama belum memiliki kolom answers: pakai wrong_items dari sesi.
    for (const item of normalizeWrongItems(session.wrong_items)) {
      const label = item.label?.trim() || '';
      const correctText = item.correctText?.trim() || '';
      const promptText = item.promptText?.trim() || '';
      const key = `soal:${label || correctText || promptText || item.questionNo || 'tanpa-label'}`;
      add({ key, label, promptText, correctText });
    }
  }

  return [...map.values()]
    .sort((a, b) => {
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return a.label.localeCompare(b.label);
    })
    .slice(0, Math.max(0, limit));
}
