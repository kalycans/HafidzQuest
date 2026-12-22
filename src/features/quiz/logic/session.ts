import type {
  Question,
  QuizMode,
  QuizSession,
  RangeSelection,
  SessionAnswer,
  SessionSummary,
  StoredBank,
  WrongItem,
} from '../../../types/quiz';
import type { Rng } from './rng';
import { shuffle } from './rng';
import { countChoices } from './range';

// Sesi kuis: menjawab, lanjut, ringkasan, dan mengambil soal dari bank (FR-09 s.d. FR-16, FR-30, FR-31, BR-07, BR-08, BR-18, BR-19).

export const POINTS_PER_CORRECT = 10;

export interface CreateSessionInput {
  id: string;
  profileId: string;
  mode: QuizMode;
  selection: RangeSelection;
  optionCount: number;
  isChallenge: boolean;
  questions: Question[];
  startedAt: string;
}

export function createSession(input: CreateSessionInput): QuizSession {
  return {
    id: input.id,
    profileId: input.profileId,
    mode: input.mode,
    selection: input.selection,
    optionCount: input.optionCount,
    questionCount: input.questions.length,
    isChallenge: input.isChallenge,
    questions: input.questions,
    currentIndex: 0,
    answers: [],
    status: 'in_progress',
    startedAt: input.startedAt,
  };
}

export function currentQuestion(session: QuizSession): Question | undefined {
  return session.questions[session.currentIndex];
}

export function isCurrentAnswered(session: QuizSession): boolean {
  return session.answers.length > session.currentIndex;
}

export function currentAnswer(session: QuizSession): SessionAnswer | undefined {
  return isCurrentAnswered(session) ? session.answers[session.currentIndex] : undefined;
}

export function isLastQuestion(session: QuizSession): boolean {
  return session.currentIndex >= session.questions.length - 1;
}

/** Menjawab soal yang sedang tampil. Satu soal hanya menerima satu jawaban. */
export function answerQuestion(session: QuizSession, selectedKey: string, nowIso: string): QuizSession {
  if (session.status === 'finished' || isCurrentAnswered(session)) return session;
  const question = currentQuestion(session);
  if (!question) return session;
  const answer: SessionAnswer = {
    questionKey: question.key,
    selectedKey,
    isCorrect: selectedKey === question.correctKey,
    answeredAt: nowIso,
  };
  return { ...session, answers: [...session.answers, answer] };
}

/**
 * Lanjut ke soal berikutnya setelah menjawab, atau menyelesaikan sesi bila soal terakhir.
 * localDate adalah tanggal perangkat (YYYY-MM-DD) untuk lentera harian (BR-10).
 */
export function advanceSession(session: QuizSession, nowIso: string, localDate: string): QuizSession {
  if (session.status === 'finished' || !isCurrentAnswered(session)) return session;
  if (isLastQuestion(session)) {
    return { ...session, status: 'finished', finishedAt: nowIso, localDate };
  }
  return { ...session, currentIndex: session.currentIndex + 1 };
}

/** Skor: 10 poin per jawaban benar, salah tidak mengurangi (BR-08). */
export function scoreFor(correctCount: number): number {
  return Math.max(0, correctCount) * POINTS_PER_CORRECT;
}

/** Akurasi: benar pada percobaan pertama dibagi jumlah soal yang dijawab (BR-07). */
export function accuracyPercent(correctFirstTry: number, answered: number): number {
  if (answered <= 0) return 0;
  return Math.round((correctFirstTry / answered) * 100);
}

export function summarizeSession(session: QuizSession): SessionSummary {
  const total = session.questions.length;
  let answered = 0;
  let correctCount = 0;
  const wrong: WrongItem[] = [];

  for (const answer of session.answers) {
    const question = session.questions[answered];
    if (!question || question.key !== answer.questionKey) continue;
    answered++;
    if (answer.isCorrect) {
      correctCount++;
    } else {
      wrong.push({ questionNo: answered, question, selectedKey: answer.selectedKey });
    }
  }

  return {
    total,
    answered,
    correctCount,
    wrongCount: answered - correctCount,
    score: scoreFor(correctCount),
    accuracyPercent: accuracyPercent(correctCount, answered),
    completed: session.status === 'finished',
    wrong,
  };
}

// ---------------------------------------------------------------------------
// Mengambil soal dari bank dan memperbarui bank bila siklus selesai (FR-31, BR-19)
// ---------------------------------------------------------------------------

