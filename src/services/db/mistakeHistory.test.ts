import { describe, expect, it } from 'vitest';
import type { Question } from '../../types/quiz';
import {
  clearStudentMistakes,
  createMemoryMistakeStore,
  getTopMistakes,
  recordMistake,
  recordQuestionMistake,
} from './mistakeHistory';

function makeQuestion(surah: number, ayahs: number[], mode: Question['mode'] = 'sambung_ayat'): Question {
  return {
    key: `${mode}:${surah}:${ayahs[0]}`,
    mode,
    candidate: { s: surah, a: ayahs[0] },
    label: `QS. ${surah}: ${ayahs[0]}`,
    prompt: ayahs.map((a) => ({
      s: surah,
      a,
      arab: `ayat-${surah}-${a}`,
      audio: `https://example.com/${surah}_${a}.mp3`,
    })),
    options: [
      { key: 'A', kind: 'ayah', s: surah, a: ayahs[0] + 1, text: 'opsi A' },
      { key: 'B', kind: 'ayah', s: surah, a: ayahs[0] + 2, text: 'opsi B' },
    ],
    correctKey: 'A',
    isChallenge: false,
  };
}

describe('mistakeHistory', () => {
  it('mencatat kesalahan di semua mode (sambung_ayat, sambung_surat, tebak_surat, expert_voice)', async () => {
    const store = createMemoryMistakeStore();

    const e1 = await recordQuestionMistake(
      {
        studentId: 'stu_1',
        question: makeQuestion(78, [1], 'sambung_ayat'),
        mode: 'sambung_ayat',
        juz: 30,
        wrongAt: '2026-12-29T08:00:00.000Z',
      },
      store,
    );
    const e2 = await recordQuestionMistake(
      {
        studentId: 'stu_1',
        question: makeQuestion(98, [7, 8], 'sambung_surat'),
        mode: 'sambung_surat',
        juz: 30,
        wrongAt: '2026-12-29T08:01:00.000Z',
      },
      store,
    );
    const e3 = await recordQuestionMistake(
      {
        studentId: 'stu_1',
        question: makeQuestion(105, [1], 'tebak_surat'),
        mode: 'tebak_surat',
        juz: 30,
        wrongAt: '2026-12-29T08:02:00.000Z',
      },
      store,
    );
    const e4 = await recordQuestionMistake(
      {
        studentId: 'stu_1',
        question: makeQuestion(67, [3], 'sambung_ayat'),
        mode: 'expert_voice',
        juz: 29,
        wrongAt: '2026-12-29T08:03:00.000Z',
      },
      store,
    );

    expect(e1.wrongCount).toBe(1);
    expect(e1.endAyah).toBeUndefined();
    expect(e2.startAyah).toBe(7);
    expect(e2.endAyah).toBe(8);
    expect(e3.mode).toBe('tebak_surat');
    expect(e4.mode).toBe('expert_voice');
    expect(e4.juz).toBe(29);
  });

  it('menambah wrongCount dan memperbarui lastWrongAt jika kombinasi studentId + surahNumber + startAyah + mode sudah ada', async () => {
    const store = createMemoryMistakeStore();

    const first = await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 80,
        startAyah: 12,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T08:00:00.000Z',
      },
      store,
    );
    expect(first.wrongCount).toBe(1);
    expect(first.lastWrongAt).toBe('2026-12-29T08:00:00.000Z');

    const second = await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 80,
        startAyah: 12,
        endAyah: 13,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T09:15:00.000Z',
      },
      store,
    );
    expect(second.wrongCount).toBe(2);
    expect(second.lastWrongAt).toBe('2026-12-29T09:15:00.000Z');
    expect(second.endAyah).toBe(13);

    // Mode berbeda pada ayat yang sama dihitung sebagai entri terpisah
    const otherMode = await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 80,
        startAyah: 12,
        juz: 30,
        mode: 'expert_voice',
        wrongAt: '2026-12-29T09:20:00.000Z',
      },
      store,
    );
    expect(otherMode.wrongCount).toBe(1);
  });

  it('mengisolasi riwayat kesalahan antar student_id', async () => {
    const store = createMemoryMistakeStore();

    await recordMistake(
      {
        studentId: 'stu_A',
        surahNumber: 114,
        startAyah: 1,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T08:00:00.000Z',
      },
      store,
    );
    await recordMistake(
      {
        studentId: 'stu_A',
        surahNumber: 114,
        startAyah: 1,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T08:05:00.000Z',
      },
      store,
    );
    await recordMistake(
      {
        studentId: 'stu_B',
        surahNumber: 114,
        startAyah: 1,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T08:10:00.000Z',
      },
      store,
    );

    const topA = await getTopMistakes('stu_A', {}, store);
    const topB = await getTopMistakes('stu_B', {}, store);

    expect(topA).toHaveLength(1);
    expect(topA[0]?.wrongCount).toBe(2);
    expect(topB).toHaveLength(1);
    expect(topB[0]?.wrongCount).toBe(1);

    await clearStudentMistakes('stu_A', store);
    expect(await getTopMistakes('stu_A', {}, store)).toHaveLength(0);
    expect(await getTopMistakes('stu_B', {}, store)).toHaveLength(1);
  });

  it('mengurutkan getTopMistakes dari wrongCount tertinggi lalu lastWrongAt terbaru serta mendukung filter limit & mode', async () => {
    const store = createMemoryMistakeStore();

    // Surah 78:5 -> salah 1x (paling lama)
    await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 78,
        startAyah: 5,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T07:00:00.000Z',
      },
      store,
    );
    // Surah 79:10 -> salah 3x
    for (let i = 0; i < 3; i += 1) {
      await recordMistake(
        {
          studentId: 'stu_1',
          surahNumber: 79,
          startAyah: 10,
          juz: 30,
          mode: 'sambung_ayat',
          wrongAt: `2026-12-29T08:0${i}:00.000Z`,
        },
        store,
      );
    }
    // Surah 81:2 -> salah 2x (lebih baru)
    await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 81,
        startAyah: 2,
        juz: 30,
        mode: 'tebak_surat',
        wrongAt: '2026-12-29T09:00:00.000Z',
      },
      store,
    );
    await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 81,
        startAyah: 2,
        juz: 30,
        mode: 'tebak_surat',
        wrongAt: '2026-12-29T09:30:00.000Z',
      },
      store,
    );
    // Surah 82:1 -> salah 2x (lebih lama dari 81:2)
    await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 82,
        startAyah: 1,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T07:10:00.000Z',
      },
      store,
    );
    await recordMistake(
      {
        studentId: 'stu_1',
        surahNumber: 82,
        startAyah: 1,
        juz: 30,
        mode: 'sambung_ayat',
        wrongAt: '2026-12-29T07:20:00.000Z',
      },
      store,
    );

    const allTop = await getTopMistakes('stu_1', {}, store);
    expect(allTop.map((e) => `${e.surahNumber}:${e.startAyah}(${e.wrongCount})`)).toEqual([
      '79:10(3)',
      '81:2(2)',
      '82:1(2)',
      '78:5(1)',
    ]);

    const limited = await getTopMistakes('stu_1', { limit: 2 }, store);
    expect(limited).toHaveLength(2);
    expect(limited.map((e) => e.surahNumber)).toEqual([79, 81]);

    const onlySambungAyat = await getTopMistakes('stu_1', { mode: 'sambung_ayat' }, store);
    expect(onlySambungAyat.map((e) => e.surahNumber)).toEqual([79, 82, 78]);
  });
});
