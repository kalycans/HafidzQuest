import { describe, expect, it } from 'vitest';
import type { Question, QuizSession, SessionAnswer } from '../../../types/quiz';
import { buildQuestionBank } from './bank';
import { mulberry32 } from './rng';
import {
  POINTS_PER_CORRECT,
  accuracyPercent,
  advanceSession,
  answerQuestion,
  bankKeyFor,
  createEmptyBank,
  createSession,
  currentAnswer,
  currentQuestion,
  drawSessionFromBank,
  isCurrentAnswered,
  isLastQuestion,
  scoreFor,
  summarizeSession,
} from './session';
import { fullSource, juz30, makeBank } from './testUtils';
import { surahRangePortion } from '../../../lib/surahRange';

function realQuestions(count: number, seed = 1): Question[] {
  const all = buildQuestionBank({
    mode: 'tebak_surat',
    selection: juz30('full'),
    source: fullSource,
    rng: mulberry32(seed),
    target: 100_000,
  });
  if (all.length < count) throw new Error(`Butuh ${count} soal, hanya ada ${all.length}`);
  return all.slice(0, count);
}

function wrongKey(q: Question): string {
  return q.options.find((o) => o.key !== q.correctKey)!.key;
}

const START = '2026-12-21T08:00:00.000Z';
const DATE = '2026-12-21';

function newSession(questions: Question[]): QuizSession {
  return createSession({
    id: 'sesi-1',
    profileId: 'profil-1',
    mode: 'tebak_surat',
    selection: juz30('full'),
    optionCount: 4,
    isChallenge: false,
    questions,
    startedAt: START,
  });
}

