import { describe, expect, it } from 'vitest';
import {
  addDays,
  computeLantern,
  isDateString,
  recordActiveDate,
  toLocalDateString,
  weekStart,
} from './lantern';

describe('tanggal perangkat (BR-10)', () => {
  it('toLocalDateString memakai tanggal kalender perangkat, bukan UTC', () => {
    expect(toLocalDateString(new Date(2026, 11, 21, 0, 0, 0))).toBe('2026-12-21');
    expect(toLocalDateString(new Date(2026, 0, 5, 23, 59, 59))).toBe('2026-01-05');
    expect(toLocalDateString(new Date(2024, 1, 29, 12, 0, 0))).toBe('2024-02-29');
    expect(toLocalDateString(new Date(2026, 11, 31, 23, 30, 0))).toBe('2026-12-31');

    const today = toLocalDateString(new Date(2026, 11, 21, 9, 30, 0));
    expect(today).toBe('2026-12-21');
    const active = recordActiveDate([], today);
    expect(computeLantern(active, today).litToday).toBe(true);
  });

  it('isDateString hanya menerima bentuk YYYY-MM-DD', () => {
    expect(isDateString('2026-12-21')).toBe(true);
    expect(isDateString('2024-02-29')).toBe(true);
    expect(isDateString('2026-1-5')).toBe(false);
    expect(isDateString('20261221')).toBe(false);
    expect(isDateString('2026/12/21')).toBe(false);
    expect(isDateString('21-12-2026')).toBe(false);
    expect(isDateString('2026-12-2')).toBe(false);
    expect(isDateString('')).toBe(false);
  });

  it('addDays melewati batas bulan, tahun, dan tahun kabisat', () => {
    expect(addDays('2026-12-21', 1)).toBe('2026-12-22');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-12-21', 0)).toBe('2026-12-21');
    expect(addDays('2026-12-21', -7)).toBe('2026-12-14');
    expect(addDays('2026-12-21', 365)).toBe('2027-12-21');
  });

  it('weekStart selalu Senin, termasuk saat pergantian bulan dan tahun', () => {
    expect(weekStart('2026-12-21')).toBe('2026-12-21'); // Senin
    expect(weekStart('2026-12-23')).toBe('2026-12-21');
    expect(weekStart('2026-12-27')).toBe('2026-12-21'); // Minggu
    expect(weekStart('2026-12-28')).toBe('2026-12-28'); // Senin berikutnya
    expect(weekStart('2026-01-01')).toBe('2025-12-29'); // Kamis, minggu sebelumnya
    expect(weekStart('2027-01-03')).toBe('2026-12-28'); // Minggu
  });

  it('recordActiveDate menambah unik dan terurut tanpa mengubah masukan', () => {
    const awal: string[] = [];
    expect(recordActiveDate(awal, '2026-12-21')).toEqual(['2026-12-21']);
    expect(awal).toEqual([]);

    const ada = ['2026-12-22', '2026-12-20'];
    expect(recordActiveDate(ada, '2026-12-21')).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    expect(ada).toEqual(['2026-12-22', '2026-12-20']);

    const dobel = ['2026-12-21', '2026-12-21'];
    expect(recordActiveDate(dobel, '2026-12-21')).toEqual(['2026-12-21']);
  });
});

