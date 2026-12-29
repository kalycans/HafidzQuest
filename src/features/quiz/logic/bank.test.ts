import { describe, expect, it } from 'vitest';
import type { Question, RangeSelection } from '../../../types/quiz';
import {
  SESSION_BANK_TARGET,
  bankSizeForSelection,
  buildQuestionBank,
  buildQuestionBankWithStats,
  candidateCountForSelection,
  isBasmalahAyah,
  isDuplicateAyah,
  juzOfAyah,
  normalizeOptionCount,
  questionKeyFor,
  questionLabelAfterAnswer,
  questionLabelBeforeAnswer,
  selectSambungSuratPromptAyahs,
  type BuildBankOptions,
} from './bank';
import { resolveRange } from './range';
import { mulberry32 } from './rng';
import { fullSource, juz30, juzLain, loadSurah, sel, testIndex } from './testUtils';

function meta(s: number) {
  return testIndex.surahs[s - 1];
}

function ayah(s: number, a: number) {
  return loadSurah(s).ayat[a - 1];
}

function span(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

function bank(
  mode: BuildBankOptions['mode'],
  selection: RangeSelection,
  extra: Partial<BuildBankOptions> = {},
): ReturnType<typeof buildQuestionBankWithStats> {
  return buildQuestionBankWithStats({
    mode,
    selection,
    source: fullSource,
    rng: extra.rng ?? mulberry32(42),
    ...extra,
  });
}

function expectWellFormedOptions(q: Question, optionCount: 4 | 3 = 4) {
  expect(q.options).toHaveLength(optionCount);
  expect(new Set(q.options.map((o) => o.key)).size).toBe(optionCount);
  expect(new Set(q.options.map((o) => o.text)).size).toBe(optionCount);
  const correctOptions = q.options.filter((o) => o.key === q.correctKey);
  expect(correctOptions).toHaveLength(1);
  expect(q.options.map((o) => o.key)).toContain(q.correctKey);
  return correctOptions[0];
}

function expectedSambungAyatKeys(selection: RangeSelection, challenge: boolean): string[] {
  const range = resolveRange(selection, testIndex)!;
  const keys: string[] = [];
  for (const s of range.surahs) {
    for (let a = 1; a <= meta(s).count; a++) {
      if (a >= meta(s).count) continue;
      if (!range.contains(s, a) || !range.contains(s, a + 1)) continue;
      if (isBasmalahAyah(testIndex, s, a) || isBasmalahAyah(testIndex, s, a + 1)) continue;
      if (challenge && (isDuplicateAyah(testIndex, s, a) || isDuplicateAyah(testIndex, s, a + 1))) {
        continue;
      }
      keys.push(`sa:${s}:${a}`);
    }
  }
  return keys.sort();
}

function expectedTebakKeys(selection: RangeSelection): string[] {
  const range = resolveRange(selection, testIndex)!;
  const keys: string[] = [];
  for (const s of range.surahs) {
    for (let a = 1; a <= meta(s).count; a++) {
      if (!range.contains(s, a)) continue;
      if (isBasmalahAyah(testIndex, s, a) || isDuplicateAyah(testIndex, s, a)) continue;
      keys.push(`ts:${s}:${a}`);
    }
  }
  return keys.sort();
}

const basmalahText = loadSurah(1).ayat[0].arab.trim();

describe('Sambung Ayat (FR-10, BR-02, BR-03, BR-04, AC-04, AC-05, AC-06)', () => {
  it('Juz 30 Full: bank berisi 60 soal, tiap soal 4 pilihan unik dengan tepat satu jawaban benar', () => {
    const res = bank('sambung_ayat', juz30('full'));
    expect(res.questions).toHaveLength(60);
    expect(res.candidateCount).toBeGreaterThan(50);

    const range = resolveRange(juz30('full'), testIndex)!;
    const surahsWithEnoughDistractors: number[] = [];

    for (const q of res.questions) {
      expect(q.mode).toBe('sambung_ayat');
      expect(q.isChallenge).toBe(false);
      expect(q.prompt).toHaveLength(1);
      const p = q.prompt[0];
      expect(q.candidate).toEqual({ s: p.s, a: p.a });
      expect(q.key).toBe(questionKeyFor('sambung_ayat', q.candidate));
      expect(p.arab).toBe(ayah(p.s, p.a).arab);
      expect(p.audio).toBe(ayah(p.s, p.a).audio);
      expect(q.label).toBe(`QS. ${meta(p.s).name}: ${p.a}`);
      expect(q.afterCorrect).toBeUndefined();
      expect(q.revealLabel).toBeUndefined();

      // AC-04: soal dan jawaban berada di dalam rentang.
      expect(range.contains(p.s, p.a)).toBe(true);
      // BR-02 / AC-06: bukan ayat terakhir surat, ayat berikutnya ada di rentang.
      expect(p.a).toBeLessThan(meta(p.s).count);
      expect(range.contains(p.s, p.a + 1)).toBe(true);
      expect(isBasmalahAyah(testIndex, p.s, p.a)).toBe(false);
      expect(isBasmalahAyah(testIndex, p.s, p.a + 1)).toBe(false);

      const correct = expectWellFormedOptions(q);
      const next = ayah(p.s, p.a + 1);
      expect(correct).toMatchObject({
        key: `a:${p.s}:${p.a + 1}`,
        kind: 'ayah',
        s: p.s,
        a: p.a + 1,
        text: next.arab,
        audio: next.audio,
      });
      expect(correct.text.trim()).not.toBe(basmalahText);

      // Semua pengecoh: ayat lanjutan (ayat ke >= 2) dari surat di dalam rentang.
      const distractors = q.options.filter((o) => o.key !== q.correctKey);
      for (const opt of distractors) {
        expect(opt.kind).toBe('ayah');
        expect(range.surahs).toContain(opt.s);
        expect(opt.a).toBeGreaterThanOrEqual(2);
        expect(opt.a).toBeLessThanOrEqual(meta(opt.s).count);
        expect(opt.text).toBe(ayah(opt.s, opt.a!).arab);
        expect(opt.audio).toBe(ayah(opt.s, opt.a!).audio);
      }

      if (meta(p.s).count >= 5) {
        surahsWithEnoughDistractors.push(p.s);
        // BR-03: bila surat yang sama punya cukup pengecoh, semuanya dari surat itu.
        for (const opt of distractors) expect(opt.s).toBe(p.s);
      }
    }

    expect(surahsWithEnoughDistractors.length).toBeGreaterThan(0);
  });

  it('rentang satu surat (Juz 2 1/8): semua soal dan pilihan tetap di dalam Al-Baqarah', () => {
    const res = bank('sambung_ayat', juzLain(2, '1/8'), { target: 1000 });
    expect(res.questions).toHaveLength(15);
    for (const q of res.questions) {
      expect(q.prompt[0].s).toBe(2);
      for (const opt of q.options) expect(opt.s).toBe(2);
    }
    expect(res.questions.some((q) => q.prompt[0].a === 142)).toBe(true);
    expect(res.questions.some((q) => q.prompt[0].a === 157)).toBe(false);
  });

  it('BR-02 / AC-06: seluruh kandidat Juz 30 1/8 tidak pernah memakai ayat terakhir surat', () => {
    const res = bank('sambung_ayat', juz30('1/8'), { target: 100_000 });
    const keys = res.questions.map((q) => q.key).sort();
    expect(keys).toEqual(expectedSambungAyatKeys(juz30('1/8'), false));
    expect(res.questions).toHaveLength(67);
    expect(keys).not.toContain('sa:114:6'); // ayat terakhir An-Nas
    expect(keys).not.toContain('sa:100:11'); // ayat terakhir Al-'Adiyat (dalam rub' 240)
    expect(keys).not.toContain('sa:100:8'); // di luar rentang (mulai 100:9)
    expect(keys).toContain('sa:100:9');
    expect(keys).toContain('sa:100:10');
    expect(keys).toContain('sa:114:5'); // jawabannya 114:6, masih di dalam rentang
    for (const q of res.questions) {
      const p = q.prompt[0];
      expect(p.a).toBeLessThan(meta(p.s).count);
    }
  });

  it('BR-06: basmalah tidak pernah menjadi soal atau pilihan (Juz 1 1/8)', () => {
    const res = bank('sambung_ayat', juzLain(1, '1/8'), { target: 100_000 });
    const keys = res.questions.map((q) => q.key).sort();
    expect(keys).toEqual(expectedSambungAyatKeys(juzLain(1, '1/8'), false));
    expect(keys).not.toContain('sa:1:1'); // basmalah
    expect(keys).not.toContain('sa:1:7'); // ayat terakhir Al-Fatihah
    expect(keys).not.toContain('sa:2:25'); // ayat terakhir rub' (jawaban di luar rentang)
    expect(keys).toContain('sa:1:2');
    expect(keys).toContain('sa:1:6'); // jawabannya 1:7
    expect(keys).toContain('sa:2:24'); // jawabannya 2:25
    for (const q of res.questions) {
      for (const opt of q.options) {
        expect(opt.text.trim()).not.toBe(basmalahText);
      }
    }
  });

  it('BR-05: mode tantangan tidak memakai ayat kembar, mode biasa tetap memakainya', () => {
    const normal = bank('sambung_ayat', juz30('full'), { target: 100_000 });
    const challenge = bank('sambung_ayat', juz30('full'), { target: 100_000, isChallenge: true });

    const normalKeys = normal.questions.map((q) => q.key).sort();
    const challengeKeys = challenge.questions.map((q) => q.key).sort();
    expect(normalKeys).toEqual(expectedSambungAyatKeys(juz30('full'), false));
    expect(challengeKeys).toEqual(expectedSambungAyatKeys(juz30('full'), true));

    // 88:10 kembar dengan 69:22; 107:3 kembar dengan 69:34.
    for (const key of ['sa:88:9', 'sa:88:10', 'sa:107:2', 'sa:107:3']) {
      expect(normalKeys).toContain(key);
      expect(challengeKeys).not.toContain(key);
    }
    for (const q of challenge.questions) {
      const p = q.prompt[0];
      expect(q.isChallenge).toBe(true);
      expect(isDuplicateAyah(testIndex, p.s, p.a)).toBe(false);
      expect(isDuplicateAyah(testIndex, p.s, p.a + 1)).toBe(false);
    }
    expect(challengeKeys.length).toBeLessThan(normalKeys.length);
  });

  it('jumlah pilihan 3 dan posisi jawaban benar diacak (FR-12, FR-26)', () => {
    const three = bank('sambung_ayat', juz30('full'), { optionCount: 3 });
    for (const q of three.questions) expectWellFormedOptions(q, 3);

    const positions = new Set<number>();
    const counts = [0, 0, 0, 0];
    for (const q of bank('sambung_ayat', juz30('full')).questions) {
      const idx = q.options.findIndex((o) => o.key === q.correctKey);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(4);
      positions.add(idx);
      counts[idx]++;
    }
    expect([...positions].sort()).toEqual([0, 1, 2, 3]);
    for (const c of counts) expect(c).toBeGreaterThan(0);

    const positions3 = new Set<number>();
    for (const q of three.questions) {
      positions3.add(q.options.findIndex((o) => o.key === q.correctKey));
    }
    expect([...positions3].sort()).toEqual([0, 1, 2]);
  });
});

describe('Sambung Surat (FR-11, BR-14, BR-16, AC-15)', () => {
  it('Juz 30 Full: 36 soal akhir surat 78-113, jawaban ayat pertama surat berikutnya tanpa basmalah', () => {
    const res = bank('sambung_surat', juz30('full'), { target: 1000 });
    expect(res.questions).toHaveLength(36);
    expect(res.questions.map((q) => q.candidate.s).sort((a, b) => a - b)).toEqual(span(78, 113));
    expect(res.questions.some((q) => q.candidate.s === 114)).toBe(false); // BR-14: An-Nas bukan soal

    const promptLengths = new Set<number>();
    for (const q of res.questions) {
      const s = q.candidate.s;
      const count = meta(s).count;
      expect(q.mode).toBe('sambung_surat');
      expect(q.key).toBe(`ss:${s}`);
      expect(q.candidate).toEqual({ s, a: count });

      // Tampilan 1-2 ayat terakhir surat.
      const len = q.prompt.length;
      promptLengths.add(len);
      expect([1, 2]).toContain(len);
      expect(q.prompt.map((p) => p.s)).toEqual(Array(len).fill(s));
      expect(q.prompt.map((p) => p.a)).toEqual(len === 1 ? [count] : [count - 1, count]);
      for (const p of q.prompt) {
        expect(p.arab).toBe(ayah(s, p.a).arab);
        expect(p.audio).toBe(ayah(s, p.a).audio);
      }
      expect(q.label).toBe(len === 1 ? `QS. ${meta(s).name}: ${count}` : `QS. ${meta(s).name}: ${count - 1}–${count}`);

      // AC-15: jawaban benar = ayat pertama surat berikutnya.
      const correct = expectWellFormedOptions(q);
      const next = ayah(s + 1, 1);
      expect(correct).toMatchObject({
        key: `a:${s + 1}:1`,
        kind: 'ayah',
        s: s + 1,
        a: 1,
        text: next.arab,
        audio: next.audio,
      });
      expect(correct.text).toBe(loadSurah(s + 1).ayat[0].arab);
      expect(correct.text.trim()).not.toBe(basmalahText);

      for (const opt of q.options.filter((o) => o.key !== q.correctKey)) {
        expect(opt.kind).toBe('ayah');
        expect(opt.a).toBe(1);
        expect(opt.s).not.toBe(s + 1);
        expect(opt.text).toBe(loadSurah(opt.s).ayat[0].arab);
        expect(opt.text.trim()).not.toBe(basmalahText);
        // BR-03: cukup pengecoh di dalam rentang, jadi semuanya dari surat 78-114.
        expect(opt.s).toBeGreaterThanOrEqual(78);
        expect(opt.s).toBeLessThanOrEqual(114);
      }
    }
    expect([...promptLengths].sort()).toEqual([1, 2]);
  });

  it('An-Nas tidak pernah menjadi soal, termasuk saat rentang berakhir di 114:6', () => {
    for (const selection of [juz30('1/8'), juz30('1/4'), juz30('1/2_akhir'), juz30('full')]) {
      const res = bank('sambung_surat', selection, { target: 1000 });
      expect(res.questions.length).toBeGreaterThan(0);
      for (const q of res.questions) {
        expect(q.candidate.s).not.toBe(114);
        expect(q.options.find((o) => o.key === q.correctKey)!.s).toBeLessThanOrEqual(114);
      }
    }
  });

  it('bank mengikuti jumlah akhir surat di rentang dan memakai semua bila di bawah 50', () => {
    // 1/8: rub' 240 (100:9-114:6) → akhir surat 100-113 = 14.
    expect(bank('sambung_surat', juz30('1/8'), { target: 1000 }).questions).toHaveLength(14);
    // 1/4: 94:1-114:6 → akhir surat 94-113 = 20.
    expect(bank('sambung_surat', juz30('1/4'), { target: 1000 }).questions.map((q) => q.candidate.s).sort((a, b) => a - b)).toEqual(span(94, 113));
    // 1/2 Awal: 78-84 = 7 soal → bank < 10, sesi memakai semuanya.
    const kecil = bank('sambung_surat', juz30('1/2_awal'), { target: 1000 });
    expect(kecil.questions).toHaveLength(7);
    expect(bankSizeForSelection('sambung_surat', juz30('1/2_awal'), testIndex)).toBe(7);
    expect(candidateCountForSelection('sambung_surat', juz30('1/2_awal'), testIndex)).toBe(7);
    // 1/2 Akhir: 85-113 = 29.
    expect(bank('sambung_surat', juz30('1/2_akhir'), { target: 1000 }).questions).toHaveLength(29);
    // Target bank lebih kecil tetap dihormati.
    expect(bank('sambung_surat', juz30('full'), { target: 10 }).questions).toHaveLength(10);
  });

  it('BR-06: basmalah tidak dipakai sebagai pengecoh; pengecoh diambil dari rentang terdekat (BR-03)', () => {
    // Juz 1 1/8: satu-satunya kandidat adalah Al-Fatihah (akhir surat di dalam rentang).
    const res = bank('sambung_surat', juzLain(1, '1/8'), { target: 100 });
    expect(res.questions).toHaveLength(1);
    const q = res.questions[0];
    expect(q.key).toBe('ss:1');
    expect(q.correctKey).toBe('a:2:1');
    const keys = q.options.map((o) => o.key).sort();
    // 1:1 adalah basmalah → dilewati; pengecoh dari surat terdekat 3, 4, 5.
    expect(keys).toEqual(['a:2:1', 'a:3:1', 'a:4:1', 'a:5:1']);
    for (const opt of q.options) {
      expect(opt.text.trim()).not.toBe(basmalahText);
    }
  });

  it('BR-03: rentang dua surat (58-59) memakai pengecoh dalam rentang lalu Juz 28 terdekat', () => {
    const res = bank('sambung_surat', juzLain(28, '1/4'), { target: 100 });
    expect(res.questions).toHaveLength(1);
    const q = res.questions[0];
    expect(q.key).toBe('ss:58');
    expect(q.correctKey).toBe('a:59:1'); // ayat pertama surat berikutnya (di dalam rentang)
    expect(q.options.map((o) => o.key).sort()).toEqual(['a:58:1', 'a:59:1', 'a:60:1', 'a:62:1']);
  });

  it('BR-14: jawaban benar boleh berada di luar rentang (akhir Juz 29 → awal Juz 30)', () => {
    const res = bank('sambung_surat', juzLain(29, 'full'), { target: 1000 });
    expect(res.questions).toHaveLength(11);
    expect(res.questions.map((q) => q.candidate.s).sort((a, b) => a - b)).toEqual(span(67, 77));

    const q77 = res.questions.find((q) => q.candidate.s === 77)!;
    const correct = q77.options.find((o) => o.key === q77.correctKey)!;
    expect(q77.correctKey).toBe('a:78:1');
    expect(correct.s).toBe(78);
    expect(correct.text).toBe(loadSurah(78).ayat[0].arab);
    expect(q77.prompt.at(-1)).toMatchObject({ s: 77, a: meta(77).count });
    for (const opt of q77.options) {
      if (opt.key === q77.correctKey) continue;
      expect(opt.s).toBeGreaterThanOrEqual(67);
      expect(opt.s).toBeLessThanOrEqual(77);
    }

    const q67 = res.questions.find((q) => q.candidate.s === 67)!;
    expect(q67.correctKey).toBe('a:68:1');
  });
});

describe('Tebak Nama Surat (FR-25, BR-03, BR-04, BR-05, BR-06, AC-07)', () => {
  it('Juz 30 Full: kandidat = semua ayat rentang kecuali ayat kembar, pilihan berupa nama surat', () => {
    const res = bank('tebak_surat', juz30('full'), { target: 100_000 });
    const expectedKeys = expectedTebakKeys(juz30('full'));
    expect(res.questions.map((q) => q.key).sort()).toEqual(expectedKeys);
    expect(res.candidateCount).toBe(expectedKeys.length);
    expect(expectedKeys).not.toContain('ts:88:10'); // kembar dengan 69:22
    expect(expectedKeys).toContain('ts:88:9');

    const range = resolveRange(juz30('full'), testIndex)!;
    for (const q of res.questions) {
      expect(q.mode).toBe('tebak_surat');
      expect(q.prompt).toHaveLength(1);
      const p = q.prompt[0];
      expect(q.candidate).toEqual({ s: p.s, a: p.a });
      expect(q.key).toBe(questionKeyFor('tebak_surat', q.candidate));
      expect(range.contains(p.s, p.a)).toBe(true);
      expect(isDuplicateAyah(testIndex, p.s, p.a)).toBe(false);
      expect(isBasmalahAyah(testIndex, p.s, p.a)).toBe(false);
      expect(p.arab).toBe(ayah(p.s, p.a).arab);
      expect(p.audio).toBe(ayah(p.s, p.a).audio);

      // Label sebelum menjawab tidak membocorkan nama surat.
      expect(q.label).toBe('Potongan ayat');
      expect(questionLabelBeforeAnswer(q)).toBe('Potongan ayat');
      expect(q.revealLabel).toBe(`QS. ${meta(p.s).name}: ${p.a}`);
      expect(questionLabelAfterAnswer(q)).toBe(`QS. ${meta(p.s).name}: ${p.a}`);

      const correct = expectWellFormedOptions(q);
      expect(correct).toEqual({
        key: `s:${p.s}`,
        kind: 'surah',
        s: p.s,
        text: meta(p.s).name,
      });
      expect(correct.a).toBeUndefined();

      const distractors = q.options.filter((o) => o.key !== q.correctKey);
      for (const opt of distractors) {
        expect(opt.kind).toBe('surah');
        expect(opt.text).toBe(meta(opt.s).name);
        expect(opt.s).not.toBe(p.s);
        expect(opt.a).toBeUndefined();
        expect(opt.audio).toBeUndefined();
        // BR-03: cukup banyak surat di rentang → pengecoh dari dalam rentang.
        expect(opt.s).toBeGreaterThanOrEqual(78);
        expect(opt.s).toBeLessThanOrEqual(114);
      }

      // FR-25 / AC-07: info jumlah ayat setelah benar.
      expect(q.afterCorrect).toEqual({
        surahNumber: p.s,
        surahName: meta(p.s).name,
        ayahCount: meta(p.s).count,
        ayatNumber: p.a,
      });
    }

    // AC-07 eksplisit: Al-Ikhlas (112) → jumlah ayat sesuai metadata.
    const ikhlas = res.questions.find((q) => q.key === 'ts:112:1')!;
    expect(ikhlas.afterCorrect?.ayahCount).toBe(meta(112).count);
    expect(ikhlas.afterCorrect?.surahName).toBe(meta(112).name);
  });

  it('BR-06: basmalah (1:1) tidak dipakai; BR-05: ayat kembar (2:1) tidak dipakai', () => {
    const res = bank('tebak_surat', juzLain(1, '1/8'), { target: 100_000 });
    const keys = res.questions.map((q) => q.key).sort();
    expect(keys).toEqual(expectedTebakKeys(juzLain(1, '1/8')));
    expect(keys).not.toContain('ts:1:1');
    expect(keys).toContain('ts:1:2');
    expect(keys).not.toContain('ts:2:1'); // kembar dengan 30:1
    expect(keys).toContain('ts:2:2');
    for (const q of res.questions) {
      expect(q.prompt[0].arab.trim()).not.toBe(basmalahText);
    }
  });

  it('BR-03: rentang 58-59 memakai pengecoh dalam rentang lalu Juz 28 terdekat', () => {
    const res = bank('tebak_surat', juzLain(28, '1/4'), { target: 100_000 });
    expect(res.questions.length).toBeGreaterThan(0);
    const q58 = res.questions.find((q) => q.candidate.s === 58)!;
    const q59 = res.questions.find((q) => q.candidate.s === 59)!;
    expect(q59.key).not.toBe('ts:59:1'); // 59:1 kembar dengan 61:1 → dilewati
    expect(res.questions.some((q) => q.key === 'ts:59:1')).toBe(false);

    // 58: pengecoh 59 (dalam rentang), lalu 60 dan 61 (surat lain di Juz 28).
    expectWellFormedOptions(q58);
    expect(q58.options.map((o) => o.s).sort((a, b) => a - b)).toEqual([58, 59, 60, 61]);
    // 59: pengecoh 58 (dalam rentang), lalu 60 dan 61 (surat lain di Juz 28).
    expectWellFormedOptions(q59);
    expect(q59.options.map((o) => o.s).sort((a, b) => a - b)).toEqual([58, 59, 60, 61]);
  });

  it('jumlah pilihan 3 berlaku juga dan tetap satu jawaban benar', () => {
    const res = bank('tebak_surat', juz30('full'), { optionCount: 3, target: 100 });
    expect(res.questions).toHaveLength(100);
    for (const q of res.questions) expectWellFormedOptions(q, 3);
  });
});

describe('pengaturan bank: target, unseenFirst, excludeKeys, validasi (FR-30, BR-18, BR-19)', () => {
  it('target default 60 dan tidak melebihi jumlah kandidat', () => {
    expect(bank('tebak_surat', juz30('full')).questions).toHaveLength(60);
    expect(bank('tebak_surat', juz30('full')).candidateCount).toBeGreaterThan(60);
    expect(bank('tebak_surat', juz30('full'), { target: 5 }).questions).toHaveLength(5);
    // Bank 7 soal (1/2 Awal Juz 30) → semua kandidat dipakai meski target 60.
    expect(bank('sambung_surat', juz30('1/2_awal')).questions).toHaveLength(7);
  });

  it('mengutamakan kunci yang belum pernah keluar (BR-19)', () => {
    const all = bank('sambung_surat', juz30('full'), { target: 1000 }).questions;
    expect(all).toHaveLength(36);
    const seen = all.slice(0, 20).map((q) => q.key);
    const res = bank('sambung_surat', juz30('full'), { target: 10, unseenFirst: seen });
    expect(res.questions).toHaveLength(10);
    for (const q of res.questions) expect(seen).not.toContain(q.key);

    // Hanya 6 soal belum pernah keluar: keenamnya masuk, sisanya melengkapi dari yang sudah keluar.
    const seen30 = all.slice(0, 30).map((q) => q.key);
    const res2 = bank('sambung_surat', juz30('full'), { target: 10, unseenFirst: seen30 });
    expect(res2.questions).toHaveLength(10);
    expect(res2.questions.filter((q) => !seen30.includes(q.key))).toHaveLength(6);
  });

  it('menghormati excludeKeys (soal yang sudah dipakai di sesi berjalan)', () => {
    const all = bank('tebak_surat', juz30('full'), { target: 1000 }).questions.map((q) => q.key);
    const excluded = all.slice(0, 10);
    const res = bank('tebak_surat', juz30('full'), { target: 10, excludeKeys: excluded });
    expect(res.questions).toHaveLength(10);
    for (const q of res.questions) expect(excluded).not.toContain(q.key);
  });

  it('buildQuestionBank mengembalikan soal yang sama dengan buildQuestionBankWithStats untuk seed sama', () => {
    const args = { mode: 'tebak_surat' as const, selection: juz30('1/4'), source: fullSource };
    const direct = buildQuestionBank({ ...args, rng: mulberry32(99) });
    const stats = buildQuestionBankWithStats({ ...args, rng: mulberry32(99) });
    expect(direct).toEqual(stats.questions);
    expect(direct).toHaveLength(60);
  });

  it('rentang tanpa kandidat mode menghasilkan bank kosong', () => {
    const kosong = bank('sambung_surat', juzLain(2, '1/8'), { target: 1000 });
    expect(kosong.questions).toEqual([]);
    expect(kosong.candidateCount).toBe(0);

    const tidakSah = bank('tebak_surat', sel('juz30', 29, 'full'));
    expect(tidakSah.questions).toEqual([]);
    expect(tidakSah.candidateCount).toBe(0);
  });

  it('helper kunci, pendeteksi ayat kembar/basmalah, dan normalisasi jumlah pilihan', () => {
    expect(questionKeyFor('sambung_ayat', { s: 2, a: 255 })).toBe('sa:2:255');
    expect(questionKeyFor('sambung_surat', { s: 114, a: 6 })).toBe('ss:114');
    expect(questionKeyFor('tebak_surat', { s: 112, a: 1 })).toBe('ts:112:1');

    expect(isDuplicateAyah(testIndex, 88, 10)).toBe(true);
    expect(isDuplicateAyah(testIndex, 69, 22)).toBe(true);
    expect(isDuplicateAyah(testIndex, 88, 9)).toBe(false);
    expect(isBasmalahAyah(testIndex, 1, 1)).toBe(true);
    expect(isBasmalahAyah(testIndex, 27, 30)).toBe(false); // An-Naml 30 bukan basmalah pembuka
    expect(isBasmalahAyah(testIndex, 1, 2)).toBe(false);

    expect(normalizeOptionCount(undefined)).toBe(4);
    expect(normalizeOptionCount(4)).toBe(4);
    expect(normalizeOptionCount(3)).toBe(3);
    expect(normalizeOptionCount(5 as never)).toBe(4);
  });

  it('soal tantangan menyembunyikan label sebelum dijawab (FR-27)', () => {
    const q = bank('sambung_ayat', juz30('full'), { isChallenge: true }).questions[0];
    expect(q.isChallenge).toBe(true);
    expect(questionLabelBeforeAnswer(q)).toBeNull();
    expect(questionLabelAfterAnswer(q)).toBe(q.label);
  });
});

describe('Pemilihan potongan ayat Sambung Surat (panjang vs pendek)', () => {
  const shortVerse = (a: number, arab: string) => ({
    s: 98,
    a,
    arab,
    audio: `/audio/98/${a}.mp3`,
  });

  const longArab = Array.from({ length: 20 }, () => 'كَلِمَةٌ').join(' ');

  it('ayat terakhir panjang (>= 18 kata / >= 110 huruf) hanya menampilkan 1 ayat terakhir meski rng < 0.5', () => {
    const prev = shortVerse(7, 'إِنَّ الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ');
    const last = shortVerse(8, longArab);
    const picked = selectSambungSuratPromptAyahs(last, prev, () => 0.1);
    expect(picked).toEqual([last]);
  });

  it('ayat terakhir pendek + ayat sebelumnya pendek (gabungan <= 24 kata & <= 150 huruf) digabung saat rng < 0.5', () => {
    const prev = shortVerse(1, 'قُلْ هُوَ اللَّهُ أَحَدٌ');
    const last = shortVerse(2, 'اللَّهُ الصَّمَدُ');
    const picked = selectSambungSuratPromptAyahs(last, prev, () => 0.1);
    expect(picked).toEqual([prev, last]);
  });

  it('ayat terakhir pendek + ayat sebelumnya panjang tetap menampilkan ayat terakhir saja', () => {
    const prev = shortVerse(7, longArab);
    const last = shortVerse(8, 'ذَٰلِكَ لِمَنْ خَشِيَ رَبَّهُ');
    const picked = selectSambungSuratPromptAyahs(last, prev, () => 0.1);
    expect(picked).toEqual([last]);
  });
});

describe('Variasi soal & anti-repeat lintas sesi (bank >= 100 item)', () => {
  it('membangun bank >= 100 soal untuk Juz 30 Full dan menjaga 2 sesi beruntun tanpa overlap', () => {
    const bank1 = bank('sambung_ayat', juz30('full'), {
      target: SESSION_BANK_TARGET,
      rng: mulberry32(101),
    });
    expect(bank1.questions.length).toBeGreaterThanOrEqual(100);

    const sesi1 = bank1.questions.slice(0, 10);
    const sesi1Keys = sesi1.map((q) => q.key);
    // Tidak ada duplikat prompt dalam 1 sesi
    expect(new Set(sesi1Keys).size).toBe(10);

    const recentKeys = sesi1.map((q) => `${q.candidate.s}:${q.candidate.a}:${q.mode}`);

    const bank2 = bank('sambung_ayat', juz30('full'), {
      target: SESSION_BANK_TARGET,
      unseenFirst: recentKeys,
      rng: mulberry32(202),
    });
    const sesi2 = bank2.questions.slice(0, 10);
    const sesi2Keys = sesi2.map((q) => q.key);
    expect(new Set(sesi2Keys).size).toBe(10);

    // 2 sesi beruntun pada Juz yang sama tidak mengulang soal dari sesi pertama
    const overlap = sesi2Keys.filter((k) => sesi1Keys.includes(k));
    expect(overlap).toHaveLength(0);
  });

  it('soal Juz 30 (termasuk QS. An-Nas) hanya menghasilkan distractor dari Juz 30', () => {
    for (const mode of ['sambung_ayat', 'sambung_surat', 'tebak_surat'] as const) {
      const res = bank(mode, juz30('full'), { target: 200, rng: mulberry32(77) });
      expect(res.questions.length).toBeGreaterThan(0);

      for (const q of res.questions) {
        for (const opt of q.options) {
          expect(opt.s).toBeGreaterThanOrEqual(78);
          expect(opt.s).toBeLessThanOrEqual(114);
          if (opt.a !== undefined) {
            expect(juzOfAyah(testIndex, opt.s, opt.a)).toBe(30);
          }
        }
      }

      if (mode === 'sambung_ayat' || mode === 'tebak_surat') {
        const anNasQuestions = res.questions.filter((q) => q.candidate.s === 114);
        expect(anNasQuestions.length).toBeGreaterThan(0);
        for (const q of anNasQuestions) {
          for (const opt of q.options) {
            expect(opt.s).toBeGreaterThanOrEqual(78);
            expect(opt.s).toBeLessThanOrEqual(114);
          }
        }
      }
    }
  });
});