describe('sesi kuis: menjawab dan lanjut (FR-12 s.d. FR-16)', () => {
  const questions = realQuestions(10, 3);

  it('membuat sesi yang belum dijawab di soal pertama', () => {
    const s = newSession(questions);
    expect(s).toMatchObject({
      id: 'sesi-1',
      profileId: 'profil-1',
      mode: 'tebak_surat',
      selection: juz30('full'),
      optionCount: 4,
      questionCount: 10,
      isChallenge: false,
      currentIndex: 0,
      answers: [],
      status: 'in_progress',
      startedAt: START,
    });
    expect(s.questions).toHaveLength(10);
    expect(currentQuestion(s)).toBe(questions[0]);
    expect(isCurrentAnswered(s)).toBe(false);
    expect(currentAnswer(s)).toBeUndefined();
    expect(isLastQuestion(s)).toBe(false);
  });

  it('satu soal hanya menerima satu jawaban; lanjut butuh jawaban', () => {
    const s0 = newSession(questions);
    expect(advanceSession(s0, '2026-12-21T08:00:01.000Z', DATE)).toBe(s0);

    const q0 = currentQuestion(s0)!;
    const s1 = answerQuestion(s0, q0.correctKey, '2026-12-21T08:00:02.000Z');
    expect(s1.answers).toEqual<SessionAnswer[]>([
      {
        questionKey: q0.key,
        selectedKey: q0.correctKey,
        isCorrect: true,
        answeredAt: '2026-12-21T08:00:02.000Z',
      },
    ]);
    expect(isCurrentAnswered(s1)).toBe(true);
    expect(currentAnswer(s1)).toEqual(s1.answers[0]);
    expect(s1.currentIndex).toBe(0);

    // Jawaban kedua untuk soal yang sama diabaikan.
    const s2 = answerQuestion(s1, wrongKey(q0), '2026-12-21T08:00:03.000Z');
    expect(s2).toBe(s1);
    expect(s2.answers).toHaveLength(1);

    const s3 = advanceSession(s2, '2026-12-21T08:00:04.000Z', DATE);
    expect(s3.currentIndex).toBe(1);
    expect(s3.status).toBe('in_progress');
    expect(s3.finishedAt).toBeUndefined();
    expect(s3.localDate).toBeUndefined();
    expect(currentQuestion(s3)).toBe(questions[1]);
    expect(isCurrentAnswered(s3)).toBe(false);
    expect(currentAnswer(s3)).toBeUndefined();
    // Sesi yang belum selesai tidak menyalakan lentera (localDate baru diisi saat selesai).
    expect(advanceSession(s3, '2026-12-21T08:00:05.000Z', DATE).localDate).toBeUndefined();
  });

  it('jawaban salah dicatat dengan kunci yang dipilih dan tidak mengurangi skor (BR-08, AC-08)', () => {
    const q0 = questions[0];
    const s1 = answerQuestion(newSession(questions), wrongKey(q0), '2026-12-21T08:00:02.000Z');
    expect(s1.answers[0]).toMatchObject({
      questionKey: q0.key,
      selectedKey: wrongKey(q0),
      isCorrect: false,
    });

    // Jawab 4 soal: benar, salah, benar, benar → skor 30 (salah tidak mengurangi).
    let s = newSession(questions);
    const picks = [q0.correctKey, wrongKey(questions[1]), questions[2].correctKey, questions[3].correctKey];
    picks.forEach((pick, i) => {
      s = answerQuestion(s, pick, `2026-12-21T08:00:1${i}.000Z`);
      s = advanceSession(s, `2026-12-21T08:00:1${i}.000Z`, DATE);
    });
    const partial = summarizeSession(s);
    expect(partial).toMatchObject({
      total: 10,
      answered: 4,
      correctCount: 3,
      wrongCount: 1,
      score: 30,
      accuracyPercent: 75,
      completed: false,
    });
    expect(partial.wrong).toHaveLength(1);
    expect(partial.wrong[0].questionNo).toBe(2);
    expect(partial.wrong[0].question).toBe(questions[1]);
    expect(partial.wrong[0].selectedKey).toBe(wrongKey(questions[1]));
  });

  it('menyelesaikan seluruh soal: skor, akurasi, daftar salah, dan tanggal lentera (BR-07, BR-08, BR-10, AC-10)', () => {
    const correctIndexes = new Set([0, 1, 3, 6, 7, 9]);
    let s = newSession(questions);
    const stamps = questions.map((_, i) => `2026-12-21T08:01:${String(i + 10).padStart(2, '0')}.000Z`);

    for (let i = 0; i < questions.length; i++) {
      expect(s.currentIndex).toBe(i);
      expect(isLastQuestion(s)).toBe(i === questions.length - 1);
      const q = currentQuestion(s)!;
      expect(q).toBe(questions[i]);
      const pick = correctIndexes.has(i) ? q.correctKey : wrongKey(q);
      s = answerQuestion(s, pick, stamps[i]);
      expect(isCurrentAnswered(s)).toBe(true);
      s = advanceSession(s, stamps[i], DATE);
      if (i < questions.length - 1) {
        expect(s.status).toBe('in_progress');
        expect(s.currentIndex).toBe(i + 1);
      }
    }

    expect(s.status).toBe('finished');
    expect(s.currentIndex).toBe(questions.length - 1);
    expect(s.finishedAt).toBe(stamps[9]);
    expect(s.localDate).toBe(DATE);
    expect(s.answers).toHaveLength(10);
    // Soal terakhir sudah dijawab: jawaban dan lanjut berikutnya diabaikan.
    expect(answerQuestion(s, wrongKey(questions[9]), '2026-12-21T08:02:00.000Z')).toBe(s);
    expect(advanceSession(s, '2026-12-21T08:02:00.000Z', DATE)).toBe(s);

    const summary = summarizeSession(s);
    expect(summary.total).toBe(10);
    expect(summary.answered).toBe(10);
    expect(summary.correctCount).toBe(6);
    expect(summary.wrongCount).toBe(4);
    expect(summary.score).toBe(60);
    expect(summary.score).toBe(summary.correctCount * POINTS_PER_CORRECT);
    expect(summary.accuracyPercent).toBe(60);
    expect(summary.completed).toBe(true);
    expect(summary.wrong.map((w) => w.questionNo)).toEqual([3, 5, 6, 9]);
    for (const w of summary.wrong) {
      const idx = w.questionNo - 1;
      expect(w.question).toBe(questions[idx]);
      expect(w.selectedKey).toBe(s.answers[idx].selectedKey);
      expect(w.selectedKey).not.toBe(questions[idx].correctKey);
      expect(s.answers[idx].isCorrect).toBe(false);
    }
    expect(summary.wrong.map((w) => w.question.key)).toEqual([questions[2].key, questions[4].key, questions[5].key, questions[8].key]);
  });

  it('skor hanya bergantung pada jawaban, bukan waktu (BR-09: tanpa batas waktu)', () => {
    const a = newSession(questions);
    const b = newSession(questions);
    let sa = a;
    let sb = b;
    for (let i = 0; i < questions.length; i++) {
      const pick = i % 2 === 0 ? questions[i].correctKey : wrongKey(questions[i]);
      sa = advanceSession(answerQuestion(sa, pick, `2026-12-21T08:00:0${i}.000Z`), `2026-12-21T08:00:0${i}.000Z`, DATE);
      sb = advanceSession(answerQuestion(sb, pick, `2026-12-21T23:59:5${i}.000Z`), `2026-12-21T23:59:5${i}.000Z`, DATE);
    }
    expect(summarizeSession(sa)).toMatchObject({ score: 50, accuracyPercent: 50, correctCount: 5 });
    expect(summarizeSession(sb)).toMatchObject({ score: 50, accuracyPercent: 50, correctCount: 5 });
    expect(summarizeSession(sa).wrong).toEqual(summarizeSession(sb).wrong);
    // Akurasi 100% bila semua benar pada percobaan pertama.
    let all = newSession(questions);
    for (const q of questions) all = advanceSession(answerQuestion(all, q.correctKey, START), START, DATE);
    expect(summarizeSession(all)).toMatchObject({ score: 100, accuracyPercent: 100, wrongCount: 0, wrong: [] });
  });

  it('scoreFor, accuracyPercent, dan POINTS_PER_CORRECT mengikuti BR-07 dan BR-08', () => {
    expect(POINTS_PER_CORRECT).toBe(10);
    expect(scoreFor(0)).toBe(0);
    expect(scoreFor(1)).toBe(10);
    expect(scoreFor(7)).toBe(70);
    expect(scoreFor(-3)).toBe(0);

    expect(accuracyPercent(0, 0)).toBe(0);
    expect(accuracyPercent(3, 3)).toBe(100);
    expect(accuracyPercent(2, 3)).toBe(67);
    expect(accuracyPercent(1, 3)).toBe(33);
    expect(accuracyPercent(4, 6)).toBe(67);
    expect(accuracyPercent(0, 5)).toBe(0);
    expect(accuracyPercent(5, 0)).toBe(0);
  });
});

