import type { Profile, QuizSession, StoredBank } from '../../types/quiz';
import { makeId } from '../../lib/id';
import { db } from './db';

// Akses data profil, sesi, dan bank soal. Halaman tidak memanggil Dexie langsung.

const ACTIVE_PROFILE_KEY = 'hafidzquest.activeProfileId';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

export type UsernameValidation = { ok: true; value: string } | { ok: false; message: string };

export function validateUsername(raw: string): UsernameValidation {
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length === 0) return { ok: false, message: 'Nama pengguna belum diisi.' };
  if (value.length < USERNAME_MIN) {
    return { ok: false, message: `Nama pengguna minimal ${USERNAME_MIN} karakter.` };
  }
  if (value.length > USERNAME_MAX) {
    return { ok: false, message: `Nama pengguna maksimal ${USERNAME_MAX} karakter.` };
  }
  // Tolak karakter kontrol yang tidak terlihat.
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return { ok: false, message: 'Nama pengguna berisi karakter yang tidak didukung.' };
  }
  return { ok: true, value };
}

export function getActiveProfileId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_PROFILE_KEY);
  } catch {
    return null;
  }
}

export function setActiveProfileId(id: string | null): void {
  try {
    if (id === null) window.localStorage.removeItem(ACTIVE_PROFILE_KEY);
    else window.localStorage.setItem(ACTIVE_PROFILE_KEY, id);
  } catch {
    // Penyimpanan lokal bisa diblokir; profil tetap tersimpan di IndexedDB.
  }
}

export async function listProfiles(): Promise<Profile[]> {
  const all = await db.profiles.toArray();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getProfile(id: string): Promise<Profile | undefined> {
  return db.profiles.get(id);
}

export async function saveProfile(profile: Profile): Promise<void> {
  await db.profiles.put(profile);
}

/** Membuat profil Santri Umum baru (FR-02, FR-03, FR-04). Username boleh sama. */
export async function createUmumProfile(rawUsername: string, now = new Date()): Promise<Profile> {
  const check = validateUsername(rawUsername);
  if (!check.ok) throw new Error(check.message);
  const iso = now.toISOString();
  const profile: Profile = {
    id: makeId('profil'),
    username: check.value,
    type: 'umum',
    createdAt: iso,
    consentAt: iso,
    activeDates: [],
  };
  await db.profiles.put(profile);
  return profile;
}

/** Menghapus profil beserta seluruh sesi dan bank soalnya (FR-29, AC-18). */
export async function deleteProfileCascade(profileId: string): Promise<void> {
  await db.transaction('rw', db.profiles, db.sessions, db.banks, async () => {
    await db.sessions.where('profileId').equals(profileId).delete();
    await db.banks.where('profileId').equals(profileId).delete();
    await db.profiles.delete(profileId);
  });
  if (getActiveProfileId() === profileId) setActiveProfileId(null);
}

export async function getSession(id: string): Promise<QuizSession | undefined> {
  return db.sessions.get(id);
}

export async function saveSession(session: QuizSession): Promise<void> {
  await db.sessions.put(session);
}

export async function listFinishedSessions(profileId: string): Promise<QuizSession[]> {
  const rows = await db.sessions
    .where('[profileId+status]')
    .equals([profileId, 'finished'])
    .toArray();
  return rows.sort((a, b) => (b.finishedAt ?? b.startedAt).localeCompare(a.finishedAt ?? a.startedAt));
}

export async function findInProgressSession(profileId: string): Promise<QuizSession | undefined> {
  const rows = await db.sessions
    .where('[profileId+status]')
    .equals([profileId, 'in_progress'])
    .toArray();
  rows.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return rows[0];
}

export async function getBank(key: string): Promise<StoredBank | undefined> {
  return db.banks.get(key);
}

export async function saveBank(bank: StoredBank): Promise<void> {
  await db.banks.put(bank);
}
