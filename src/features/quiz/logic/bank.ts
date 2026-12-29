import type { Rng } from './rng';
import type {
  AfterCorrect,
  Option,
  PromptAyah,
  Question,
  QuizMode,
  RangeSelection,
} from '../../../types/quiz';
import type { AyahRef, QuranIndex, QuranSource, SurahMeta } from '../../../types/quran';
import { BANK_TARGET, eligibleEndingSurahs, resolveRange, type ResolvedRange } from './range';
import { shuffle, stratifiedShuffleByJuzAndSurah } from './rng';

export const SESSION_BANK_TARGET = 120;

// Pembuat bank soal (FR-30, BR-01 s.d. BR-06, BR-13, BR-14, BR-16).
// Semua fungsi murni: teks ayat berasal dari QuranSource yang sudah dimuat.

export interface BuildBankOptions {
  mode: QuizMode;
  selection: RangeSelection;
  source: QuranSource;
  /** 3 atau 4 (default 4, FR-26). */
  optionCount?: number;
  isChallenge?: boolean;
  /** Ukuran bank yang dituju; default 60 (rentang 50-70). */
  target?: number;
  /** Kunci yang sudah pernah keluar; didahulukan untuk tidak dipakai lagi (BR-19). */
  unseenFirst?: Iterable<string>;
  /** Kunci yang tidak boleh diambil pada bank baru (mis. sudah dipakai di sesi berjalan). */
  excludeKeys?: Iterable<string>;
  rng: Rng;
}

interface BuildContext {
  index: QuranIndex;
  source: QuranSource;
  range: ResolvedRange;
  optionCount: number;
  isChallenge: boolean;
  rng: Rng;
}

export function normalizeOptionCount(optionCount: number | undefined): 3 | 4 {
  return optionCount === 3 ? 3 : 4;
}

/** Kunci soal untuk tiap mode. Dipakai untuk servedKeys/seenKeys dan mencegah pengulangan. */
export function questionKeyFor(mode: QuizMode, candidate: AyahRef): string {
  if (mode === 'sambung_ayat') return `sa:${candidate.s}:${candidate.a}`;
  if (mode === 'sambung_surat') return `ss:${candidate.s}`;
  return `ts:${candidate.s}:${candidate.a}`;
}

function metaOf(index: QuranIndex, s: number): SurahMeta | undefined {
  const meta = index.surahs[s - 1];
  return meta && meta.n === s ? meta : undefined;
}

function pairKey(s: number, a: number): string {
  return `${s}:${a}`;
}

function refSets(index: QuranIndex) {
  const duplicates = new Set(index.duplicateAyahs.map(([s, a]) => pairKey(s, a)));
  const basmalah = new Set(index.basmalahAyahs.map(([s, a]) => pairKey(s, a)));
  return { duplicates, basmalah };
}

export function isDuplicateAyah(index: QuranIndex, s: number, a: number): boolean {
  return index.duplicateAyahs.some(([ds, da]) => ds === s && da === a);
}

export function isBasmalahAyah(index: QuranIndex, s: number, a: number): boolean {
  return index.basmalahAyahs.some(([bs, ba]) => bs === s && ba === a);
}

export interface BuildBankStats {
  questions: Question[];
  /** Jumlah kandidat yang lolos aturan sebelum dibatasi target bank. */
  candidateCount: number;
}

/**
 * Membuat bank soal 50-70 (default 60) atau memakai semua kandidat bila kurang.
 * Kandidat yang tidak bisa dibuat soalnya (mis. pengecoh tidak cukup) dilewati.
 */