describe('mengambil soal dari bank (FR-31, BR-18, BR-19)', () => {
  const iso = (i: number) => `2026-12-21T09:00:${String(i).padStart(2, '0')}.000Z`;
  const noRefresh = () => {
    throw new Error('Bank tidak seharusnya diperbarui');
  };

  it('mengambil 10, 10, lalu 20 soal tanpa pengulangan dan tanpa memperbarui bank', () => {
    const pool = realQuestions(60, 5);
    const poolKeys = new Set(pool.map((q) => q.key));
    const bank0 = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: pool });

    const d1 = drawSessionFromBank({
      bank: bank0,
      requestedCount: 10,
      sessionId: 'sesi-a',
      startedAt: iso(1),
      rng: mulberry32(11),
      buildFresh: noRefresh,
    });
    expect(d1.refreshed).toBe(false);
    expect(d1.session).toMatchObject({
      id: 'sesi-a',
      profileId: 'profil-tes',
      mode: 'tebak_surat',
      selection: juz30('full'),
      optionCount: 4,
      isChallenge: false,
      questionCount: 10,
      currentIndex: 0,
      answers: [],
      status: 'in_progress',
      startedAt: iso(1),
    });
    expect(d1.session.questions).toHaveLength(10);
    expect(new Set(d1.session.questions.map((q) => q.key)).size).toBe(10);
    for (const q of d1.session.questions) expect(poolKeys.has(q.key)).toBe(true);
    expect(d1.bank.servedKeys).toHaveLength(10);
    expect(new Set(d1.bank.servedKeys)).toEqual(new Set(d1.session.questions.map((q) => q.key)));
    expect(new Set(d1.bank.seenKeys)).toEqual(new Set(d1.bank.servedKeys));
    expect(d1.bank.seenKeys).toHaveLength(10);
    expect(d1.bank.updatedAt).toBe(iso(1));

    const d2 = drawSessionFromBank({
      bank: d1.bank,
      requestedCount: 10,
      sessionId: 'sesi-b',
      startedAt: iso(2),
      rng: mulberry32(12),
      buildFresh: noRefresh,
    });
    expect(d2.refreshed).toBe(false);
    const keys2 = d2.session.questions.map((q) => q.key);
    expect(keys2).toHaveLength(10);
    expect(new Set(keys2).size).toBe(10);
    for (const k of keys2) expect(d1.bank.servedKeys).not.toContain(k);
    expect(d2.bank.servedKeys).toHaveLength(20);
    expect(new Set(d2.bank.servedKeys).size).toBe(20);
    expect(d2.bank.seenKeys).toHaveLength(20);

    const d3 = drawSessionFromBank({
      bank: d2.bank,
      requestedCount: 20,
      sessionId: 'sesi-c',
      startedAt: iso(3),
      rng: mulberry32(13),
      buildFresh: noRefresh,
    });
    expect(d3.refreshed).toBe(false);
    const keys3 = d3.session.questions.map((q) => q.key);
    expect(keys3).toHaveLength(20);
    expect(new Set(keys3).size).toBe(20);
    for (const k of keys3) expect(d2.bank.servedKeys).not.toContain(k);
    expect(d3.bank.servedKeys).toHaveLength(40);
    expect(new Set(d3.bank.servedKeys).size).toBe(40);
    expect(d3.bank.seenKeys).toHaveLength(40);

    // Sisa 20 soal terakhir di bank tetap bisa diambil tanpa pengulangan.
    const d4 = drawSessionFromBank({
      bank: d3.bank,
      requestedCount: 20,
      sessionId: 'sesi-d',
      startedAt: iso(4),
      rng: mulberry32(14),
      buildFresh: noRefresh,
    });
    expect(d4.refreshed).toBe(false);
    const keys4 = d4.session.questions.map((q) => q.key);
    expect(keys4).toHaveLength(20);
    for (const k of keys4) expect(d3.bank.servedKeys).not.toContain(k);
    expect(d4.bank.servedKeys).toHaveLength(60);
    expect(d4.bank.seenKeys).toHaveLength(60);
    expect(new Set(d4.bank.seenKeys)).toEqual(poolKeys);
  });

  it('meminta 50 soal dari bank 60 menghasilkan 50 soal unik', () => {
    const pool = realQuestions(60, 6);
    const bank0 = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: pool });
    const d = drawSessionFromBank({
      bank: bank0,
      requestedCount: 50,
      sessionId: 'sesi-50',
      startedAt: iso(1),
      rng: mulberry32(21),
      buildFresh: noRefresh,
    });
    expect(d.refreshed).toBe(false);
    expect(d.session.questions).toHaveLength(50);
    expect(d.session.questionCount).toBe(50);
    expect(new Set(d.session.questions.map((q) => q.key)).size).toBe(50);
    expect(d.bank.servedKeys).toHaveLength(50);
  });

  it('bank 8 soal (< 10): sesi memakai semua soal, lalu bank diperbarui setelah habis (BR-18)', () => {
    const pool = realQuestions(80, 7);
    const first8 = pool.slice(0, 8);
    const bank0 = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: first8 });

    const d1 = drawSessionFromBank({
      bank: bank0,
      requestedCount: 50,
      sessionId: 'sesi-kecil',
      startedAt: iso(1),
      rng: mulberry32(31),
      buildFresh: noRefresh,
    });
    expect(d1.refreshed).toBe(false);
    expect(d1.session.questions).toHaveLength(8);
    expect(d1.session.questionCount).toBe(8);
    expect(new Set(d1.session.questions.map((q) => q.key))).toEqual(new Set(first8.map((q) => q.key)));
    expect(d1.bank.servedKeys).toHaveLength(8);

    const fresh = pool.slice(8, 16);
    let captured: { unseenFirst: string[]; excludeKeys: string[] } | null = null;
    const d2 = drawSessionFromBank({
      bank: d1.bank,
      requestedCount: 50,
      sessionId: 'sesi-kecil-2',
      startedAt: iso(2),
      rng: mulberry32(32),
      buildFresh: (args) => {
        captured = args;
        return fresh;
      },
    });
    expect(d2.refreshed).toBe(true);
    expect(d2.session.questions).toHaveLength(8);
    expect(new Set(d2.session.questions.map((q) => q.key))).toEqual(new Set(fresh.map((q) => q.key)));
    expect(captured!.unseenFirst.sort()).toEqual(first8.map((q) => q.key).sort());
    expect(captured!.excludeKeys).toEqual([]);
    expect(d2.bank.questions).toBe(fresh);
    expect(new Set(d2.bank.servedKeys)).toEqual(new Set(fresh.map((q) => q.key)));
    expect(d2.bank.updatedAt).toBe(iso(2));
  });

  it('memperbarui bank saat semua soal sudah muncul dan meneruskan kunci yang sudah keluar (BR-19)', () => {
    const pool = realQuestions(60, 8);
    const bank0 = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: pool.slice(0, 60) });
    const firstTen = drawSessionFromBank({
      bank: bank0,
      requestedCount: 10,
      sessionId: 's1',
      startedAt: iso(1),
      rng: mulberry32(41),
      buildFresh: noRefresh,
    });
    // Bank khusus berisi 10 soal yang semuanya sudah muncul.
    const usedKeys = firstTen.session.questions.map((q) => q.key);
    const usedBank = makeBank({
      mode: 'tebak_surat',
      selection: juz30('full'),
      questions: firstTen.session.questions,
    });
    usedBank.servedKeys = [...usedKeys];
    usedBank.seenKeys = [...usedKeys];

    const fresh = pool.slice(10, 20);
    let captured: { unseenFirst: string[]; excludeKeys: string[] } | null = null;
    const d = drawSessionFromBank({
      bank: usedBank,
      requestedCount: 10,
      sessionId: 's2',
      startedAt: iso(2),
      rng: mulberry32(42),
      buildFresh: (args) => {
        captured = args;
        return fresh;
      },
    });
    expect(d.refreshed).toBe(true);
    expect(captured!.unseenFirst.sort()).toEqual(usedKeys.slice().sort());
    expect(captured!.excludeKeys).toEqual([]);
    expect(d.session.questions).toHaveLength(10);
    expect(d.session.questions.map((q) => q.key).sort()).toEqual(fresh.map((q) => q.key).sort());
    expect(d.bank.questions).toEqual(fresh);
    expect(d.bank.servedKeys.sort()).toEqual(fresh.map((q) => q.key).sort());
    // Semua kunci yang pernah muncul tetap tercatat.
    for (const k of usedKeys) expect(d.bank.seenKeys).toContain(k);
    for (const q of fresh) expect(d.bank.seenKeys).toContain(q.key);
  });

  it('bank habis sebagian: sisa lama dipakai dulu, kekurangannya diisi dari bank baru tanpa kunci ganda', () => {
    const pool = realQuestions(90, 9);
    const old = pool.slice(0, 12);
    const oldKeys = new Set(old.map((q) => q.key));
    const newQuestions = pool.filter((q) => !oldKeys.has(q.key)).slice(0, 3);
    expect(newQuestions).toHaveLength(3);
    // Bank baru berisi 3 soal yang belum pernah keluar + 12 soal lama yang sudah pernah keluar.
    const fresh = [...newQuestions, ...old];

    const bank0 = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: old });
    const d1 = drawSessionFromBank({
      bank: bank0,
      requestedCount: 10,
      sessionId: 's1',
      startedAt: iso(1),
      rng: mulberry32(51),
      buildFresh: noRefresh,
    });
    expect(d1.refreshed).toBe(false);
    expect(d1.session.questions).toHaveLength(10);

    const unserved = old.filter((q) => !d1.bank.servedKeys.includes(q.key));
    expect(unserved).toHaveLength(2);
    const unservedKeys = unserved.map((q) => q.key).sort();

    let captured: { unseenFirst: string[]; excludeKeys: string[] } | null = null;
    const d2 = drawSessionFromBank({
      bank: d1.bank,
      requestedCount: 10,
      sessionId: 's2',
      startedAt: iso(2),
      rng: mulberry32(52),
      buildFresh: (args) => {
        captured = args;
        return fresh;
      },
    });
    expect(d2.refreshed).toBe(true);
    expect(captured!.unseenFirst.sort()).toEqual(old.map((q) => q.key).sort());
    expect(captured!.excludeKeys.slice().sort()).toEqual(unservedKeys);

    const keys2 = d2.session.questions.map((q) => q.key);
    expect(keys2).toHaveLength(10);
    expect(new Set(keys2).size).toBe(10);
    // Dua sisa lama tetap dipakai, delapan sisanya berasal dari bank baru.
    for (const k of unservedKeys) expect(keys2).toContain(k);
    const freshKeys = new Set(fresh.map((q) => q.key));
    const fromFresh = keys2.filter((k) => !unservedKeys.includes(k));
    expect(fromFresh).toHaveLength(8);
    for (const k of fromFresh) expect(freshKeys.has(k)).toBe(true);

    // Bank tersimpan berisi bank baru; servedKeys hanya soal dari bank baru yang muncul.
    expect(d2.bank.questions).toBe(fresh);
    expect(d2.bank.servedKeys).toEqual(fromFresh);
    for (const k of keys2) expect(d2.bank.seenKeys).toContain(k);
    expect(new Set(d2.bank.seenKeys).size).toBe(d2.bank.seenKeys.length);
  });

  it('jumlah tidak sah/tidak tersedia dikembalikan ke pilihan yang diizinkan; null = default 10', () => {
    const pool = realQuestions(30, 10);
    const bank = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: pool });

    // Bank 30: 10, 20, 30 aktif; 50 tidak. Permintaan 50 jatuh ke 10.
    const r50 = drawSessionFromBank({
      bank,
      requestedCount: 50,
      sessionId: 's-50',
      startedAt: iso(1),
      rng: mulberry32(61),
      buildFresh: noRefresh,
    });
    expect(r50.session.questions).toHaveLength(10);

    // Tanpa permintaan jumlah → default 10.
    const rNull = drawSessionFromBank({
      bank,
      requestedCount: null,
      sessionId: 's-null',
      startedAt: iso(1),
      rng: mulberry32(62),
      buildFresh: noRefresh,
    });
    expect(rNull.session.questions).toHaveLength(10);

    // Bank 30, minta 20 → 20.
    const r20 = drawSessionFromBank({
      bank,
      requestedCount: 20,
      sessionId: 's-20',
      startedAt: iso(1),
      rng: mulberry32(63),
      buildFresh: noRefresh,
    });
    expect(r20.session.questions).toHaveLength(20);
    expect(new Set(r20.session.questions.map((q) => q.key)).size).toBe(20);

    // Bank 30, minta 30 → 30 (semua).
    const r30 = drawSessionFromBank({
      bank,
      requestedCount: 30,
      sessionId: 's-30',
      startedAt: iso(1),
      rng: mulberry32(64),
      buildFresh: noRefresh,
    });
    expect(r30.session.questions).toHaveLength(30);
    expect(new Set(r30.session.questions.map((q) => q.key)).size).toBe(30);
    expect(r30.bank.servedKeys).toHaveLength(30);
  });

  it('bank kosong tidak bisa dipakai bermain', () => {
    const kosong = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: [] });
    expect(() =>
      drawSessionFromBank({
        bank: kosong,
        requestedCount: 10,
        sessionId: 's',
        startedAt: iso(1),
        rng: mulberry32(71),
        buildFresh: noRefresh,
      }),
    ).toThrow(/kosong/i);
  });

  it('urutan pengambilan acak namun deterministik untuk seed yang sama', () => {
    const pool = realQuestions(60, 11);
    const bank = makeBank({ mode: 'tebak_surat', selection: juz30('full'), questions: pool });
    const draw = (seed: number) =>
      drawSessionFromBank({
        bank,
        requestedCount: 20,
        sessionId: 's',
        startedAt: iso(1),
        rng: mulberry32(seed),
        buildFresh: noRefresh,
      }).session.questions.map((q) => q.key);
    const a = draw(101);
    const b = draw(101);
    const c = draw(202);
    expect(a).toEqual(b);
    expect(a).toHaveLength(20);
    expect(c).toHaveLength(20);
    expect(new Set(a).size).toBe(20);
    expect(new Set(c).size).toBe(20);
    // Pengambilan 20 dari 60 bisa memilih himpunan berbeda; urutannya pasti berbeda untuk seed lain.
    expect(a).not.toEqual(c);
  });
});

