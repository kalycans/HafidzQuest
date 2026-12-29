import type { Profile, QuizMode, QuizSession, RangeSelection, StoredBank } from '../../../types/quiz';
import type { QuranSource } from '../../../types/quran';
import { isValidSelection, modeAvailability } from '../logic/range';
import { SESSION_BANK_TARGET, buildQuestionBank, normalizeOptionCount } from '../logic/bank';
import {
  bankKeyFor,
  createEmptyBank,
  drawSessionFromBank,
  type DrawSessionResult,
} from '../logic/session';
import { mulberry32, shuffle, stratifiedShuffleByJuzAndSurah } from '../logic/rng';
import { makeId } from '../../../lib/id';
import { quranIndex, loadQuranSource } from '../../../services/quran';
import {
  getRecentQuestionKeys,
  recentKeyFor,
  recordRecentQuestionKeys,
} from '../../../services/db/recentQuestions';
import {
  getBank,
  saveBank,
  saveProfile,
  saveSession,
} from '../../../services/db/repository';

// Orkestrasi sesi kuis: memuat materi, membuat/mengambil bank, menarik soal acak,
// dan menyimpan sesi. Logika permainan tetap di features/quiz/logic.

export class QuizStartError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuizStartError';
  }
}

export interface StartSpec {
  mode: QuizMode;
  selection: RangeSelection;
  /** Jumlah soal yang diminta; null = default 10 atau semua isi bank bila < 10 (BR-18). */
  questionCount: number | null;
  /** Jumlah pilihan jawaban: 3 atau 4 (FR-26). */
  optionCount: 3 | 4;
  isChallenge: boolean;
  isExpertVoice?: boolean;
}

function isQuizMode(value: string | null): value is QuizMode {
  return value === 'sambung_ayat' || value === 'sambung_surat' || value === 'tebak_surat';
}

/**
 * Membaca pengaturan mulai dari query string (/main/baru?mode=...&category=...).
 * Tanpa query yang lengkap, memakai pengaturan terakhir profil (FR-08).
 */
export function parseStartSpec(search: string, profile: Profile | null): StartSpec | null {
  const params = new URLSearchParams(search);
  const modeParam = params.get('mode');
  if (modeParam !== null) {
    const category = params.get('category');
    const juz = Number(params.get('juz'));
    const portion = params.get('portion');
    const endJuzRaw = params.get('endJuz');
    const startSurahRaw = params.get('startSurah');
    const endSurahRaw = params.get('endSurah');
    const parsedCategory =
      category === 'juz30' || category === 'juz_lain' || category === 'custom' ? category : null;

    if (!isQuizMode(modeParam) || parsedCategory === null || typeof portion !== 'string') {
      return null;
    }

    const candidateSelection: RangeSelection = {
      category: parsedCategory,
      juz,
      portion: portion as RangeSelection['portion'],
      ...(endJuzRaw ? { endJuz: Number(endJuzRaw) } : {}),
      ...(startSurahRaw ? { startSurah: Number(startSurahRaw) } : {}),
      ...(endSurahRaw ? { endSurah: Number(endSurahRaw) } : {}),
    };

    if (!isValidSelection(candidateSelection)) {
      return null;
    }
    const validSelection: RangeSelection = candidateSelection;
    const countRaw = params.get('count');
    const parsedCount = countRaw === null || countRaw === 'all' ? null : Number(countRaw);
    const questionCount =
      parsedCount !== null && Number.isInteger(parsedCount) && parsedCount > 0 ? parsedCount : null;
    return {
      mode: modeParam,
      selection: validSelection,
      questionCount,
      optionCount: normalizeOptionCount(Number(params.get('options') ?? 4)),
      isChallenge: params.get('challenge') === '1',
      isExpertVoice: params.get('expert') === '1',
    };
  }

  // Mulai cepat dari pengaturan terakhir anak (NFR-05).
  if (profile?.lastMode && profile.lastSelection && isValidSelection(profile.lastSelection)) {
    return {
      mode: profile.lastMode,
      selection: profile.lastSelection,
      questionCount: null,
      optionCount: normalizeOptionCount(profile.lastOptionCount),
      isChallenge: profile.lastChallenge === true,
    };
  }
  return null;
}

export interface StartSessionArgs {
  profile: Profile;
  mode: QuizMode;
  selection: RangeSelection;
  questionCount: number | null;
  optionCount: number;
  isChallenge?: boolean;
  isExpertVoice?: boolean;
}

export interface StartSessionResult {
  session: QuizSession;
  bank: StoredBank;
  /** Profil dengan pengaturan terakhir diperbarui (sudah disimpan). */
  profile: Profile;
  refreshed: boolean;
}

function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

/**
 * Memulai sesi baru untuk profil: memuat surat yang dibutuhkan, memakai bank yang
 * ada atau membuat bank baru (50-70 soal, default 60), menarik soal acak tanpa
 * pengulangan, lalu menyimpan bank, sesi, dan pengaturan terakhir profil.
 */