export function buildQuestionBankWithStats(opts: BuildBankOptions): BuildBankStats {
  const { mode, selection, source, rng } = opts;
  const range = resolveRange(selection, source.index);
  if (!range) return { questions: [], candidateCount: 0 };
  const index = source.index;
  const optionCount = normalizeOptionCount(opts.optionCount);
  const isChallenge = opts.isChallenge === true;
  const ctx: BuildContext = { index, source, range, optionCount, isChallenge, rng };

  const candidates = listCandidates(mode, range, ctx);
  if (candidates.length === 0) return { questions: [], candidateCount: 0 };

  const target = Math.max(0, Math.min(opts.target ?? BANK_TARGET, candidates.length));
  const unseenList = [...(opts.unseenFirst ?? [])];
  const unseen = new Set(unseenList);
  const unseenOrder = new Map<string, number>();
  unseenList.forEach((k, idx) => {
    if (!unseenOrder.has(k)) unseenOrder.set(k, idx);
  });
  const excluded = new Set(opts.excludeKeys ?? []);
  const built = new Map<string, Question>();

  const isRecentOrUnseen = (ref: AyahRef): boolean => {
    const qKey = questionKeyFor(mode, ref);
    const rKey = `${ref.s}:${ref.a}:${mode}`;
    return unseen.has(qKey) || unseen.has(rKey);
  };

  const recentRank = (ref: AyahRef): number => {
    const qKey = questionKeyFor(mode, ref);
    const rKey = `${ref.s}:${ref.a}:${mode}`;
    return unseenOrder.get(rKey) ?? unseenOrder.get(qKey) ?? Number.MAX_SAFE_INTEGER;
  };

  const tryCandidate = (ref: AyahRef): boolean => {
    const key = questionKeyFor(mode, ref);
    if (built.has(key) || excluded.has(key)) return false;
    const q = buildQuestion(mode, ref, key, ctx);
    if (!q) return false;
    built.set(key, q);
    return true;
  };

  // Pass 1: stratified shuffle per surat & juz untuk kandidat yang belum ada di riwayat.
  const first = stratifiedShuffleByJuzAndSurah(candidates, (ref) => ref.s, rng);
  for (const ref of first) {
    if (built.size >= target) break;
    if (isRecentOrUnseen(ref)) continue;
    tryCandidate(ref);
  }
  // Pass 2: bila kandidat tersisa kurang dari target, isi dari riwayat terlama terlebih dulu lalu acak ulang.
  if (built.size < target) {
    const oldestFirst = [...first]
      .filter((ref) => isRecentOrUnseen(ref))
      .sort((a, b) => recentRank(a) - recentRank(b));
    for (const ref of oldestFirst) {
      if (built.size >= target) break;
      tryCandidate(ref);
    }
  }

  const questions = stratifiedShuffleByJuzAndSurah(
    [...built.values()],
    (q) => q.candidate.s,
    rng,
  );
  return { questions, candidateCount: candidates.length };
}

export function buildQuestionBank(opts: BuildBankOptions): Question[] {
  return buildQuestionBankWithStats(opts).questions;
}

function listCandidates(mode: QuizMode, range: ResolvedRange, ctx: BuildContext): AyahRef[] {
  const { index } = ctx;
  const { duplicates, basmalah } = refSets(index);
  const out: AyahRef[] = [];
  if (mode === 'sambung_surat') {
    // BR-14: An-Nas tidak pernah menjadi soal Sambung Surat.
    for (const s of eligibleEndingSurahs(range, index)) out.push({ s, a: metaOf(index, s)!.count });
    return out;
  }
  for (const s of range.surahs) {
    const meta = metaOf(index, s);
    if (!meta) continue;
    for (let a = 1; a <= meta.count; a++) {
      if (mode === 'sambung_ayat') {
        // BR-02: bukan ayat terakhir surat; soal dan jawabannya di dalam rentang (AC-04).
        if (a >= meta.count || !range.contains(s, a) || !range.contains(s, a + 1)) continue;
        if (basmalah.has(pairKey(s, a)) || basmalah.has(pairKey(s, a + 1))) continue;
        // BR-05: mode tantangan tidak memakai ayat kembar (soal maupun jawaban).
        if (ctx.isChallenge && (duplicates.has(pairKey(s, a)) || duplicates.has(pairKey(s, a + 1)))) {
          continue;
        }
      } else {
        // tebak_surat: potongan ayat dari rentang, bukan basmalah (BR-06), bukan ayat kembar (BR-05).
        if (!range.contains(s, a)) continue;
        if (basmalah.has(pairKey(s, a))) continue;
        if (duplicates.has(pairKey(s, a))) continue;
      }
      out.push({ s, a });
    }
  }
  return out;
}

function ayahOption(source: QuranSource, s: number, a: number): Option | null {
  const ayah = source.surah(s)?.ayat[a - 1];
  if (!ayah || ayah.n !== a) return null;
  return {
    key: `a:${s}:${a}`,
    kind: 'ayah',
    s,
    a,
    text: ayah.arab,
    glyph: ayah.glyph,
    audio: ayah.audio,
  };
}

function surahOption(index: QuranIndex, s: number): Option | null {
  const meta = metaOf(index, s);
  if (!meta) return null;
  return { key: `s:${s}`, kind: 'surah', s, text: meta.name };
}

function promptOf(source: QuranSource, s: number, a: number): PromptAyah | null {
  const ayah = source.surah(s)?.ayat[a - 1];
  if (!ayah || ayah.n !== a) return null;
  return { s, a, arab: ayah.arab, glyph: ayah.glyph, audio: ayah.audio };
}