describe('kunci bank', () => {
  const base = {
    profileId: 'profil-1',
    mode: 'sambung_ayat' as const,
    selection: juz30('1/8'),
    optionCount: 4,
    isChallenge: false,
  };

  it('bankKeyFor memisahkan profil, mode, rentang, jumlah pilihan, dan mode tantangan', () => {
    const key = bankKeyFor(base);
    expect(key).toBe('profil-1|sambung_ayat|juz30:30:1/8|opt4|normal');
    expect(bankKeyFor({ ...base, profileId: 'profil-2' })).not.toBe(key);
    expect(bankKeyFor({ ...base, mode: 'tebak_surat' })).not.toBe(key);
    expect(bankKeyFor({ ...base, mode: 'sambung_surat' })).not.toBe(key);
    expect(bankKeyFor({ ...base, selection: juz30('1/4') })).not.toBe(key);
    expect(bankKeyFor({ ...base, selection: { category: 'juz_lain', juz: 30, portion: '1/8' } })).not.toBe(key);
    expect(
      bankKeyFor({ ...base, selection: juz30(surahRangePortion(78, 84)) }),
    ).toBe('profil-1|sambung_ayat|juz30:30:surat:78-84|opt4|normal');
    expect(bankKeyFor({ ...base, optionCount: 3 })).not.toBe(key);
    expect(bankKeyFor({ ...base, isChallenge: true })).toBe('profil-1|sambung_ayat|juz30:30:1/8|opt4|challenge');
  });

  it('createEmptyBank membuat bank tanpa riwayat muncul', () => {
    const bank = createEmptyBank({
      key: 'k',
      profileId: 'profil-1',
      mode: 'sambung_ayat',
      selection: juz30('1/8'),
      optionCount: 4,
      isChallenge: false,
      source: 'equran.id',
      questions: [],
      nowIso: START,
    });
    expect(bank).toMatchObject({
      key: 'k',
      profileId: 'profil-1',
      mode: 'sambung_ayat',
      selection: juz30('1/8'),
      optionCount: 4,
      isChallenge: false,
      source: 'equran.id',
      servedKeys: [],
      seenKeys: [],
      updatedAt: START,
    });
  });
});
