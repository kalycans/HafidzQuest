import { describe, expect, it } from 'vitest';
import type { GameSessionRecord } from '../../../services/supabase/auth';
import {
  accuracyBySurah,
  filterSessions,
  groupProgressByModeRange,
  localDateKey,
  summarizeProgress,
  topWrongVerses,
} from './progress';

function session(overrides: Partial<GameSessionRecord> = {}): GameSessionRecord {
  return {
    id: 's-1',
    student_id: 'st-1',
    client_session_id: 'c-1',
    mode: 'sambung_ayat',
    category: 'juz30',
    juz: 30,
    portion: '1/2_akhir',
    question_count: 10,
    correct_count: 8,
    score: 80,
    accuracy_percent: 80,
    lantern_lit: true,
    wrong_items: [],
    played_at: '2026-12-20T10:00:00.000Z',
    local_date: '2026-12-20',
    ...overrides,
  };
}

describe('progres dashboard admin', () => {
  it('menghitung akurasi gabungan sesuai BR-07 (total benar / total soal dijawab)', () => {
    const sessions = [
      session({ id: 'a', question_count: 10, correct_count: 10, local_date: '2026-12-20' }),
      session({ id: 'b', question_count: 10, correct_count: 5, local_date: '2026-12-21' }),
      session({ id: 'c', question_count: 20, correct_count: 15, local_date: '2026-12-21' }),
    ];

    const summary = summarizeProgress(sessions);
    expect(summary.totalSessions).toBe(3);
    expect(summary.totalQuestions).toBe(40);
    expect(summary.totalCorrect).toBe(30);
    expect(summary.accuracyPercent).toBe(75);
    expect(summary.activeDays).toBe(2);
    expect(summary.lanternDays).toBe(3);
    expect(summary.lastPlayedAt).toBe('2026-12-20T10:00:00.000Z');
  });

  it('menyaring sesi berdasarkan rentang tanggal lokal dan mode (FR-21)', () => {
    const sessions = [
      session({ id: 'a', mode: 'sambung_ayat', local_date: '2026-12-18' }),
      session({ id: 'b', mode: 'tebak_surat', local_date: '2026-12-20' }),
      session({ id: 'c', mode: 'sambung_ayat', local_date: '2026-12-22' }),
    ];

    expect(filterSessions(sessions, { from: '2026-12-19', to: '2026-12-21' }).map((s) => s.id)).toEqual([
      'b',
    ]);
    expect(filterSessions(sessions, { mode: 'sambung_ayat' }).map((s) => s.id)).toEqual(['a', 'c']);
    expect(filterSessions(sessions, { mode: 'all' })).toHaveLength(3);
  });

  it('mengelompokkan hasil per mode dan rentang', () => {
    const sessions = [
      session({ id: 'a', mode: 'sambung_ayat', juz: 30, portion: '1/2_akhir', correct_count: 8 }),
      session({ id: 'b', mode: 'sambung_ayat', juz: 30, portion: '1/2_akhir', correct_count: 6 }),
      session({ id: 'c', mode: 'tebak_surat', juz: 29, portion: 'full', correct_count: 9 }),
    ];

    const groups = groupProgressByModeRange(sessions);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      mode: 'sambung_ayat',
      juz: 30,
      portion: '1/2_akhir',
      sessions: 2,
      questions: 20,
      correct: 14,
      accuracyPercent: 70,
    });
  });

  it('menghitung akurasi per surat dan 10 ayat tersering salah dari kolom answers', () => {
    const sessions = [
      session({
        id: 'a',
        answers: [
          { questionNo: 1, surahNumber: 78, ayahNumber: 1, isCorrect: true, label: 'QS. An-Naba: 1' },
          { questionNo: 2, surahNumber: 78, ayahNumber: 2, isCorrect: false, label: 'QS. An-Naba: 2', correctText: 'Ayat 2' },
          { questionNo: 3, surahNumber: 79, ayahNumber: 1, isCorrect: false, label: 'QS. An-Nazi\'at: 1', correctText: 'Ayat 1' },
        ],
      }),
      session({
        id: 'b',
        answers: [
          { questionNo: 1, surahNumber: 78, ayahNumber: 2, isCorrect: false, label: 'QS. An-Naba: 2', correctText: 'Ayat 2' },
          { questionNo: 2, surahNumber: 79, ayahNumber: 1, isCorrect: true, label: 'QS. An-Nazi\'at: 1' },
        ],
      }),
    ];

    expect(accuracyBySurah(sessions)).toEqual([
      { surahNumber: 78, total: 3, correct: 1, accuracyPercent: 33 },
      { surahNumber: 79, total: 2, correct: 1, accuracyPercent: 50 },
    ]);

    const top = topWrongVerses(sessions);
    expect(top).toHaveLength(2);
    expect(top[0]).toMatchObject({
      key: 'ayat:78:2',
      wrongCount: 2,
      label: 'QS. An-Naba: 2',
      surahNumber: 78,
      ayahNumber: 2,
    });
    expect(top[1]).toMatchObject({ key: 'ayat:79:1', wrongCount: 1 });
  });

  it('memakai wrong_items sebagai cadangan untuk sesi lama tanpa answers', () => {
    const sessions = [
      session({
        id: 'lama',
        wrong_items: [
          { questionNo: 1, label: 'QS. Al-Fajr: 1', correctText: 'Ayat 1' },
          { questionNo: 2, label: 'QS. Al-Fajr: 1', correctText: 'Ayat 1' },
        ],
      }),
    ];

    expect(topWrongVerses(sessions)[0]).toMatchObject({
      key: 'soal:QS. Al-Fajr: 1',
      wrongCount: 2,
    });
  });

  it('memakai local_date bila ada dan jatuh ke tanggal perangkat bila kosong', () => {
    expect(localDateKey({ played_at: '2026-12-20T23:00:00.000Z', local_date: '2026-12-21' })).toBe(
      '2026-12-21',
    );
    const fallback = localDateKey({ played_at: '2026-12-20T10:00:00.000Z', local_date: null });
    expect(fallback).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
