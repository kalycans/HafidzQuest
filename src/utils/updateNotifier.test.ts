import { describe, expect, it } from 'vitest';
import {
  UPDATE_COOLDOWN_MS,
  evaluateUpdateNotification,
  isGameRunningPath,
} from './updateNotifier';

describe('updateNotifier', () => {
  it('mendeteksi route game aktif (/main/...)', () => {
    expect(isGameRunningPath('/main/sesi_123')).toBe(true);
    expect(isGameRunningPath('/main/baru')).toBe(true);
    expect(isGameRunningPath('/beranda')).toBe(false);
    expect(isGameRunningPath('/hasil/sesi_123')).toBe(false);
  });

  it('menampilkan notif langsung bila ada update pertama kali dan game tidak berjalan', () => {
    const res = evaluateUpdateNotification({
      hasPendingUpdate: true,
      updateToken: 'sw-1',
      ackedToken: null,
      isGameRunning: false,
      lastNotifAt: 0,
      nowMs: 1_000_000,
    });
    expect(res).toEqual({ shouldShowNow: true, delayMs: 0 });
  });

  it('tidak menampilkan notif ketika game sedang berjalan', () => {
    const res = evaluateUpdateNotification({
      hasPendingUpdate: true,
      updateToken: 'sw-1',
      ackedToken: null,
      isGameRunning: true,
      lastNotifAt: 0,
      nowMs: 1_000_000,
    });
    expect(res).toEqual({ shouldShowNow: false, delayMs: 0 });
  });

  it('menunda notif hingga 5 menit jika ada update berturut-turut kurang dari 5 menit', () => {
    const lastNotifAt = 1_000_000;
    const twoMinutesLater = lastNotifAt + 2 * 60 * 1000;

    const withinCooldown = evaluateUpdateNotification({
      hasPendingUpdate: true,
      updateToken: 'sw-2',
      ackedToken: 'sw-1',
      isGameRunning: false,
      lastNotifAt,
      nowMs: twoMinutesLater,
    });
    expect(withinCooldown.shouldShowNow).toBe(false);
    expect(withinCooldown.delayMs).toBe(3 * 60 * 1000);

    const afterFiveMinutes = evaluateUpdateNotification({
      hasPendingUpdate: true,
      updateToken: 'sw-2',
      ackedToken: 'sw-1',
      isGameRunning: false,
      lastNotifAt,
      nowMs: lastNotifAt + UPDATE_COOLDOWN_MS,
    });
    expect(afterFiveMinutes).toEqual({ shouldShowNow: true, delayMs: 0 });
  });

  it('tidak menampilkan notif lagi setelah diklik user sampai ada update berikutnya', () => {
    const clickedSame = evaluateUpdateNotification({
      hasPendingUpdate: true,
      updateToken: 'sw-1',
      ackedToken: 'sw-1',
      isGameRunning: false,
      lastNotifAt: 1_000_000,
      nowMs: 1_000_000 + UPDATE_COOLDOWN_MS + 10_000,
    });
    expect(clickedSame).toEqual({ shouldShowNow: false, delayMs: 0 });

    const nextUpdate = evaluateUpdateNotification({
      hasPendingUpdate: true,
      updateToken: 'sw-2',
      ackedToken: 'sw-1',
      isGameRunning: false,
      lastNotifAt: 1_000_000,
      nowMs: 1_000_000 + UPDATE_COOLDOWN_MS + 10_000,
    });
    expect(nextUpdate).toEqual({ shouldShowNow: true, delayMs: 0 });
  });
});