/** Ambil pengecoh dari generator berurutan; teks tidak boleh sama dengan jawaban benar (BR-04). */
function takeDistractors(
  correctKey: string,
  correctText: string,
  need: number,
  pool: Iterable<Option | null>,
): Option[] | null {
  const usedTexts = new Set<string>([correctText]);
  const usedKeys = new Set<string>([correctKey]);
  const picked: Option[] = [];
  for (const opt of pool) {
    if (picked.length >= need) break;
    if (!opt) continue;
    if (usedKeys.has(opt.key) || usedTexts.has(opt.text)) continue;
    usedKeys.add(opt.key);
    usedTexts.add(opt.text);
    picked.push(opt);
  }
  return picked.length === need ? picked : null;
}

function surahsByProximity(index: QuranIndex, target: number, order: (surahs: SurahMeta[]) => SurahMeta[]) {
  return order([...index.surahs]).sort((x, y) => Math.abs(x.n - target) - Math.abs(y.n - target) || x.n - y.n);
}

function buildQuestion(mode: QuizMode, ref: AyahRef, key: string, ctx: BuildContext): Question | null {
  if (mode === 'sambung_ayat') return buildSambungAyat(ref, key, ctx);
  if (mode === 'sambung_surat') return buildSambungSurat(ref, key, ctx);
  return buildTebakSurat(ref, key, ctx);
}

// ---------------------------------------------------------------------------
// Sambung Ayat (FR-10, BR-02, BR-03, BR-04)
// ---------------------------------------------------------------------------
function buildSambungAyat(ref: AyahRef, key: string, ctx: BuildContext): Question | null {
  const { s, a } = ref;
  const { index, source, range, optionCount, isChallenge } = ctx;
  const meta = metaOf(index, s);
  if (!meta || a >= meta.count) return null;
  const prompt = promptOf(source, s, a);
  const correct = ayahOption(source, s, a + 1);
  if (!prompt || !correct) return null;
  const { duplicates, basmalah } = refSets(index);
  const allowedAnswer = (cs: number, ca: number): boolean => {
    const m = metaOf(index, cs);
    if (!m) return false;
    if (ca >= m.count) return false;
    if (!range.contains(cs, ca) || !range.contains(cs, ca + 1)) return false;
    if (basmalah.has(pairKey(cs, ca)) || basmalah.has(pairKey(cs, ca + 1))) return false;
    if (isChallenge && (duplicates.has(pairKey(cs, ca)) || duplicates.has(pairKey(cs, ca + 1)))) return false;
    return true;
  };

  // Pengecoh: ayat lanjutan dari kandidat lain di rentang, utamakan surat yang sama (BR-03).
  function* pool(): Generator<Option | null> {
    // 1. Surat yang sama
    for (let ca = 1; ca < meta!.count; ca++) {
      if (ca === a) continue;
      if (!allowedAnswer(s, ca)) continue;
      yield ayahOption(source, s, ca + 1);
    }
    // 2. Surat lain di dalam rentang, terdekat dulu
    const inRange = surahsByProximity(index, s, (all) => all.filter((x) => x.n !== s && range.surahs.includes(x.n)));
    for (const m of inRange) {
      for (let ca = 1; ca < m.count; ca++) {
        if (!allowedAnswer(m.n, ca)) continue;
        yield ayahOption(source, m.n, ca + 1);
      }
    }
    // 3. Cadangan: surat terdekat di luar rentang yang sudah dimuat (BR-03 "rentang terdekat").
    const outside = surahsByProximity(index, s, (all) => all.filter((x) => !range.surahs.includes(x.n)));
    for (const m of outside) {
      for (let ca = 1; ca < m.count; ca++) {
        if (basmalah.has(pairKey(m.n, ca)) || basmalah.has(pairKey(m.n, ca + 1))) continue;
        if (isChallenge && (duplicates.has(pairKey(m.n, ca)) || duplicates.has(pairKey(m.n, ca + 1)))) {
          continue;
        }
        yield ayahOption(source, m.n, ca + 1);
      }
    }
  }

  const distractors = takeDistractors(correct.key, correct.text, optionCount - 1, pool());
  if (!distractors) return null;
  return {
    key,
    mode: 'sambung_ayat',
    candidate: ref,
    label: `QS. ${meta.name}: ${a}`,
    prompt: [prompt],
    options: shuffle([correct, ...distractors], ctx.rng),
    correctKey: correct.key,
    isChallenge,
  };
}

// ---------------------------------------------------------------------------
// Sambung Surat (FR-11, BR-14, BR-16, AC-15)
// ---------------------------------------------------------------------------

