import { describe, expect, it } from 'vitest';
import { getStudentDisplayName, initialOf, portionLabel, selectionShort, selectionTitle } from './quizLabels';
import { surahRangePortion } from './surahRange';

describe('getStudentDisplayName', () => {
  it('memprioritaskan nickname/nama_panggilan daripada full_name dan username', () => {
    const name = getStudentDisplayName({
      nickname: 'Aira',
      full_name: 'Faiza Humaira Assadiyah',
      username: 'aira_0001',
    });
    expect(name).toBe('Aira');
    expect(initialOf(name)).toBe('A');
  });

  it('mengabaikan nickname yang berpola suffix angka (*_0001) dan fallback ke full_name', () => {
    const name = getStudentDisplayName({
      nickname: 'aira_0001',
      full_name: 'Faiza Humaira Assadiyah',
      username: 'aira_0001',
    });
    expect(name).toBe('Faiza Humaira Assadiyah');
  });

  it('fallback ke full_name jika nickname kosong, dan ke username hanya jika keduanya kosong', () => {
    expect(
      getStudentDisplayName({
        nickname: '  ',
        fullName: 'Faiza Humaira Assadiyah',
        username: 'aira_0001',
      }),
    ).toBe('Faiza Humaira Assadiyah');

    expect(
      getStudentDisplayName({
        nickname: '',
        full_name: '',
        username: 'aira_0001',
      }),
    ).toBe('aira_0001');
  });
});

describe('label rentang surat', () => {
  it('menampilkan nama surat untuk rentang surat', () => {
    expect(portionLabel(surahRangePortion(78, 84))).toBe("QS. An-Naba' s.d. QS. Al-Insyiqaq");
    expect(portionLabel(surahRangePortion(114, 114))).toBe('QS. An-Nas');
    expect(
      selectionTitle({ category: 'juz30', juz: 30, portion: surahRangePortion(85, 114) }),
    ).toBe("Juz 'Amma (Juz 30) · QS. Al-Buruj s.d. QS. An-Nas");
    expect(
      selectionShort({ category: 'juz_lain', juz: 29, portion: surahRangePortion(67, 77) }),
    ).toBe('Juz 29 QS. Al-Mulk s.d. QS. Al-Mursalat');
  });

  it('tetap menampilkan porsi lama dan full', () => {
    expect(portionLabel('full')).toBe('Full');
    expect(portionLabel('1/2_akhir')).toBe('1/2 Akhir');
  });
});
