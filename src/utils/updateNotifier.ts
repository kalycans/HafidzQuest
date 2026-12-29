// Logika penjadwalan notifikasi update PWA:
// 1. Jika ada update baru & tidak sedang bermain, tampilkan notifikasi.
// 2. Jika ada update berturut-turut kurang dari 5 menit dari notifikasi/klik sebelumnya,
//    tunda kemunculan notifikasi hingga 5 menit berlalu.
// 3. Jangan tampilkan saat game sedang berjalan (`/main/...`).
// 4. Setelah diklik oleh user, notifikasi tidak muncul lagi sampai ada update berikutnya.

export const UPDATE_COOLDOWN_MS = 5 * 60 * 1000;
const LAST_NOTIF_AT_KEY = 'hafidzquest.updateLastNotifAt';
const ACK_TOKEN_KEY = 'hafidzquest.updateAckToken';

export interface UpdateNotifDecision {
  shouldShowNow: boolean;
  delayMs: number;
}

export function isGameRunningPath(pathname: string): boolean {
  return pathname.startsWith('/main/');
}

export function getLastUpdateNotifAt(storage: Pick<Storage, 'getItem'> | null): number {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(LAST_NOTIF_AT_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function setLastUpdateNotifAt(
  storage: Pick<Storage, 'setItem'> | null,
  timestampMs: number,
): void {
  if (!storage) return;
  try {
    storage.setItem(LAST_NOTIF_AT_KEY, String(timestampMs));
  } catch {
    // Abaikan bila storage diblokir
  }
}

export function getAckUpdateToken(storage: Pick<Storage, 'getItem'> | null): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(ACK_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAckUpdateToken(
  storage: Pick<Storage, 'setItem'> | null,
  token: string,
): void {
  if (!storage) return;
  try {
    storage.setItem(ACK_TOKEN_KEY, token);
  } catch {
    // Abaikan bila storage diblokir
  }
}

/**
 * Menentukan apakah notifikasi update boleh langsung tampil, harus ditunda (cooldown 5 menit),
 * atau ditahan (sedang main / sudah diklik untuk versi update ini).
 */
export function evaluateUpdateNotification(params: {
  hasPendingUpdate: boolean;
  updateToken: string | null;
  ackedToken: string | null;
  isGameRunning: boolean;
  lastNotifAt: number;
  nowMs: number;
  cooldownMs?: number;
}): UpdateNotifDecision {
  const {
    hasPendingUpdate,
    updateToken,
    ackedToken,
    isGameRunning,
    lastNotifAt,
    nowMs,
    cooldownMs = UPDATE_COOLDOWN_MS,
  } = params;

  if (!hasPendingUpdate || !updateToken) {
    return { shouldShowNow: false, delayMs: 0 };
  }
  if (ackedToken && ackedToken === updateToken) {
    return { shouldShowNow: false, delayMs: 0 };
  }
  if (isGameRunning) {
    return { shouldShowNow: false, delayMs: 0 };
  }

  if (lastNotifAt > 0) {
    const elapsed = nowMs - lastNotifAt;
    if (elapsed < cooldownMs) {
      return {
        shouldShowNow: false,
        delayMs: Math.max(0, cooldownMs - elapsed),
      };
    }
  }

  return { shouldShowNow: true, delayMs: 0 };
}