export const SAMBUNG_SURAT_MAX_SINGLE_CHARS = 110;
export const SAMBUNG_SURAT_MAX_SINGLE_WORDS = 18;
export const SAMBUNG_SURAT_MAX_COMBINED_CHARS = 150;
export const SAMBUNG_SURAT_MAX_COMBINED_WORDS = 24;

export function measureAyahLength(arab: string): { charCount: number; wordCount: number } {
  const words = arab.trim().split(/\s+/).filter(Boolean);
  const stripped = arab.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\s]/g, '');
  return {
    charCount: stripped.length,
    wordCount: words.length,
  };
}

/**
 * Memilih potongan ayat untuk soal Sambung Surat:
 * - Jika ayat terakhir panjang (>= 110 karakter Arab tanpa harakat/spasi atau >= 18 kata),
 *   tampilkan ayat terakhir saja.
 * - Jika ayat terakhir pendek, boleh digabung dengan ayat sebelumnya (prevVerse + lastVerse)
 *   hanya jika ayat sebelumnya juga pendek dan gabungan keduanya <= 24 kata & <= 150 karakter.
 */
export function selectSambungSuratPromptAyahs(
  lastVerse: PromptAyah,
  prevVerse: PromptAyah | null,
  rng: () => number,
): PromptAyah[] {
  const lastLen = measureAyahLength(lastVerse.arab);
  const lastIsLong =
    lastLen.charCount >= SAMBUNG_SURAT_MAX_SINGLE_CHARS ||
    lastLen.wordCount >= SAMBUNG_SURAT_MAX_SINGLE_WORDS;

  if (lastIsLong || !prevVerse) {
    return [lastVerse];
  }

  const prevLen = measureAyahLength(prevVerse.arab);
  const prevIsShort =
    prevLen.charCount < SAMBUNG_SURAT_MAX_SINGLE_CHARS &&
    prevLen.wordCount < SAMBUNG_SURAT_MAX_SINGLE_WORDS;
  const combinedOk =
    prevLen.wordCount + lastLen.wordCount <= SAMBUNG_SURAT_MAX_COMBINED_WORDS &&
    prevLen.charCount + lastLen.charCount <= SAMBUNG_SURAT_MAX_COMBINED_CHARS;

  if (prevIsShort && combinedOk && rng() < 0.5) {
    return [prevVerse, lastVerse];
  }

  return [lastVerse];
}

function buildSambungSurat(ref: AyahRef, key: string, ctx: BuildContext): Question | null {
  const { s } = ref;
  const { index, source, range, optionCount, isChallenge, rng } = ctx;
  const meta = metaOf(index, s);
  if (!meta || s >= 114) return null; // An-Nas tidak boleh jadi soal (BR-14)
  if (!range.contains(s, meta.count)) return null;

  // Jawaban benar: ayat pertama surat berikutnya, tanpa basmalah (EQuran.id tidak menempelkan basmalah).
  const correct = ayahOption(source, s + 1, 1);
  if (!correct) return null;

  const lastVerse = promptOf(source, s, meta.count);
  if (!lastVerse) return null;
  const prevVerse = meta.count >= 2 ? promptOf(source, s, meta.count - 1) : null;
  const prompt = selectSambungSuratPromptAyahs(lastVerse, prevVerse, rng);
  const takeTwo = prompt.length === 2;

  // Pengecoh: ayat pertama surat lain, bukan basmalah pembuka (BR-06).
  // Utamakan yang berada di rentang, terdekat dengan surat jawaban (BR-03).
  const basmalah = new Set(index.basmalahAyahs.map(([bs, ba]) => `${bs}:${ba}`));
  function* pool(): Generator<Option | null> {
    const answerSurah = s + 1;
    const inRange = index.surahs
      .filter((x) => x.n !== answerSurah && range.surahs.includes(x.n))
      .sort((x, y) => Math.abs(x.n - answerSurah) - Math.abs(y.n - answerSurah) || x.n - y.n);
    for (const m of inRange) {
      if (basmalah.has(`${m.n}:1`)) continue;
      yield ayahOption(source, m.n, 1);
    }
    // Surat di luar rentang, terdekat dulu. An-Nas boleh menjadi pengecoh, bukan soal.
    const outside = index.surahs
      .filter((x) => x.n !== answerSurah && !range.surahs.includes(x.n))
      .sort((x, y) => Math.abs(x.n - answerSurah) - Math.abs(y.n - answerSurah) || x.n - y.n);
    for (const m of outside) {
      if (basmalah.has(`${m.n}:1`)) continue;
      yield ayahOption(source, m.n, 1);
    }
  }

  const distractors = takeDistractors(correct.key, correct.text, optionCount - 1, pool());
  if (!distractors) return null;

  const label = takeTwo
    ? `QS. ${meta.name}: ${meta.count - 1}–${meta.count}`
    : `QS. ${meta.name}: ${meta.count}`;

  return {
    key,
    mode: 'sambung_surat',
    candidate: { s, a: meta.count },
    label,
    prompt,
    options: shuffle([correct, ...distractors], rng),
    correctKey: correct.key,
    isChallenge,
  };
}

