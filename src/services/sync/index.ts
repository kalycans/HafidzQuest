import type { OutboxItem, QuizSession } from '../../types/quiz';
import { toLocalDateString } from '../../features/quiz/logic/lantern';
import { deterministicUuid, ensureUuid } from '../../lib/id';
import {
  getProfile,
  getSession,
  listOutbox,
  markSessionSynced,
  queueUnsyncedFinishedSessions,
  removeOutboxItem,
  saveOutboxItem,
} from '../db/repository';
import { isSupabaseConfigured } from '../supabase/config';
import { getSupabaseClient } from '../supabase/client';
import { ensureAnonymousAuthSession } from '../supabase/auth';

export interface RemoteSessionRow {
  id: string;
  santri_id: string;
  mode: QuizSession['mode'];
  category: QuizSession['selection']['category'];
  juz_number: number;
  portion: QuizSession['selection']['portion'];
  option_count: number;
  question_count: number;
  is_challenge: boolean;
  finished_at: string;
  local_date: string;
}

export interface RemoteAnswerRow {
  id: string;
  session_id: string;
  question_no: number;
  surah_number: number;
  ayah_number: number;
  selected_surah: number;
  selected_ayah: number | null;
  is_correct: boolean;
  answered_at: string;
}

/**
 * Mengubah sesi kuis lokal menjadi baris `sessions` dan `answers` sesuai skema PostgreSQL.
 * Fungsi murni untuk memudahkan pengujian unit.
 */
export function buildSessionSyncRows(session: QuizSession): {
  sessionRow: RemoteSessionRow;
  answerRows: RemoteAnswerRow[];
} {
  const sessionUuid = ensureUuid(session.id);
  const santriUuid = ensureUuid(session.profileId);
  const finishedAt = session.finishedAt ?? session.startedAt;
  const localDate = session.localDate ?? toLocalDateString(new Date(finishedAt));

  const sessionRow: RemoteSessionRow = {
    id: sessionUuid,
    santri_id: santriUuid,
    mode: session.mode,
    category: session.selection.category,
    juz_number: session.selection.juz,
    portion: session.selection.portion,
    option_count: session.optionCount,
    question_count: session.questionCount,
    is_challenge: session.isChallenge,
    finished_at: finishedAt,
    local_date: localDate,
  };

  const answerRows: RemoteAnswerRow[] = [];
  for (let i = 0; i < session.answers.length; i++) {
    const answer = session.answers[i]!;
    const question =
      session.questions[i]?.key === answer.questionKey
        ? session.questions[i]
        : session.questions.find((q) => q.key === answer.questionKey);
    if (!question) continue;

    const questionIndex = session.questions.indexOf(question);
    const questionNo = questionIndex >= 0 ? questionIndex + 1 : i + 1;
    const selectedOption = question.options.find((o) => o.key === answer.selectedKey);

    answerRows.push({
      id: answer.id
        ? ensureUuid(answer.id)
        : deterministicUuid(`${sessionUuid}:q:${questionNo}`),
      session_id: sessionUuid,
      question_no: questionNo,
      surah_number: question.candidate.s,
      ayah_number: question.candidate.a,
      selected_surah: selectedOption?.s ?? question.candidate.s,
      selected_ayah: selectedOption?.kind === 'ayah' ? (selectedOption.a ?? null) : null,
      is_correct: answer.isCorrect,
      answered_at: answer.answeredAt,
    });
  }

  return { sessionRow, answerRows };
}

let activeFlush: Promise<void> | null = null;
let needsFollowUp = false;

