import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { AppIcon } from './AppIcon';
import {
  evaluateUpdateNotification,
  getAckUpdateToken,
  getLastUpdateNotifAt,
  isGameRunningPath,
  setAckUpdateToken,
  setLastUpdateNotifAt,
} from '../utils/updateNotifier';

/**
 * Notifikasi pembaruan PWA:
 * - Muncul saat ada Service Worker baru (`needRefresh`).
 * - Tidak muncul saat game berjalan (`/main/...`).
 * - Jika ada update berturut-turut < 5 menit, notifikasi ditunda hingga 5 menit.
 * - Setelah diklik user, tidak muncul lagi sampai ada update berikutnya.
 */
export function UpdateBanner() {
  const { pathname } = useLocation();
  const isGameRunning = isGameRunningPath(pathname);

  const [updateToken, setUpdateToken] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const shownForTokenRef = useRef<string | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onNeedRefresh() {
      // Token unik setiap kali SW baru terdeteksi menunggu aktivasi
      setUpdateToken(`sw-${Date.now()}`);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkUpdate = () => {
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          void registration.update().catch(() => {
            // Abaikan error cek update di latar
          });
        }
      };
      const interval = window.setInterval(checkUpdate, 60_000);
      window.addEventListener('focus', checkUpdate);
      return () => {
        window.clearInterval(interval);
        window.removeEventListener('focus', checkUpdate);
      };
    },
  });

  useEffect(() => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const decision = evaluateUpdateNotification({
      hasPendingUpdate: needRefresh,
      updateToken,
      ackedToken: getAckUpdateToken(storage),
      isGameRunning,
      lastNotifAt: getLastUpdateNotifAt(storage),
      nowMs: Date.now(),
    });

    if (decision.shouldShowNow) {
      if (updateToken && shownForTokenRef.current !== updateToken) {
        shownForTokenRef.current = updateToken;
        setLastUpdateNotifAt(storage, Date.now());
      }
      setVisible(true);
      return;
    }

    setVisible(false);

    if (decision.delayMs > 0) {
      const timer = window.setTimeout(() => {
        const recheck = evaluateUpdateNotification({
          hasPendingUpdate: needRefresh,
          updateToken,
          ackedToken: getAckUpdateToken(storage),
          isGameRunning,
          lastNotifAt: getLastUpdateNotifAt(storage),
          nowMs: Date.now(),
        });
        if (recheck.shouldShowNow && updateToken) {
          shownForTokenRef.current = updateToken;
          setLastUpdateNotifAt(storage, Date.now());
          setVisible(true);
        }
      }, decision.delayMs);
      return () => window.clearTimeout(timer);
    }
  }, [needRefresh, updateToken, isGameRunning]);

  const handleApplyUpdate = useCallback(() => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    if (updateToken) {
      setAckUpdateToken(storage, updateToken);
    }
    setLastUpdateNotifAt(storage, Date.now());
    setVisible(false);
    setNeedRefresh(false);
    void updateServiceWorker(true);
  }, [updateToken, setNeedRefresh, updateServiceWorker]);

  const handleDismiss = useCallback(() => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    if (updateToken) {
      setAckUpdateToken(storage, updateToken);
    }
    setLastUpdateNotifAt(storage, Date.now());
    setVisible(false);
    setNeedRefresh(false);
  }, [updateToken, setNeedRefresh]);

  if (!visible || isGameRunning) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 w-[min(92vw,440px)] -translate-x-1/2"
    >
      <div className="ink-border ink-stack-shadow flex items-center justify-between gap-gutter-sm rounded-card bg-yellow-surface px-gutter-md py-gutter-sm text-on-yellow-surface">
        <div className="flex min-w-0 items-center gap-gutter-sm">
          <span className="ink-border inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint-surface">
            <AppIcon name="refresh" className="h-4.5 w-4.5 text-on-mint-surface" />
          </span>
          <div className="min-w-0">
            <p className="font-title text-title-md leading-tight text-on-surface">
              Update tersedia
            </p>
            <p className="truncate font-body text-body-md text-on-surface-variant">
              Versi terbaru HafidzQuest siap dipasang.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleApplyUpdate}
            className="press ink-border min-h-9 rounded-full bg-primary px-gutter-md font-label text-label-md text-on-primary"
          >
            Perbarui
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup notifikasi update"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface hover:text-on-surface"
          >
            <AppIcon name="stop" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