export interface DrawSessionOptions {
  bank: StoredBank;
  /** Jumlah soal yang diminta (10/20/30/50); null = paksa semua isi bank (BR-18, bank < 10). */
  requestedCount: number | null;
  sessionId: string;
  startedAt: string;
  rng: Rng;
  /** Membangun bank baru; unseenFirst = kunci yang sudah pernah keluar, excludeKeys = kunci yang sudah dipakai di sesi ini. */
  buildFresh: (args: { unseenFirst: string[]; excludeKeys: string[] }) => Question[];
}

export interface DrawSessionResult {
  session: QuizSession;
  /** Bank setelah pembaruan (servedKeys, seenKeys, dan mungkin soal baru). */
  bank: StoredBank;
  /** true bila siklus bank lama selesai dan bank diperbarui (BR-19). */
  refreshed: boolean;
}

export function drawSessionFromBank(opts: DrawSessionOptions): DrawSessionResult {
  const { bank, sessionId, startedAt, rng, buildFresh } = opts;
  const all = bank.questions;
  if (all.length === 0) {
    throw new Error('Bank soal kosong. Pilih rentang atau mode lain.');
  }

  // Tentukan jumlah soal sesuai aturan bank (BR-18, AC-19, AC-20).
  const choices = countChoices(all.length);
  let count: number;
  if (choices.forcedCount !== null) {
    count = Math.min(choices.forcedCount, all.length);
  } else {
    const requested = opts.requestedCount ?? 10;
    count = choices.available.includes(requested)
      ? requested
      : choices.available.includes(10)
        ? 10
        : (choices.available[0] ?? Math.min(10, all.length));
  }

  const served = new Set(bank.servedKeys);
  const seen = new Set(bank.seenKeys);
  const unserved = shuffle(
    all.filter((q) => !served.has(q.key)),
    rng,
  );
  const picked: Question[] = unserved.slice(0, count);
  const pickedKeys = new Set(picked.map((q) => q.key));

  let nextBank: StoredBank;
  let refreshed = false;

  if (picked.length < count) {
    // Semua soal bank lama sudah pernah muncul → perbarui bank, utamakan yang belum keluar (BR-19).
    refreshed = true;
    for (const q of all) seen.add(q.key);
    const fresh = buildFresh({ unseenFirst: [...seen], excludeKeys: [...pickedKeys] });
    const servedFromFresh: string[] = [];
    for (const q of shuffle(fresh, rng)) {
      if (picked.length >= count) break;
      if (pickedKeys.has(q.key)) continue;
      picked.push(q);
      pickedKeys.add(q.key);
      servedFromFresh.push(q.key);
      seen.add(q.key);
    }
    nextBank = {
      ...bank,
      questions: fresh,
      servedKeys: servedFromFresh,
      seenKeys: [...seen],
      updatedAt: startedAt,
    };
  } else {
    for (const q of picked) {
      served.add(q.key);
      seen.add(q.key);
    }
    nextBank = {
      ...bank,
      servedKeys: [...served],
      seenKeys: [...seen],
      updatedAt: startedAt,
    };
  }

  const session = createSession({
    id: sessionId,
    profileId: bank.profileId,
    mode: bank.mode,
    selection: bank.selection,
    optionCount: bank.optionCount,
    isChallenge: bank.isChallenge,
    questions: picked,
    startedAt,
  });

  return { session, bank: nextBank, refreshed };
}

/** Buat kerangka bank baru (belum ada yang muncul). */
export function createEmptyBank(args: {
  key: string;
  profileId: string;
  mode: QuizMode;
  selection: RangeSelection;
  optionCount: number;
  isChallenge: boolean;
  source: string;
  questions: Question[];
  nowIso: string;
}): StoredBank {
  return {
    key: args.key,
    profileId: args.profileId,
    mode: args.mode,
    selection: args.selection,
    optionCount: args.optionCount,
    isChallenge: args.isChallenge,
    source: args.source,
    questions: args.questions,
    servedKeys: [],
    seenKeys: [],
    updatedAt: args.nowIso,
  };
}

/** Kunci bank: profil + mode + rentang + jumlah pilihan + mode tantangan. */
export function bankKeyFor(args: {
  profileId: string;
  mode: QuizMode;
  selection: RangeSelection;
  optionCount: number;
  isChallenge: boolean;
}): string {
  const s = args.selection;
  const rangePart =
    s.category === 'custom'
      ? `custom:${s.juz}-${s.endJuz ?? s.juz}:${s.startSurah ?? 'all'}-${s.endSurah ?? 'all'}`
      : `${s.category}:${s.juz}:${s.portion}`;
  return [
    args.profileId,
    args.mode,
    rangePart,
    `opt${args.optionCount}`,
    args.isChallenge ? 'challenge' : 'normal',
  ].join('|');
}