function isOnlineNow(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

function isRlsOrPermissionError(error: { code?: string; status?: number } | null): boolean {
  if (!error) return false;
  return error.code === '42501' || error.status === 401 || error.status === 403;
}

async function processOutboxItem(item: OutboxItem): Promise<void> {
  if (item.blockedReason === 'inactive_account' || item.blockedReason === 'validation') {
    return;
  }
  const client = getSupabaseClient();
  if (!client) return;

  if (item.kind === 'upsert_umum_santri') {
    const userId = await ensureAnonymousAuthSession();
    if (!userId) return;

    const profile = await getProfile(item.profileId);
    const payload = item.payload ?? (profile
      ? { username: profile.username, consentAt: profile.consentAt, createdAt: profile.createdAt }
      : null);
    if (!payload) {
      await removeOutboxItem(item.id);
      return;
    }

    const { error } = await client.from('santri').upsert(
      {
        id: ensureUuid(item.profileId),
        owner_id: userId,
        username: payload.username,
        type: 'umum',
        is_active: true,
        consent_at: payload.consentAt,
        created_at: payload.createdAt,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    );

    if (error) {
      await saveOutboxItem({
        ...item,
        attempts: item.attempts + 1,
        lastError: error.message,
      });
      return;
    }

    await removeOutboxItem(item.id);
    return;
  }

  if (item.kind === 'delete_umum_santri') {
    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) {
      // Profil dibuat dan dihapus sebelum pernah terhubung ke akun anonim server.
      await removeOutboxItem(item.id);
      return;
    }
    if (user.is_anonymous !== true) {
      return;
    }

    const { error } = await client
      .from('santri')
      .delete()
      .eq('id', ensureUuid(item.profileId))
      .eq('owner_id', user.id);

    if (error) {
      await saveOutboxItem({
        ...item,
        attempts: item.attempts + 1,
        lastError: error.message,
      });
      return;
    }

    await removeOutboxItem(item.id);
    return;
  }

  if (item.kind === 'sync_session') {
    const session = item.sessionId ? await getSession(item.sessionId) : undefined;
    if (!session || session.status !== 'finished') {
      await removeOutboxItem(item.id);
      return;
    }

    if (item.profileType === 'umum') {
      const userId = await ensureAnonymousAuthSession();
      if (!userId) return;

      // Pastikan baris santri sudah ada di server sebelum mengirim sesi (idempoten).
      const profile = await getProfile(item.profileId);
      if (profile && profile.type === 'umum') {
        const { error: santriErr } = await client.from('santri').upsert(
          {
            id: ensureUuid(profile.id),
            owner_id: userId,
            username: profile.username,
            type: 'umum',
            is_active: true,
            consent_at: profile.consentAt,
            created_at: profile.createdAt,
          },
          { onConflict: 'id', ignoreDuplicates: true },
        );
        if (santriErr) {
          await saveOutboxItem({
            ...item,
            attempts: item.attempts + 1,
            lastError: santriErr.message,
          });
          return;
        }
      }
    } else {
      const { data: sessionData } = await client.auth.getSession();
      const user = sessionData.session?.user;
      if (!user || user.is_anonymous === true) {
        // Sesi Genqupa menunggu sampai santri Genqupa masuk.
        return;
      }
      const { data: ownSantri } = await client
        .from('santri')
        .select('id, is_active')
        .eq('id', ensureUuid(item.profileId))
        .maybeSingle();

      if (!ownSantri) {
        // Akun Genqupa yang sedang login di perangkat berbeda pemiliknya.
        return;
      }
      if (!ownSantri.is_active) {
        await saveOutboxItem({
          ...item,
          attempts: item.attempts + 1,
          lastError: 'Akun dinonaktifkan oleh admin.',
          blockedReason: 'inactive_account',
        });
        return;
      }
    }

    const { sessionRow, answerRows } = buildSessionSyncRows(session);

    // 1. Kirim `sessions` terlebih dahulu dengan upsert idempoten (NFR-12).
    const { error: sessionErr } = await client
      .from('sessions')
      .upsert(sessionRow, { onConflict: 'id', ignoreDuplicates: true });

    if (sessionErr) {
      await saveOutboxItem({
        ...item,
        attempts: item.attempts + 1,
        lastError: sessionErr.message,
        blockedReason: isRlsOrPermissionError(sessionErr) && item.profileType === 'genqupa'
          ? 'inactive_account'
          : undefined,
      });
      return;
    }

    // 2. Baru kirim `answers` setelah `sessions` terkonfirmasi.
    if (answerRows.length > 0) {
      const { error: answerErr } = await client
        .from('answers')
        .upsert(answerRows, { onConflict: 'session_id,question_no', ignoreDuplicates: true });

      if (answerErr) {
        await saveOutboxItem({
          ...item,
          attempts: item.attempts + 1,
          lastError: answerErr.message,
        });
        return;
      }
    }

    // 3. Hapus dari outbox hanya setelah server mengonfirmasi keduanya.
    await markSessionSynced(session.id, new Date().toISOString());
    await removeOutboxItem(item.id);
  }
}

async function runFlushLoop(): Promise<void> {
  if (!isSupabaseConfigured() || !isOnlineNow()) return;
  const items = await listOutbox();
  for (const item of items) {
    if (!isOnlineNow()) break;
    try {
      await processOutboxItem(item);
    } catch {
      // Abaikan kegagalan jaringan sesaat; item tetap di outbox untuk dicoba lagi.
    }
  }
}

/** Menjalankan antrean sinkronisasi secara berurutan tanpa pengiriman ganda. */
export async function flushOutbox(): Promise<void> {
  if (!isSupabaseConfigured() || !isOnlineNow()) return;
  if (activeFlush) {
    needsFollowUp = true;
    await activeFlush;
    return;
  }

  activeFlush = (async () => {
    try {
      await runFlushLoop();
      while (needsFollowUp) {
        needsFollowUp = false;
        await runFlushLoop();
      }
    } finally {
      activeFlush = null;
      needsFollowUp = false;
    }
  })();

  await activeFlush;
}

/** Memicu sinkronisasi di latar tanpa memblokir antarmuka anak. */
export function triggerSync(): void {
  void flushOutbox();
}

/** Mengantrekan sesi selesai lama milik profil aktif lalu menyinkronkannya jika online. */
export async function backfillAndSyncProfile(profileId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const profile = await getProfile(profileId);
  if (!profile) return;
  await queueUnsyncedFinishedSessions(profile);
  if (isOnlineNow()) {
    await flushOutbox();
  }
}
