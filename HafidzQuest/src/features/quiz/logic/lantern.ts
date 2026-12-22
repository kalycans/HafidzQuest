// Lentera harian: satu hari aktif mengikuti tanggal perangkat anak (BR-10).
// Anak mendapat 1 hari jeda per minggu (Senin-Minggu) tanpa memutus rangkaian (BR-11).
// Fungsi murni: tanggal dikirim sebagai string YYYY-MM-DD.

export interface LanternStatus {
  /** Ada sesi selesai pada tanggal hari ini. */
  litToday: boolean;
  /** Panjang rangkaian hari aktif saat ini (termasuk hari jeda yang dijembatani). */
  streakDays: number;
  totalActiveDays: number;
  /** Hari sebelum hari ini di minggu berjalan yang tidak aktif. */
  missedDaysThisWeek: number;
  /** Sisa hari jeda minggu ini (0 atau 1). */
  graceLeftThisWeek: number;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function isDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Tanggal kalender perangkat sebagai YYYY-MM-DD (bukan UTC). */
export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function utcNoon(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function addDays(date: string, delta: number): string {
  const dt = utcNoon(date);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Awal minggu (Senin) untuk tanggal tertentu. */
export function weekStart(date: string): string {
  const day = utcNoon(date).getUTCDay(); // 0 Minggu, 1 Senin, ...
  const offset = (day + 6) % 7;
  return addDays(date, -offset);
}

/** Tambahkan tanggal aktif; hasil selalu unik dan terurut. */
export function recordActiveDate(activeDates: readonly string[], date: string): string[] {
  return [...new Set([...activeDates, date])].sort();
}

export function computeLantern(activeDates: readonly string[], today: string): LanternStatus {
  const active = new Set(activeDates.filter(isDateString));
  const litToday = active.has(today);

  let streakDays = 0;
  if (active.size > 0) {
    // Bila hari ini belum menyala, rangkaian dihitung sampai kemarin (hari ini belum selesai).
    let cursor = litToday ? today : addDays(today, -1);
    const graceUsedWeeks = new Set<string>();
    let guard = 0;
    while (guard++ < 3660) {
      if (active.has(cursor)) {
        streakDays++;
        cursor = addDays(cursor, -1);
        continue;
      }
      const week = weekStart(cursor);
      if (graceUsedWeeks.has(week)) break; // minggu ini sudah memakai hari jeda
      graceUsedWeeks.add(week);
      cursor = addDays(cursor, -1);
    }
  }

  const monday = weekStart(today);
  let missedDaysThisWeek = 0;
  for (let day = monday; day < today; day = addDays(day, 1)) {
    if (!active.has(day)) missedDaysThisWeek++;
  }

  return {
    litToday,
    streakDays,
    totalActiveDays: active.size,
    missedDaysThisWeek,
    graceLeftThisWeek: missedDaysThisWeek === 0 ? 1 : 0,
  };
}