describe('lentera harian (FR-18, BR-10, BR-11, AC-10)', () => {
  it('tanpa sesi selesai: lentera padam, rangkaian nol', () => {
    expect(computeLantern([], '2026-12-21')).toEqual({
      litToday: false,
      streakDays: 0,
      totalActiveDays: 0,
      missedDaysThisWeek: 0,
      graceLeftThisWeek: 1,
    });
  });

  it('sesi selesai hari ini menyalakan lentera', () => {
    expect(computeLantern(['2026-12-21'], '2026-12-21')).toEqual({
      litToday: true,
      streakDays: 1,
      totalActiveDays: 1,
      missedDaysThisWeek: 0,
      graceLeftThisWeek: 1,
    });
  });

  it('sebelum bermain hari ini, rangkaian kemarin tidak hilang', () => {
    expect(computeLantern(['2026-12-20'], '2026-12-21')).toMatchObject({
      litToday: false,
      streakDays: 1,
      totalActiveDays: 1,
      missedDaysThisWeek: 0,
      graceLeftThisWeek: 1,
    });
    expect(computeLantern(['2026-12-19', '2026-12-20'], '2026-12-21')).toMatchObject({
      litToday: false,
      streakDays: 2,
      totalActiveDays: 2,
    });
  });

  it('hari aktif berurutan menambah rangkaian', () => {
    expect(computeLantern(['2026-12-19', '2026-12-20', '2026-12-21'], '2026-12-21')).toMatchObject({
      litToday: true,
      streakDays: 3,
      totalActiveDays: 3,
    });
  });

  it('satu hari terlewat dalam minggu yang sama dijembatani tanpa memutus rangkaian', () => {
    // Senin 14, Selasa 15, Kamis 17, Jumat 18: Rabu 16 terlewat.
    const status = computeLantern(
      ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18'],
      '2026-12-18',
    );
    expect(status).toEqual({
      litToday: true,
      streakDays: 4,
      totalActiveDays: 4,
      missedDaysThisWeek: 1,
      graceLeftThisWeek: 0,
    });
  });

  it('dua hari terlewat dalam minggu yang sama memutus rangkaian', () => {
    // Senin 14 dan Kamis 17; Selasa 15 dan Rabu 16 terlewat.
    const status = computeLantern(['2026-12-14', '2026-12-17'], '2026-12-17');
    expect(status).toMatchObject({
      litToday: true,
      streakDays: 1,
      totalActiveDays: 2,
      missedDaysThisWeek: 2,
      graceLeftThisWeek: 0,
    });
  });

  it('hari jeda dipakai sekali per minggu, minggu berikutnya dapat jeda baru', () => {
    // Minggu 7-13 aktif semua kecuali Rabu 9; minggu 14-20 aktif 14 dan 16, Selasa 15 terlewat.
    const active = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-16',
    ];
    const status = computeLantern(active, '2026-12-16');
    expect(status).toMatchObject({
      litToday: true,
      streakDays: 8,
      totalActiveDays: 8,
      missedDaysThisWeek: 1,
      graceLeftThisWeek: 0,
    });
  });

  it('pergantian minggu (Minggu ke Senin) mempertahankan rangkaian', () => {
    // Senin 21 sampai Sabtu 26 aktif, Minggu 27 terlewat (jeda minggu 21), Senin 28 aktif.
    const active = [
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-28',
    ];
    const status = computeLantern(active, '2026-12-28');
    expect(status).toEqual({
      litToday: true,
      streakDays: 7,
      totalActiveDays: 7,
      missedDaysThisWeek: 0,
      graceLeftThisWeek: 1,
    });
  });

  it('hari ini belum aktif: hari terlewat kemarin memakai jeda, rangkaian tetap dihitung', () => {
    // Senin 21 aktif, Selasa 22 terlewat, hari ini Rabu 23 belum bermain.
    const status = computeLantern(['2026-12-21'], '2026-12-23');
    expect(status).toEqual({
      litToday: false,
      streakDays: 1,
      totalActiveDays: 1,
      missedDaysThisWeek: 1,
      graceLeftThisWeek: 0,
    });
  });

  it('hitungan hari terlewat hanya sampai kemarin pada minggu berjalan', () => {
    // Kamis 24; aktif Senin 21 dan Rabu 23, Selasa 22 terlewat.
    expect(computeLantern(['2026-12-21', '2026-12-23'], '2026-12-24')).toMatchObject({
      litToday: false,
      streakDays: 2,
      totalActiveDays: 2,
      missedDaysThisWeek: 1,
      graceLeftThisWeek: 0,
    });
    // Jumat 25: Kamis 24 juga terlewat, dua hari dalam minggu ini.
    expect(computeLantern(['2026-12-21', '2026-12-23'], '2026-12-25')).toMatchObject({
      missedDaysThisWeek: 2,
      graceLeftThisWeek: 0,
    });
  });

  it('tanggal tidak sah diabaikan dan tanggal masa depan tidak menyalakan lentera', () => {
    expect(computeLantern(['2026-12-21', 'bukan-tanggal', '2026-12-2'], '2026-12-21')).toMatchObject({
      litToday: true,
      streakDays: 1,
      totalActiveDays: 1,
    });
    expect(computeLantern(['2026-12-22'], '2026-12-21')).toMatchObject({
      litToday: false,
      streakDays: 0,
      totalActiveDays: 1,
    });
  });
});
