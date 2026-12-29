import type {
  Profile,
  QuizSession,
  StoredBank,
  SyncQueueItem,
  VoiceSubmissionItem,
} from '../../types/quiz';
import { makeId } from '../../lib/id';
import { db } from './db';

// Akses data profil, sesi, bank soal, dan antrean sinkronisasi. Halaman tidak memanggil Dexie langsung.

const ACTIVE_PROFILE_KEY = 'hafidzquest.activeProfileId';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
export const UMUM_DAILY_QUOTA = 20;
export const UMUM_MAX_SESSION_QUESTIONS = 10;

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

/** Mengambil profil Santri Umum bawaan atau membuatkan satu secara instan tanpa login. */
export async function getOrCreateGuestProfile(now = new Date()): Promise<Profile> {
  const all = await listProfiles();
  const existing = all.find((p) => p.type === 'umum');
  if (existing) return existing;
  const iso = now.toISOString();
  const profile: Profile = {
    id: makeId('umum'),
    username: 'Santri Umum',
    type: 'umum',
    createdAt: iso,
    consentAt: iso,
    activeDates: [],
  };
  await db.profiles.put(profile);
  return profile;
}

export interface GenqupaStudentIdentity {
  studentId: string;
  nis: string;
  fullName: string;
  nickname: string;
  classId: string;
  className: string;
  username: string;
}

/** Menyimpan atau memperbarui profil lokal Santri GenQuPa setelah verifikasi RPC Supabase. */
export async function upsertGenqupaProfile(
  identity: GenqupaStudentIdentity,
  pin: string,
  now = new Date(),
): Promise<Profile> {
  const all = await listProfiles();
  const existing = all.find(
    (p) => p.type === 'genqupa' && (p.studentId === identity.studentId || p.username === identity.username),
  );
  const iso = now.toISOString();
  const next: Profile = existing
    ? {
        ...existing,
        username: identity.username,
        studentId: identity.studentId,
        nis: identity.nis,
        fullName: identity.fullName,
        nickname: identity.nickname,
        namaPanggilan: identity.nickname,
        classId: identity.classId,
        className: identity.className,
        pin,
      }
    : {
        id: `genqupa_${identity.studentId}`,
        username: identity.username,
        type: 'genqupa',
        createdAt: iso,
        consentAt: iso,
        activeDates: [],
        studentId: identity.studentId,
        nis: identity.nis,
        fullName: identity.fullName,
        nickname: identity.nickname,
        namaPanggilan: identity.nickname,
        classId: identity.classId,
        className: identity.className,
        pin,
      };
  await db.profiles.put(next);
  return next;
}

export function getUmumQuotaUsed(profile: Profile | null, today: string): number {
  if (!profile || profile.type !== 'umum') return 0;
  if (profile.dailyQuotaUsed?.date !== today) return 0;
  return profile.dailyQuotaUsed.questions;
}

export function getUmumRemainingQuota(profile: Profile | null, today: string): number {
  if (!profile || profile.type !== 'umum') return Number.POSITIVE_INFINITY;
  return Math.max(0, UMUM_DAILY_QUOTA - getUmumQuotaUsed(profile, today));
}

export function withUmumQuotaIncrement(profile: Profile, today: string, answeredCount: number): Profile {
  if (profile.type !== 'umum') return profile;
  const used = getUmumQuotaUsed(profile, today);
  return {
    ...profile,
    dailyQuotaUsed: {
      date: today,
      questions: used + answeredCount,
    },
  };
}

/** Menghapus profil beserta seluruh sesi, bank soal, riwayat salah, dan antrean sinkronisasinya (FR-29, AC-18). */
export async function deleteProfileCascade(profileId: string): Promise<void> {
  await db.transaction(
    'rw',
    db.profiles,
    db.sessions,
    db.banks,
    db.syncQueue,
    db.mistakeHistory,
    async () => {
      const profile = await db.profiles.get(profileId);
      await db.sessions.where('profileId').equals(profileId).delete();
      await db.banks.where('profileId').equals(profileId).delete();
      await db.syncQueue.where('profileId').equals(profileId).delete();
      await db.mistakeHistory.where('studentId').equals(profileId).delete();
      if (profile?.studentId && profile.studentId !== profileId) {
        await db.mistakeHistory.where('studentId').equals(profile.studentId).delete();
      }
      await db.profiles.delete(profileId);
    },
  );
  if (getActiveProfileId() === profileId) setActiveProfileId(null);
}

export async function enqueueSync(
  profileId: string,
  sessionId: string,
  payload: Record<string, unknown>,
  now = new Date(),
): Promise<SyncQueueItem> {
  const existing = await db.syncQueue.where('sessionId').equals(sessionId).first();
  if (existing) return existing;
  const item: SyncQueueItem = {
    id: makeId('sync'),
    profileId,
    sessionId,
    payload,
    status: 'pending',
    retryCount: 0,
    createdAt: now.toISOString(),
  };
  await db.syncQueue.put(item);
  return item;
}

export async function listPendingSyncs(): Promise<SyncQueueItem[]> {
  const items = await db.syncQueue.where('status').anyOf(['pending', 'failed', 'syncing']).toArray();
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function listSyncQueueByProfile(profileId: string): Promise<SyncQueueItem[]> {
  const items = await db.syncQueue.where('profileId').equals(profileId).toArray();
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getSyncQueueBySessionId(sessionId: string): Promise<SyncQueueItem | undefined> {
  return db.syncQueue.where('sessionId').equals(sessionId).first();
}

export async function markSyncSyncing(id: string): Promise<void> {
  await db.syncQueue.update(id, {
    status: 'syncing',
  });
}

export async function markSyncDone(id: string, now = new Date()): Promise<void> {
  await db.syncQueue.update(id, {
    status: 'synced',
    syncedAt: now.toISOString(),
    lastError: undefined,
    lastErrorCode: undefined,
  });
}

export async function markSyncFailed(id: string, error: string, errorCode?: string): Promise<void> {
  const item = await db.syncQueue.get(id);
  if (!item) return;
  await db.syncQueue.update(id, {
    status: 'failed',
    retryCount: item.retryCount + 1,
    lastError: error,
    lastErrorCode: errorCode,
  });
}

export async function saveVoiceSubmission(
  input: Omit<VoiceSubmissionItem, 'id' | 'createdAt'>,
  now = new Date(),
): Promise<VoiceSubmissionItem> {
  const item: VoiceSubmissionItem = {
    ...input,
    id: makeId('voice'),
    createdAt: now.toISOString(),
  };
  await db.voiceSubmissions.put(item);

  // Jaga ukuran IndexedDB: pertahankan maksimal 30 rekaman terbaru & hapus yang sudah checked.
  const all = await db.voiceSubmissions.orderBy('createdAt').toArray();
  const checkedIds = all.filter((v) => v.status === 'checked').map((v) => v.id);
  const overflow = all.length > 30 ? all.slice(0, all.length - 30).map((v) => v.id) : [];
  const toDelete = Array.from(new Set([...checkedIds, ...overflow])).filter((id) => id !== item.id);
  if (toDelete.length > 0) {
    await db.voiceSubmissions.bulkDelete(toDelete);
  }

  return item;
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