// ---------------------------------------------------------------------------
// Tebak Nama Surat (FR-25, BR-05, BR-06, AC-07)
// ---------------------------------------------------------------------------
function buildTebakSurat(ref: AyahRef, key: string, ctx: BuildContext): Question | null {
  const { s, a } = ref;
  const { index, source, range, optionCount, isChallenge } = ctx;
  const meta = metaOf(index, s);
  if (!meta) return null;
  const prompt = promptOf(source, s, a);
  const correct = surahOption(index, s);
  if (!prompt || !correct) return null;

  function* pool(): Generator<Option | null> {
    const inRange = index.surahs
      .filter((x) => x.n !== s && range.surahs.includes(x.n))
      .sort((x, y) => Math.abs(x.n - s) - Math.abs(y.n - s) || x.n - y.n);
    for (const m of inRange) yield surahOption(index, m.n);
    const outside = index.surahs
      .filter((x) => x.n !== s && !range.surahs.includes(x.n))
      .sort((x, y) => Math.abs(x.n - s) - Math.abs(y.n - s) || x.n - y.n);
    for (const m of outside) yield surahOption(index, m.n);
  }

  // BR-04: teks pengecoh (nama surat) tidak boleh sama dengan jawaban benar; nama surat unik.
  const distractors = takeDistractors(correct.key, correct.text, optionCount - 1, pool());
  if (!distractors) return null;

  const afterCorrect: AfterCorrect = {
    surahNumber: s,
    surahName: meta.name,
    ayahCount: meta.count,
    ayatNumber: a,
  };

  return {
    key,
    mode: 'tebak_surat',
    candidate: ref,
    label: 'Potongan ayat',
    revealLabel: `QS. ${meta.name}: ${a}`,
    prompt: [prompt],
    options: shuffle([correct, ...distractors], ctx.rng),
    correctKey: correct.key,
    afterCorrect,
    isChallenge,
  };
}

/** Label yang boleh tampil sebelum menjawab. */
export function questionLabelBeforeAnswer(question: Question): string | null {
  // Mode tantangan menyembunyikan label surat dan nomor ayat sampai soal dijawab (FR-27).
  if (question.isChallenge) return null;
  if (question.mode === 'tebak_surat') return question.label;
  return question.label;
}

/** Label yang tampil setelah soal dijawab. */
export function questionLabelAfterAnswer(question: Question): string {
  return question.revealLabel ?? question.label;
}

/** Ukuran bank berdasarkan metadata: min(60, jumlah kandidat) (FR-30, BR-18). */
export function bankSizeForSelection(
  mode: QuizMode,
  selection: RangeSelection,
  index: QuranIndex,
  isChallenge = false,
): number {
  return Math.min(BANK_TARGET, candidateCountForSelection(mode, selection, index, isChallenge));
}

/** Jumlah kandidat soal sebelum dibatasi ukuran bank. */
export function candidateCountForSelection(
  mode: QuizMode,
  selection: RangeSelection,
  index: QuranIndex,
  isChallenge = false,
): number {
  const range = resolveRange(selection, index);
  if (!range) return 0;
  const { duplicates, basmalah } = refSets(index);
  if (mode === 'sambung_surat') return eligibleEndingSurahs(range, index).length;
  let n = 0;
  for (const s of range.surahs) {
    const meta = metaOf(index, s);
    if (!meta) continue;
    for (let a = 1; a <= meta.count; a++) {
      if (!range.contains(s, a)) continue;
      if (mode === 'sambung_ayat') {
        if (a >= meta.count || !range.contains(s, a + 1)) continue;
        if (basmalah.has(pairKey(s, a)) || basmalah.has(pairKey(s, a + 1))) continue;
        if (isChallenge && (duplicates.has(pairKey(s, a)) || duplicates.has(pairKey(s, a + 1)))) continue;
      } else {
        if (basmalah.has(pairKey(s, a))) continue;
        if (duplicates.has(pairKey(s, a))) continue;
      }
      n++;
    }
  }
  return n;
}