export async function startSession(args: StartSessionArgs): Promise<StartSessionResult> {
  const { profile, mode, selection } = args;
  const isChallenge = args.isChallenge === true;
  const optionCount = normalizeOptionCount(args.optionCount);

  const availability = modeAvailability(mode, selection, quranIndex, isChallenge);
  if (!availability.enabled) {
    throw new QuizStartError(availability.reason ?? 'Mode ini belum bisa dimainkan pada rentang tersebut.');
  }

  const nowIso = new Date().toISOString();
  const key = bankKeyFor({
    profileId: profile.id,
    mode,
    selection,
    optionCount,
    isChallenge,
  });
  const seed = freshSeed();
  let buildCounter = 0;
  const studentKey = profile.studentId ?? profile.id;
  const recentKeys = getRecentQuestionKeys(studentKey, mode, selection);
  const recentSet = new Set(recentKeys);

  let sourcePromise: Promise<QuranSource> | null = null;
  const loadSource = () => (sourcePromise ??= loadQuranSource(selection));
  const freshBuilder =
    (source: QuranSource) =>
    (input: { unseenFirst: string[]; excludeKeys: string[] }) => {
      buildCounter += 1;
      return buildQuestionBank({
        mode,
        selection,
        source,
        optionCount,
        isChallenge,
        target: SESSION_BANK_TARGET,
        unseenFirst: [...recentKeys, ...input.unseenFirst],
        excludeKeys: input.excludeKeys,
        rng: mulberry32((seed + buildCounter * 0x9e3779b9) >>> 0),
      });
    };

  const existing = await getBank(key);
  let bank: StoredBank;
  // Selalu bangun bank baru teracak (Fisher-Yates + stratified) dari materi bila tersedia;
  // hanya fallback ke bank Dexie bila offline dan materi belum ter-cache, namun tetap diacak ulang.
  try {
    const source = await loadSource();
    const freshQuestions = buildQuestionBank({
      mode,
      selection,
      source,
      optionCount,
      isChallenge,
      target: SESSION_BANK_TARGET,
      unseenFirst: recentKeys,
      rng: mulberry32(seed),
    });
    if (freshQuestions.length === 0) {
      throw new QuizStartError('Belum ada soal yang bisa dibuat untuk rentang ini. Coba pilih rentang atau mode lain.');
    }
    bank = createEmptyBank({
      key,
      profileId: profile.id,
      mode,
      selection,
      optionCount,
      isChallenge,
      source: source.index.source,
      questions: freshQuestions,
      nowIso,
    });
  } catch (err) {
    if (err instanceof QuizStartError) throw err;
    if (!existing || existing.questions.length === 0) {
      throw err;
    }
    const rng = mulberry32(seed);
    const notRecent = existing.questions.filter(
      (q) => !recentSet.has(recentKeyFor(q.mode, q.candidate)),
    );
    const fromRecent = existing.questions.filter((q) =>
      recentSet.has(recentKeyFor(q.mode, q.candidate)),
    );
    const reordered = [
      ...stratifiedShuffleByJuzAndSurah(notRecent, (q) => q.candidate.s, rng),
      ...stratifiedShuffleByJuzAndSurah(fromRecent, (q) => q.candidate.s, rng),
    ];
    bank = {
      ...existing,
      questions: reordered,
      servedKeys: [],
    };
  }

  const drawArgs = {
    bank,
    requestedCount: args.questionCount,
    startedAt: nowIso,
    rng: mulberry32((seed ^ 0x5bd1e995) >>> 0),
  };
  const NEEDS_FRESH = Symbol('needs-fresh-bank');
  let drawn: DrawSessionResult;
  try {
    // buildFresh hanya dipanggil drawSessionFromBank bila semua soal bank lama sudah pernah muncul.
    // Saat itu belum perlu memuat materi; lempar penanda agar materi dimuat lalu bank diisi ulang.
    drawn = drawSessionFromBank({
      ...drawArgs,
      sessionId: makeId('sesi'),
      buildFresh: () => {
        throw NEEDS_FRESH;
      },
    });
  } catch (error) {
    if (error !== NEEDS_FRESH) {
      throw new QuizStartError('Bank soal untuk rentang ini kosong. Coba pilih rentang atau mode lain.');
    }
    // Siklus bank lama selesai: muat materi lalu isi ulang bank dengan unseenFirst (BR-19).
    const source = await loadSource();
    try {
      drawn = drawSessionFromBank({
        ...drawArgs,
        sessionId: makeId('sesi'),
        buildFresh: freshBuilder(source),
      });
    } catch {
      throw new QuizStartError('Bank soal untuk rentang ini kosong. Coba pilih rentang atau mode lain.');
    }
  }

  const optionShuffleRng = mulberry32((seed ^ 0x27d4eb2d) >>> 0);
  const shuffledSessionQuestions = drawn.session.questions.map((q) => ({
    ...q,
    options: shuffle(q.options, optionShuffleRng),
  }));

  const finalSession: QuizSession = {
    ...drawn.session,
    questions: shuffledSessionQuestions,
    ...(args.isExpertVoice ? { isExpertVoice: true } : {}),
  };

  recordRecentQuestionKeys(
    studentKey,
    mode,
    selection,
    finalSession.questions.map((q) => recentKeyFor(q.mode, q.candidate)),
  );

  const nextProfile: Profile = {
    ...profile,
    lastMode: mode,
    lastSelection: selection,
    lastOptionCount: optionCount,
    lastChallenge: isChallenge,
    lastPlayedAt: nowIso,
  };
  await Promise.all([
    saveBank(drawn.bank),
    saveSession(finalSession),
    saveProfile(nextProfile),
  ]);
  return { session: finalSession, bank: drawn.bank, profile: nextProfile, refreshed: drawn.refreshed };
}
