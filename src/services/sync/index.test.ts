import { describe, expect, it } from 'vitest';
import { buildQuestionBank } from '../../features/quiz/logic/bank';
import { mulberry32 } from '../../features/quiz/logic/rng';
import { advanceSession, answerQuestion, createSession } from '../../features/quiz/logic/session';
import { fullSource, juz30 } from '../../features/quiz/logic/testUtils';
import { isUuid, makeUuid } from '../../lib/id';
import type { QuizMode, QuizSession } from '../../types/quiz';
import { buildSessionSyncRows } from './index';

function buildFinishedSession(mode: QuizMode, ids?: { profileId?: string; sessionId?: string }): QuizSession {
  const selection = juz30(mode === 'sambung_surat' ? 'full' : '1/2_akhir');
  const bank = buildQuestionBank({
    mode,
    selection,
    source: fullSource,
    rng: mulberry32(42),
    target: 20,
  });
  const questions = bank.slice(0, 2);
  let session = createSession({
    id: ids?.sessionId ?? makeUuid(),
    profileId: ids?.profileId ?? makeUuid(),
    mode,
    selection,
    optionCount: 4,
    isChallenge: false,
    questions,
    startedAt: '2026-12-21T08:00:00.000Z',
  });

  // Jawab soal 1 benar (dengan ID jawaban), soal 2 salah (tanpa ID jawaban untuk uji fallback deterministik).
  const q0 = questions[0]!;
  session = answerQuestion(session, q0.correctKey, '2026-12-21T08:00:10.000Z');
  session = {
    ...session,
    answers: session.answers.map((a, idx) => (idx === 0 ? { ...a, id: makeUuid() } : a)),
  };
  session = advanceSession(session, '2026-12-21T08:00:11.000Z', '2026-12-21');

  const q1 = questions[1]!;
  const wrongOpt = q1.options.find((o) => o.key !== q1.correctKey)!;
  session = answerQuestion(session, wrongOpt.key, '2026-12-21T08:00:20.000Z');
  session = advanceSession(session, '2026-12-21T08:00:25.000Z', '2026-12-21');

  return session;
}

describe('buildSessionSyncRows (sinkronisasi idempoten ke PostgreSQL)', () => {
  it('memetakan sesi dan jawaban mode sambung_ayat dengan selected_ayah terisi', () => {
    const session = buildFinishedSession('sambung_ayat');
    const { sessionRow, answerRows } = buildSessionSyncRows(session);

    expect(isUuid(sessionRow.id)).toBe(true);
    expect(isUuid(sessionRow.santri_id)).toBe(true);
    expect(sessionRow).toMatchObject({
      id: session.id,
      santri_id: session.profileId,
      mode: 'sambung_ayat',
      category: 'juz30',
      juz_number: 30,
      portion: '1/2_akhir',
      option_count: 4,
      question_count: 2,
      is_challenge: false,
      local_date: '2026-12-21',
    });

    expect(answerRows).toHaveLength(2);
    expect(answerRows[0]).toMatchObject({
      id: session.answers[0]!.id,
      session_id: session.id,
      question_no: 1,
      surah_number: session.questions[0]!.candidate.s,
      ayah_number: session.questions[0]!.candidate.a,
      is_correct: true,
    });
    expect(typeof answerRows[0]!.selected_ayah).toBe('number');
    expect(answerRows[0]!.selected_ayah).toBeGreaterThan(0);

    expect(answerRows[1]!.is_correct).toBe(false);
    expect(isUuid(answerRows[1]!.id)).toBe(true);
  });

  it('memetakan mode sambung_surat dengan opsi ayat bernomor surat tujuan', () => {
    const session = buildFinishedSession('sambung_surat');
    const { sessionRow, answerRows } = buildSessionSyncRows(session);

    expect(sessionRow.mode).toBe('sambung_surat');
    expect(answerRows).toHaveLength(2);
    for (const row of answerRows) {
      expect(row.selected_surah).toBeGreaterThanOrEqual(1);
      expect(row.selected_surah).toBeLessThanOrEqual(114);
      expect(typeof row.selected_ayah).toBe('number');
    }
  });

  it('memetakan mode tebak_surat dengan selected_ayah bernilai null', () => {
    const session = buildFinishedSession('tebak_surat');
    const { sessionRow, answerRows } = buildSessionSyncRows(session);

    expect(sessionRow.mode).toBe('tebak_surat');
    expect(answerRows).toHaveLength(2);
    for (const row of answerRows) {
      expect(row.selected_ayah).toBeNull();
      expect(row.selected_surah).toBeGreaterThanOrEqual(1);
    }
  });

  it('idempoten dan menormalkan ID lokal lama menjadi UUID yang konsisten', () => {
    const session = buildFinishedSession('sambung_ayat', {
      profileId: 'profil_lama_01',
      sessionId: 'sesi_lama_99',
    });

    const first = buildSessionSyncRows(session);
    const second = buildSessionSyncRows(session);

    expect(isUuid(first.sessionRow.id)).toBe(true);
    expect(isUuid(first.sessionRow.santri_id)).toBe(true);
    expect(first).toEqual(second);
  });
});
