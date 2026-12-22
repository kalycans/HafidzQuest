import { describe, expect, it } from 'vitest';
import {
  ALL_COUNTS,
  ALL_MODES,
  JUZ_30,
  allModeAvailability,
  countChoices,
  defaultCount,
  eligibleEndingSurahs,
  isCountAllowed,
  isValidSelection,
  modeAvailability,
  portionsForCategory,
  resolveRange,
  rubsForSelection,
  surahScope,
  surahsInJuz,
} from './range';
import { bankSizeForSelection as bankSizeFromBank, candidateCountForSelection } from './bank';
import { juz30, juzLain, sel, testIndex } from './testUtils';
import { surahRangePortion } from '../../../lib/surahRange';

function surahName(s: number): string {
  return testIndex.surahs[s - 1].name;
}

function countOf(s: number): number {
  return testIndex.surahs[s - 1].count;
}

function span(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

function sumAyahs(surahs: number[]): number {
  return surahs.reduce((sum, s) => sum + countOf(s), 0);
}

describe('pilihan rentang dan porsi (FR-07, BR-13)', () => {
  it('hanya menerima kombinasi kategori, juz, dan porsi yang sah', () => {
    expect(portionsForCategory('juz30')).toEqual(['1/8', '1/4', '1/2_awal', '1/2_akhir', 'full']);
    expect(portionsForCategory('juz_lain')).toEqual(['1/8', '1/4', '1/2_awal', 'full']);

    expect(isValidSelection(juz30('full'))).toBe(true);
    expect(isValidSelection(sel('juz30', 29, 'full'))).toBe(false);
    expect(isValidSelection(sel('juz_lain', 30, 'full'))).toBe(false);
    expect(isValidSelection(sel('juz_lain', 0, 'full'))).toBe(false);
    expect(isValidSelection(juzLain(1, 'full'))).toBe(true);
    expect(isValidSelection(juzLain(29, 'full'))).toBe(true);
    expect(isValidSelection(juzLain(1, '1/2_akhir'))).toBe(false);
    expect(isValidSelection({ category: 'lain', juz: 1, portion: 'full' } as never)).toBe(false);
  });

  it('Juz 30: 1/8 = rub\' 240, 1/4 = rub\' 239-240, porsi per surat memakai daftar surat', () => {
    expect(rubsForSelection(juz30('1/8'), testIndex).map((r) => r.rub)).toEqual([240]);
    expect(rubsForSelection(juz30('1/4'), testIndex).map((r) => r.rub)).toEqual([239, 240]);
    expect(rubsForSelection(juz30('1/2_awal'), testIndex)).toEqual([]);
    expect(rubsForSelection(juz30('1/2_akhir'), testIndex)).toEqual([]);
    expect(rubsForSelection(juz30('full'), testIndex)).toEqual([]);
  });

  it('Juz 1-29: rub\' dihitung dari nomor juz (8 rub\' per juz)', () => {
    expect(rubsForSelection(juzLain(1, '1/8'), testIndex).map((r) => r.rub)).toEqual([1]);
    expect(rubsForSelection(juzLain(1, '1/2_awal'), testIndex).map((r) => r.rub)).toEqual([1, 2, 3, 4]);
    expect(rubsForSelection(juzLain(1, 'full'), testIndex).map((r) => r.rub)).toEqual(span(1, 8));
    expect(rubsForSelection(juzLain(2, '1/8'), testIndex).map((r) => r.rub)).toEqual([9]);
    expect(rubsForSelection(juzLain(29, 'full'), testIndex).map((r) => r.rub)).toEqual(span(225, 232));
    expect(rubsForSelection(juzLain(29, '1/2_awal'), testIndex).map((r) => r.rub)).toEqual(span(225, 228));
    expect(rubsForSelection(juzLain(29, '1/2_akhir'), testIndex)).toEqual([]);
  });

  it('batas rub\' diambil dari metadata mushaf, bukan angka ketikan (BR-13)', () => {
    const rub240 = testIndex.rubs[239];
    expect(rub240).toMatchObject({ rub: 240, juz: 30, start: [100, 9], end: [114, 6] });
    const range = resolveRange(juz30('1/8'), testIndex)!;
    expect(range.start).toEqual({ s: rub240.start[0], a: rub240.start[1] });
    expect(range.end).toEqual({ s: rub240.end[0], a: rub240.end[1] });
    expect(range.ayahCount).toBe(rub240.count);
    expect(range.ayahCount).toBe(82);

    const rub1 = testIndex.rubs[0];
    const r1 = resolveRange(juzLain(1, '1/8'), testIndex)!;
    expect(r1.start).toEqual({ s: rub1.start[0], a: rub1.start[1] });
    expect(r1.end).toEqual({ s: rub1.end[0], a: rub1.end[1] });
    expect(r1.ayahCount).toBe(rub1.count);
  });
});

describe('resolveRange', () => {
  it('Juz 30 1/8: An-Nas 100:9 sampai 114:6', () => {
    const range = resolveRange(juz30('1/8'), testIndex)!;
    expect(range.selection).toEqual(juz30('1/8'));
    expect(range.surahs).toEqual(span(100, 114));
    expect(range.bySurah).toBe(false);
    expect(range.ayahCount).toBe(82);
    expect(range.contains(100, 9)).toBe(true);
    expect(range.contains(100, 8)).toBe(false);
    expect(range.contains(114, 6)).toBe(true);
    expect(range.contains(114, 7)).toBe(false);
    expect(range.contains(99, 1)).toBe(false);
    expect(range.contains(105, 1)).toBe(true);
  });

  it('Juz 30 1/2 Awal (78-84) dan 1/2 Akhir (85-114) dibagi per surat', () => {
    const awal = resolveRange(juz30('1/2_awal'), testIndex)!;
    expect(awal.surahs).toEqual(span(78, 84));
    expect(awal.bySurah).toBe(true);
    expect(awal.start).toEqual({ s: 78, a: 1 });
    expect(awal.end).toEqual({ s: 84, a: countOf(84) });
    expect(awal.ayahCount).toBe(sumAyahs(span(78, 84)));
    expect(awal.contains(84, countOf(84))).toBe(true);
    expect(awal.contains(84, countOf(84) + 1)).toBe(false);
    expect(awal.contains(85, 1)).toBe(false);
    expect(awal.contains(77, 50)).toBe(false);

    const akhir = resolveRange(juz30('1/2_akhir'), testIndex)!;
    expect(akhir.surahs).toEqual(span(85, 114));
    expect(akhir.bySurah).toBe(true);
    expect(akhir.start).toEqual({ s: 85, a: 1 });
    expect(akhir.end).toEqual({ s: 114, a: countOf(114) });
    expect(akhir.ayahCount).toBe(sumAyahs(span(85, 114)));

    const full = resolveRange(juz30('full'), testIndex)!;
    expect(full.surahs).toEqual(span(78, 114));
    expect(full.bySurah).toBe(true);
    expect(full.ayahCount).toBe(sumAyahs(span(78, 114)));
    expect(awal.ayahCount + akhir.ayahCount).toBe(full.ayahCount);
  });

  it('Juz 1-29: porsi 1/2 Awal adalah hizb pertama (4 rub\') dan porsi 1/8 satu rub\'', () => {
    const juz2 = resolveRange(juzLain(2, '1/8'), testIndex)!;
    expect(juz2.surahs).toEqual([2]);
    expect(juz2.start).toEqual({ s: 2, a: 142 });
    expect(juz2.end).toEqual({ s: 2, a: 157 });
    expect(juz2.ayahCount).toBe(16);
    expect(juz2.bySurah).toBe(false);
    expect(juz2.contains(2, 142)).toBe(true);
    expect(juz2.contains(2, 141)).toBe(false);
    expect(juz2.contains(2, 157)).toBe(true);
    expect(juz2.contains(2, 158)).toBe(false);

    const juz1 = resolveRange(juzLain(1, '1/8'), testIndex)!;
    expect(juz1.surahs).toEqual([1, 2]);
    expect(juz1.start).toEqual({ s: 1, a: 1 });
    expect(juz1.end).toEqual({ s: 2, a: 25 });
    expect(juz1.ayahCount).toBe(testIndex.rubs[0].count);
    expect(juz1.contains(1, 7)).toBe(true);
    expect(juz1.contains(2, 25)).toBe(true);
    expect(juz1.contains(2, 26)).toBe(false);

    const juz29Full = resolveRange(juzLain(29, 'full'), testIndex)!;
    expect(juz29Full.surahs).toEqual(span(67, 77));
    expect(juz29Full.end).toEqual({ s: 77, a: countOf(77) });
  });

  it('mengembalikan null untuk pilihan tidak sah', () => {
    expect(resolveRange(sel('juz30', 29, 'full'), testIndex)).toBeNull();
    expect(resolveRange(juzLain(1, '1/2_akhir'), testIndex)).toBeNull();
    expect(resolveRange(sel('juz_lain', 31, 'full'), testIndex)).toBeNull();
  });
});

describe('pemilihan surat (Full atau rentang surat)', () => {
  it('menerima rentang surat yang sah dan menolak yang rusak atau di luar cakupan', () => {
    expect(isValidSelection(juz30(surahRangePortion(78, 114)))).toBe(true);
    expect(isValidSelection(juz30(surahRangePortion(85, 114)))).toBe(true);
    expect(isValidSelection(juzLain(1, surahRangePortion(1, 2)))).toBe(true);
    expect(isValidSelection(juz30(surahRangePortion(77, 114)))).toBe(false);
    expect(isValidSelection(juz30(surahRangePortion(114, 78)))).toBe(false);
    expect(isValidSelection({ category: 'juz30', juz: 30, portion: 'surat:78-115' } as never)).toBe(false);
    expect(isValidSelection({ category: 'juz30', juz: 30, portion: 'surat:78' } as never)).toBe(false);
  });

  it('surahScope mengikuti juz yang dipilih', () => {
    expect(surahScope('juz30', 30, testIndex)).toMatchObject({ first: 78, last: 114 });
    expect(surahScope('juz30', 30, testIndex)?.surahs).toEqual(span(78, 114));
    expect(surahScope('juz_lain', 29, testIndex)).toMatchObject({ first: 67, last: 77 });
    expect(surahScope('juz_lain', 2, testIndex)).toMatchObject({ first: 2, last: 2 });
    expect(surahScope('juz_lain', 30, testIndex)).toBeNull();
  });

  it('rentang surat Juz 30 memakai surat utuh dan tanpa rub\'', () => {
    const selection = juz30(surahRangePortion(85, 114));
    const range = resolveRange(selection, testIndex)!;
    expect(range.selection).toEqual(selection);
    expect(range.surahs).toEqual(span(85, 114));
    expect(range.rubs).toEqual([]);
    expect(range.bySurah).toBe(true);
    expect(range.start).toEqual({ s: 85, a: 1 });
    expect(range.end).toEqual({ s: 114, a: countOf(114) });
    expect(range.ayahCount).toBe(sumAyahs(span(85, 114)));
    expect(range.contains(85, 1)).toBe(true);
    expect(range.contains(85, 0)).toBe(false);
    expect(range.contains(114, countOf(114))).toBe(true);
    expect(range.contains(114, countOf(114) + 1)).toBe(false);
    expect(range.contains(84, 1)).toBe(false);
    expect(rubsForSelection(selection, testIndex)).toEqual([]);

    const single = resolveRange(juz30(surahRangePortion(114, 114)), testIndex)!;
    expect(single.surahs).toEqual([114]);
    expect(single.start).toEqual({ s: 114, a: 1 });
    expect(single.end).toEqual({ s: 114, a: countOf(114) });
  });

  it('rentang surat Juz 1-29 mengambil surat utuh di dalam juz tersebut', () => {
    const juz1 = resolveRange(juzLain(1, surahRangePortion(1, 2)), testIndex)!;
    expect(juz1.surahs).toEqual([1, 2]);
    expect(juz1.start).toEqual({ s: 1, a: 1 });
    expect(juz1.end).toEqual({ s: 2, a: countOf(2) });
    expect(juz1.ayahCount).toBe(countOf(1) + countOf(2));
    expect(rubsForSelection(juzLain(1, surahRangePortion(1, 2)), testIndex)).toEqual([]);

    const juz29 = resolveRange(juzLain(29, surahRangePortion(67, 69)), testIndex)!;
    expect(juz29.surahs).toEqual([67, 68, 69]);
    expect(juz29.start).toEqual({ s: 67, a: 1 });
    expect(juz29.end).toEqual({ s: 69, a: countOf(69) });

    expect(resolveRange(juzLain(2, surahRangePortion(1, 2)), testIndex)).toBeNull();
    expect(resolveRange(juz30(surahRangePortion(77, 78)), testIndex)).toBeNull();
  });

  it('ketersediaan mode mengikuti surat yang dipilih', () => {
    const single = allModeAvailability(juz30(surahRangePortion(78, 78)), testIndex);
    expect(single.sambung_ayat.enabled).toBe(true);
    expect(single.sambung_surat.enabled).toBe(true);
    expect(single.tebak_surat.enabled).toBe(false);
    expect(single.tebak_surat.reason).toContain('2 surat');

    const pasangan = allModeAvailability(juz30(surahRangePortion(78, 79)), testIndex);
    expect(ALL_MODES.every((mode) => pasangan[mode].enabled)).toBe(true);

    const anNas = allModeAvailability(juz30(surahRangePortion(114, 114)), testIndex);
    expect(anNas.sambung_ayat.enabled).toBe(true);
    expect(anNas.sambung_surat.enabled).toBe(false);
    expect(anNas.sambung_surat.reason).toContain('akhir surat');
  });

  it('bank soal rentang surat memakai kandidat surat terpilih', () => {
    expect(bankSizeFromBank('sambung_surat', juz30(surahRangePortion(100, 114)), testIndex)).toBe(14);
    expect(candidateCountForSelection('sambung_ayat', juz30(surahRangePortion(114, 114)), testIndex)).toBe(5);
    expect(bankSizeFromBank('sambung_surat', juzLain(29, surahRangePortion(67, 69)), testIndex)).toBe(3);
  });
});

describe('eligibleEndingSurahs (akhir surat di dalam rentang, BR-14, BR-16)', () => {
  it('Juz 30 1/8: surat 100-113 saja; An-Nas tidak pernah menjadi soal', () => {
    const range = resolveRange(juz30('1/8'), testIndex)!;
    const endings = eligibleEndingSurahs(range, testIndex);
    expect(endings).toEqual(span(100, 113));
    expect(endings).not.toContain(114);
    expect(endings).toHaveLength(14);
  });

  it('Juz 30 1/2 Awal, 1/2 Akhir, dan Full', () => {
    expect(eligibleEndingSurahs(resolveRange(juz30('1/2_awal'), testIndex)!, testIndex)).toEqual(span(78, 84));
    expect(eligibleEndingSurahs(resolveRange(juz30('1/2_akhir'), testIndex)!, testIndex)).toEqual(span(85, 113));
    expect(eligibleEndingSurahs(resolveRange(juz30('full'), testIndex)!, testIndex)).toEqual(span(78, 113));
  });

  it('Juz 1-29 mengikuti rub\' yang dipilih', () => {
    const range1 = resolveRange(juzLain(1, '1/8'), testIndex)!;
    expect(eligibleEndingSurahs(range1, testIndex)).toEqual([1]);

    const juz2 = resolveRange(juzLain(2, '1/8'), testIndex)!;
    expect(eligibleEndingSurahs(juz2, testIndex)).toEqual([]);

    const juz28Separuh = resolveRange(juzLain(28, '1/4'), testIndex)!;
    expect(juz28Separuh.surahs).toEqual([58, 59]);
    expect(eligibleEndingSurahs(juz28Separuh, testIndex)).toEqual([58]);

    const juz29Full = resolveRange(juzLain(29, 'full'), testIndex)!;
    expect(eligibleEndingSurahs(juz29Full, testIndex)).toEqual(span(67, 77));
  });
});

describe('ketersediaan mode (FR-08, BR-14, BR-16, AC-16)', () => {
  it('Juz 30 1/8 memuat akhir surat dan lebih dari satu surat: ketiga mode aktif', () => {
    const availability = allModeAvailability(juz30('1/8'), testIndex);
    expect(ALL_MODES.every((mode) => availability[mode].enabled)).toBe(true);
    expect(Object.keys(availability).sort()).toEqual([...ALL_MODES].sort());
  });

  it('Juz 2 1/8 hanya berisi Al-Baqarah: Sambung Surat dan Tebak Nama Surat nonaktif dengan alasan', () => {
    const range = resolveRange(juzLain(2, '1/8'), testIndex)!;
    expect(range.surahs).toEqual([2]);

    const sambungAyat = modeAvailability('sambung_ayat', juzLain(2, '1/8'), testIndex);
    expect(sambungAyat.enabled).toBe(true);

    const sambungSurat = modeAvailability('sambung_surat', juzLain(2, '1/8'), testIndex);
    expect(sambungSurat.enabled).toBe(false);
    expect(sambungSurat.reason).toBeTruthy();
    expect(sambungSurat.reason).toContain('akhir surat');

    const tebakSurat = modeAvailability('tebak_surat', juzLain(2, '1/8'), testIndex);
    expect(tebakSurat.enabled).toBe(false);
    expect(tebakSurat.reason).toContain('2 surat');
  });

  it('Juz 28 1/8 (satu surat) menonaktifkan dua mode, 1/4 (58-59) mengaktifkan semuanya', () => {
    const satu = allModeAvailability(juzLain(28, '1/8'), testIndex);
    expect(satu.sambung_ayat.enabled).toBe(true);
    expect(satu.sambung_surat.enabled).toBe(false);
    expect(satu.sambung_surat.reason).toContain('akhir surat');
    expect(satu.tebak_surat.enabled).toBe(false);

    const dua = allModeAvailability(juzLain(28, '1/4'), testIndex);
    expect(dua.sambung_ayat.enabled).toBe(true);
    expect(dua.sambung_surat.enabled).toBe(true);
    expect(dua.tebak_surat.enabled).toBe(true);
  });

  it('rentang yang berakhir di akhir surat tetap mengaktifkan Sambung Surat', () => {
    expect(modeAvailability('sambung_surat', juzLain(29, 'full'), testIndex).enabled).toBe(true);
    expect(modeAvailability('sambung_surat', juzLain(1, '1/8'), testIndex).enabled).toBe(true);
  });
});

describe('bank soal dan pilihan jumlah (FR-09, FR-30, BR-18, AC-19, AC-20)', () => {
  it('bank 14 soal: hanya 10 yang aktif; 20, 30, 50 nonaktif dengan penjelasan', () => {
    const choices = countChoices(14);
    expect(choices.forcedCount).toBeNull();
    expect(choices.available).toEqual([10]);
    const disabled = choices.options.filter((o) => !o.enabled);
    expect(disabled.map((o) => o.count)).toEqual([20, 30, 50]);
    for (const opt of disabled) {
      expect(opt.reason).toContain('14 soal');
      expect(opt.reason).toContain(String(opt.count));
    }
    expect(defaultCount(choices)).toBe(10);
    expect(isCountAllowed(choices, 10)).toBe(true);
    expect(isCountAllowed(choices, 20)).toBe(false);
  });

  it('bank 8 soal (< 10): sesi memakai semua soal, tidak ada pilihan jumlah', () => {
    const choices = countChoices(8);
    expect(choices.forcedCount).toBe(8);
    expect(choices.available).toEqual([]);
    expect(choices.options.every((o) => !o.enabled)).toBe(true);
    expect(defaultCount(choices)).toBe(8);
    expect(isCountAllowed(choices, 8)).toBe(true);
    expect(isCountAllowed(choices, 10)).toBe(false);

    const kosong = countChoices(0);
    expect(kosong.forcedCount).toBe(0);
    expect(defaultCount(kosong)).toBe(0);
  });

  it('ambang 10, 20, 30, 50 tepat di batas bank', () => {
    expect(countChoices(9).forcedCount).toBe(9);
    expect(countChoices(10).available).toEqual([10]);
    expect(countChoices(19).available).toEqual([10]);
    expect(countChoices(20).available).toEqual([10, 20]);
    expect(countChoices(29).available).toEqual([10, 20]);
    expect(countChoices(30).available).toEqual([10, 20, 30]);
    expect(countChoices(49).available).toEqual([10, 20, 30]);
    expect(countChoices(50).available).toEqual([...ALL_COUNTS]);
    expect(countChoices(60).available).toEqual([...ALL_COUNTS]);
    expect(defaultCount(countChoices(60))).toBe(10);
  });

  it('ukuran bank mengikuti jumlah kandidat, dibatasi 60 (FR-30)', () => {
    // Sambung Surat = jumlah akhir surat yang boleh ditanyakan (tanpa An-Nas).
    expect(bankSizeFromBank('sambung_surat', juz30('1/8'), testIndex)).toBe(14);
    expect(bankSizeFromBank('sambung_surat', juz30('1/4'), testIndex)).toBe(20);
    expect(bankSizeFromBank('sambung_surat', juz30('full'), testIndex)).toBe(36);
    expect(bankSizeFromBank('sambung_surat', juzLain(1, '1/8'), testIndex)).toBe(1);
    expect(bankSizeFromBank('sambung_surat', juzLain(28, '1/4'), testIndex)).toBe(1);
    expect(bankSizeFromBank('sambung_surat', juzLain(29, 'full'), testIndex)).toBe(11);
    expect(bankSizeFromBank('sambung_surat', juzLain(2, '1/8'), testIndex)).toBe(0);

    // Tebak Nama Surat Juz 30 1/8: 82 ayat rub' 240 dikurangi satu ayat kembar (107:3) = 81 → bank 60.
    expect(candidateCountForSelection('tebak_surat', juz30('1/8'), testIndex)).toBe(81);
    expect(bankSizeFromBank('tebak_surat', juz30('1/8'), testIndex)).toBe(60);

    // Sambung Ayat Juz 28 1/8: surat 58:1-13 → 12 kandidat → bank 12.
    expect(candidateCountForSelection('sambung_ayat', juzLain(28, '1/8'), testIndex)).toBe(12);
    expect(bankSizeFromBank('sambung_ayat', juzLain(28, '1/8'), testIndex)).toBe(12);
    expect(countChoices(bankSizeFromBank('sambung_ayat', juzLain(28, '1/8'), testIndex)).available).toEqual([10]);

    // Sambung Ayat Juz 2 1/8: 16 ayat → 15 kandidat (bukan ayat terakhir rub').
    expect(candidateCountForSelection('sambung_ayat', juzLain(2, '1/8'), testIndex)).toBe(15);
    expect(bankSizeFromBank('sambung_ayat', juzLain(2, '1/8'), testIndex)).toBe(15);

    // Juz 30 1/8 Sambung Ayat: 67 kandidat (ayat 100:9-114:5 yang punya lanjutan) → bank 60.
    expect(candidateCountForSelection('sambung_ayat', juz30('1/8'), testIndex)).toBe(67);
    expect(bankSizeFromBank('sambung_ayat', juz30('1/8'), testIndex)).toBe(60);
  });

  it('mode tantangan mengurangi kandidat Sambung Ayat yang memakai ayat kembar (BR-05)', () => {
    const normal = candidateCountForSelection('sambung_ayat', juz30('full'), testIndex, false);
    const tantangan = candidateCountForSelection('sambung_ayat', juz30('full'), testIndex, true);
    expect(tantangan).toBeLessThan(normal);
    expect(bankSizeFromBank('sambung_ayat', juz30('full'), testIndex, true)).toBe(60);
    expect(JUZ_30).toBe(30);
    expect(surahName(114)).toBeTruthy();
  });
});

describe('Rentang Juz & Surat (custom Awal -> Akhir)', () => {
  it('Juz 30 tanpa pilih surat mencakup seluruh surat Juz 30 (78–114)', () => {
    const range = resolveRange({ category: 'custom', juz: 30, endJuz: 30, portion: 'full' }, testIndex);
    expect(range).not.toBeNull();
    expect(range!.start).toEqual({ s: 78, a: 1 });
    expect(range!.end).toEqual({ s: 114, a: 6 });
    expect(range!.surahs).toEqual(span(78, 114));
  });

  it('Juz 29 pilih 1 surat awal (Al-Qalam 68) & kosongkan surat akhir memakai surat terakhir Juz 29 (77)', () => {
    const surahs29 = surahsInJuz(29, testIndex).map((s) => s.n);
    expect(surahs29[0]).toBe(67);
    expect(surahs29[surahs29.length - 1]).toBe(77);

    const range = resolveRange(
      { category: 'custom', juz: 29, endJuz: 29, startSurah: 68, portion: 'full' },
      testIndex,
    );
    expect(range).not.toBeNull();
    expect(range!.start).toEqual({ s: 68, a: 1 });
    expect(range!.end).toEqual({ s: 77, a: 50 });
    expect(range!.surahs).toEqual(span(68, 77));
  });

  it('lintas Juz 29 -> Juz 30 menggabungkan rentang kedua juz dengan benar', () => {
    const range = resolveRange(
      { category: 'custom', juz: 29, endJuz: 30, startSurah: 75, endSurah: 80, portion: 'full' },
      testIndex,
    );
    expect(range).not.toBeNull();
    expect(range!.start).toEqual({ s: 75, a: 1 });
    expect(range!.end).toEqual({ s: 80, a: 42 });
    expect(range!.surahs).toEqual(span(75, 80));
  });

  it('menolak rentang kosong atau tidak valid (Juz Akhir < Juz Awal)', () => {
    const invalid = resolveRange(
      { category: 'custom', juz: 30, endJuz: 29, portion: 'full' },
      testIndex,
    );
    expect(invalid).toBeNull();
  });
});
