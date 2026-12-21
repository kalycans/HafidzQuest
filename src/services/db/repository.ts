import type { OutboxItem, Profile, QuizSession, StoredBank } from '../../types/quiz';
import { makeUuid } from '../../lib/id';
import { db } from './db';

// Akses data profil, sesi, bank soal, dan antrean sinkronisasi.
// Halaman tidak memanggil Dexie langsung.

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

/**
 * Membuat profil Santri Umum baru (FR-02, FR-03, FR-04) dan mengantrekannya ke outbox
 * agar akun anonim + baris santri dibuat di server saat online.
 */
export async function createUmumProfile(rawUsername: string, now = new Date()): Promise<Profile> {
  const check = validateUsername(rawUsername);
  if (!check.ok) throw new Error(check.message);
  const iso = now.toISOString();
  const profile: Profile = {
    id: makeUuid(),
    username: check.value,
    type: 'umum',
    createdAt: iso,
    consentAt: iso,
    activeDates: [],
  };
  const outboxItem: OutboxItem = {
    id: `umum:${profile.id}`,
    kind: 'upsert_umum_santri',
    profileId: profile.id,
    profileType: 'umum',
    payload: {
      username: profile.username,
      consentAt: profile.consentAt,
      createdAt: profile.createdAt,
    },
    createdAt: iso,
    attempts: 0,
  };
  await db.transaction('rw', db.profiles, db.outbox, async () => {
    await db.profiles.put(profile);
    await db.outbox.put(outboxItem);
  });
  return profile;
}

/**
 * Menyimpan atau memperbarui profil Santri Genqupa setelah login berhasil dari server,
 * sambil mempertahankan pengaturan terakhir dan tanggal aktif lokal yang belum terkirim.
 */
export async function upsertGenqupaProfileFromServer(input: {
  id: string;
  username: string;
  consentAt: string;
  createdAt: string;
  remoteActiveDates?: string[];
}): Promise<Profile> {
  const existing = await db.profiles.get(input.id);
  const mergedDates = new Set<string>([
    ...(existing?.activeDates ?? []),
    ...(input.remoteActiveDates ?? []),
  ]);
  const profile: Profile = {
    ...existing,
    id: input.id,
    username: input.username,
    type: 'genqupa',
    consentAt: input.consentAt,
    createdAt: input.createdAt,
    activeDates: [...mergedDates].sort(),
  };
  await db.profiles.put(profile);
  return profile;
}

/** Menghapus profil beserta seluruh sesi, bank soal, dan mengantrekan hapus server untuk Santri Umum (FR-29, AC-18). */
export async function deleteProfileCascade(profileId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await db.transaction('rw', db.profiles, db.sessions, db.banks, db.outbox, async () => {
    const existing = await db.profiles.get(profileId);
    await db.sessions.where('profileId').equals(profileId).delete();
    await db.banks.where('profileId').equals(profileId).delete();
    await db.outbox.where('profileId').equals(profileId).delete();
    await db.profiles.delete(profileId);
    if (existing?.type === 'umum') {
      await db.outbox.put({
        id: `del:${profileId}`,
        kind: 'delete_umum_santri',
        profileId,
        profileType: 'umum',
        createdAt: nowIso,
        attempts: 0,
      });
    }
  });
  if (getActiveProfileId() === profileId) setActiveProfileId(null);
}

export async function getSession(id: string): Promise<QuizSession | undefined> {
  return db.sessions.get(id);
}

export async function saveSession(session: QuizSession): Promise<void> {
  await db.sessions.put(session);
}

/**
 * Menyimpan sesi selesai, memperbarui profil, dan menambahkan ke antrean sinkronisasi (outbox)
 * dalam satu transaksi agar data tidak hilang bila offline atau ditutup mendadak.
 */
export async function finishSessionAndQueueSync(
  session: QuizSession,
  profile: Profile,
): Promise<void> {
  const nowIso = session.finishedAt ?? new Date().toISOString();
  const outboxItem: OutboxItem = {
    id: `sync:${session.id}`,
    kind: 'sync_session',
    profileId: profile.id,
    profileType: profile.type,
    sessionId: session.id,
    createdAt: nowIso,
    attempts: 0,
  };
  await db.transaction('rw', db.sessions, db.profiles, db.outbox, async () => {
    await db.sessions.put(session);
    await db.profiles.put(profile);
    await db.outbox.put(outboxItem);
  });
}

export async function markSessionSynced(sessionId: string, syncedAt: string): Promise<void> {
  const existing = await db.sessions.get(sessionId);
  if (!existing) return;
  await db.sessions.put({ ...existing, syncedAt });
}

export async function listFinishedSessions(profileId: string): Promise<QuizSession[]> {
  const rows = await db.sessions
    .where('[profileId+status]')
    .equals([profileId, 'finished'])
    .toArray();
  return rows.sort((a, b) => (b.finishedAt ?? b.startedAt).localeCompare(a.finishedAt ?? a.startedAt));
}

/** Mengantrekan sesi selesai lama (mis. sebelum Supabase tersambung) yang belum pernah tersinkron. */
export async function queueUnsyncedFinishedSessions(profile: Profile): Promise<void> {
  const finished = await listFinishedSessions(profile.id);
  const unsynced = finished.filter((s) => !s.syncedAt);
  if (unsynced.length === 0) return;

  await db.transaction('rw', db.outbox, async () => {
    if (profile.type === 'umum') {
      const umumId = `umum:${profile.id}`;
      const existingUmum = await db.outbox.get(umumId);
      if (!existingUmum) {
        await db.outbox.put({
          id: umumId,
          kind: 'upsert_umum_santri',
          profileId: profile.id,
          profileType: 'umum',
          payload: {
            username: profile.username,
            consentAt: profile.consentAt,
            createdAt: profile.createdAt,
          },
          createdAt: profile.createdAt,
          attempts: 0,
        });
      }
    }
    for (const session of unsynced) {
      const itemId = `sync:${session.id}`;
      const existing = await db.outbox.get(itemId);
      if (!existing) {
        await db.outbox.put({
          id: itemId,
          kind: 'sync_session',
          profileId: profile.id,
          profileType: profile.type,
          sessionId: session.id,
          createdAt: session.finishedAt ?? session.startedAt,
          attempts: 0,
        });
      }
    }
  });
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

export async function listOutbox(): Promise<OutboxItem[]> {
  return db.outbox.orderBy('createdAt').toArray();
}

export async function saveOutboxItem(item: OutboxItem): Promise<void> {
  await db.outbox.put(item);
}

export async function removeOutboxItem(id: string): Promise<void> {
  await db.outbox.delete(id);
}

export async function countPendingOutbox(profileId?: string): Promise<number> {
  const items = profileId
    ? await db.outbox.where('profileId').equals(profileId).toArray()
    : await db.outbox.toArray();
  return items.filter((item) => !item.blockedReason).length;
}
