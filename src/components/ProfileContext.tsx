import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Profile } from '../types/quiz';
import {
  getActiveProfileId,
  getProfile,
  saveProfile,
  setActiveProfileId,
} from '../services/db/repository';
import { backfillAndSyncProfile, flushOutbox } from '../services/sync';

interface ProfileContextValue {
  /** Profil santri yang sedang aktif di perangkat ini. */
  profile: Profile | null;
  /** true setelah profil aktif selesai dibaca dari IndexedDB. */
  ready: boolean;
  /** Jadikan profil aktif (mis. baru dibuat atau dipilih dari daftar). */
  activateProfile: (profile: Profile) => void;
  /** Simpan perubahan profil (mis. setelah sesi selesai) ke IndexedDB dan state. */
  persistProfile: (profile: Profile) => Promise<void>;
  /** Keluar dari profil aktif tanpa menghapus data. */
  clearActiveProfile: () => void;
  /** Baca ulang profil aktif dari IndexedDB. */
  reloadProfile: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const id = getActiveProfileId();
    if (!id) {
      setProfile(null);
      setReady(true);
      return;
    }
    try {
      const found = await getProfile(id);
      if (found) {
        setProfile(found);
      } else {
        setActiveProfileId(null);
        setProfile(null);
      }
    } catch {
      setProfile(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void load();
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => false);
    }
  }, [load]);

  const profileId = profile?.id ?? null;
  useEffect(() => {
    if (!ready) return;
    const runSync = () => {
      if (profileId) {
        void backfillAndSyncProfile(profileId);
      } else {
        void flushOutbox();
      }
    };
    runSync();
    window.addEventListener('online', runSync);
    return () => {
      window.removeEventListener('online', runSync);
    };
  }, [ready, profileId]);

  const activateProfile = useCallback((next: Profile) => {
    setActiveProfileId(next.id);
    setProfile(next);
    setReady(true);
  }, []);

  const persistProfile = useCallback(async (next: Profile) => {
    await saveProfile(next);
    setProfile(next);
  }, []);

  const clearActiveProfile = useCallback(() => {
    setActiveProfileId(null);
    setProfile(null);
  }, []);

  const reloadProfile = useCallback(async () => {
    await load();
  }, [load]);

  const value = useMemo<ProfileContextValue>(
    () => ({ profile, ready, activateProfile, persistProfile, clearActiveProfile, reloadProfile }),
    [profile, ready, activateProfile, persistProfile, clearActiveProfile, reloadProfile],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile harus dipakai di dalam ProfileProvider.');
  return ctx;
}
