import { describe, expect, it } from 'vitest';
import { getStudentDisplayName, initialOf } from './quizLabels';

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
