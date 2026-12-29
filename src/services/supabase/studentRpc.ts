import type { QuizSession } from '../../types/quiz';
import { questionLabelAfterAnswer } from '../../features/quiz/logic/bank';
import { summarizeSession } from '../../features/quiz/logic/session';
import {
  enqueueSync,
  getProfile,
  listPendingSyncs,
  markSyncDone,
  markSyncFailed,
  markSyncSyncing,
  type GenqupaStudentIdentity,
} from '../db/repository';
import { isSupabaseConfigured, requireSupabase } from './client';

interface LoginHafidzQuestRpcRow {
  status: 'OK' | 'NOT_FOUND' | 'AMBIGUOUS_NAME' | 'INVALID_PIN';
  student_id: string | null;
  nis: string | null;
  full_name: string | null;
  nickname: string | null;
  class_id: string | null;
  class_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  username: string | null;
}

/**
 * Verifikasi login Santri GenQuPa melalui RPC aman `login_santri_hafidzquest`.
 * Mendukung login memakai NIS (prioritas) maupun Nama Lengkap / Nama Panggilan + PIN 6 digit teks.
 */
export async function loginSantriByPin(
  identifier: string,
  pin: string,
): Promise<GenqupaStudentIdentity> {
  const client = requireSupabase();
  const cleanIdentifier = identifier.trim();
  const cleanPin = pin.trim();

  if (!cleanIdentifier) {
    throw new Error('NIS atau Nama belum diisi.');
  }
  if (!/^[0-9]{6}$/.test(cleanPin)) {
    throw new Error('PIN harus tepat 6 digit angka.');
  }

  const { data, error } = await client.rpc('login_santri_hafidzquest', {
    p_identifier: cleanIdentifier,
    p_pin: cleanPin,
  });

  if (error) {
    throw new Error(error.message || 'Gagal memeriksa data santri dan PIN.');
  }

  const row: LoginHafidzQuestRpcRow | undefined = Array.isArray(data)
    ? (data[0] as LoginHafidzQuestRpcRow | undefined)
    : (data as LoginHafidzQuestRpcRow | null) ?? undefined;

  if (!row || row.status === 'NOT_FOUND') {
    throw new Error(
      'NIS/Nama atau PIN tidak cocok. Pastikan PIN sesuai kartu anak di Dashboard Orang Tua qlms.genqupa.com.',
    );
  }
  if (row.status === 'AMBIGUOUS_NAME') {
    throw new Error('Ditemukan lebih dari satu nama yang sama. Silakan login menggunakan NIS.');
  }
  if (row.status === 'INVALID_PIN') {
    throw new Error('PIN harus tepat 6 digit angka.');
  }
  if (row.status !== 'OK' || !row.student_id) {
    throw new Error('Gagal masuk ke akun Santri GenQuPa.');
  }

  return {
    studentId: row.student_id,
    nis: row.nis ?? '',
    fullName: row.full_name ?? row.nickname ?? cleanIdentifier,
    nickname: row.nickname ?? row.full_name ?? cleanIdentifier,
    classId: row.class_id ?? '',
    className: row.class_name ?? '',
    username: row.username ?? row.nis ?? cleanIdentifier,
  };
}

export function buildSessionSyncPayload(session: QuizSession): Record<string, unknown> {
  const summary = summarizeSession(session);
  const wrongItems = summary.wrong.map((item) => {
    const selectedOpt = item.question.options.find((o) => o.key === item.selectedKey);
    const correctOpt = item.question.options.find((o) => o.key === item.question.correctKey);
    return {
      questionNo: item.questionNo,
      label: questionLabelAfterAnswer(item.question),
      promptText: item.question.prompt.map((p) => p.arab).join(' '),
      selectedText: selectedOpt?.text ?? '',
      correctText: correctOpt?.text ?? '',
    };
  });

  return {
    client_session_id: session.id,
    mode: session.isExpertVoice ? 'expert_voice' : session.mode,
    category: session.selection.category,
    juz: session.selection.juz,
    portion: session.selection.portion,
    question_count: summary.total,
    correct_count: summary.correctCount,
    score: summary.score,
    accuracy_percent: summary.accuracyPercent,
    lantern_lit: summary.completed && summary.correctCount > 0,
    wrong_items: wrongItems,
    played_at: session.finishedAt ?? new Date().toISOString(),
  };
}

export const SYNC_UPDATED_EVENT = 'hafidzquest:sync-updated';

export interface RpcErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
  status?: number | null;
}

export class StudentSyncRpcError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'StudentSyncRpcError';
    this.code = code;
  }
}

export interface SubmitSessionResult {
  status: 'synced' | 'duplicate_synced';
  sessionId: string | null;
}

export interface SyncBatchOptions {
  profileId?: string;
  sessionId?: string;
}

export interface SyncBatchResult {
  attempted: number;
  syncedCount: number;
  failedCount: number;
  errors: Array<{ sessionId: string; code?: string; message: string }>;
}

/**
 * Menentukan apakah error RPC menandakan `client_session_id` sudah tercatat di `public.game_sessions`.
 */
export function isDuplicateClientSessionError(error: RpcErrorLike | null | undefined): boolean {
  if (!error) return false;
  const code = (error.code ?? '').trim();
  if (code === '23505' || error.status === 409) {
    return true;
  }
  const combined = `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase();
  if (
    combined.includes('client_session_id') &&
    (combined.includes('duplicate') ||
      combined.includes('already exists') ||
      combined.includes('unique'))
  ) {
    return true;
  }
  return combined.includes('duplicate key') && combined.includes('game_sessions');
}

/**
 * Mengirim satu hasil permainan Santri GenQuPa secara idempotent ke Supabase.
 * Menangkap respons RPC secara eksplisit dan menganggap konflik duplikat `client_session_id` sebagai tersinkron.
 */
export async function submitStudentSessionResult(
  username: string,
  pin: string,
  payload: Record<string, unknown>,
): Promise<SubmitSessionResult> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_student_session_result', {
    p_username: username,
    p_pin: pin,
    p_payload: payload,
  });

  if (error) {
    const rpcErr = error as RpcErrorLike;
    if (isDuplicateClientSessionError(rpcErr)) {
      return {
        status: 'duplicate_synced',
        sessionId: typeof data === 'string' ? data : null,
      };
    }
    const code = rpcErr.code?.trim() || (rpcErr.status ? String(rpcErr.status) : undefined);
    const message = rpcErr.message?.trim() || 'Gagal mengirim hasil latihan ke server.';
    throw new StudentSyncRpcError(message, code);
  }

  return {
    status: 'synced',
    sessionId: typeof data === 'string' ? data : null,
  };
}

/**
 * Menyimpan hasil sesi ke antrean lokal (Dexie) dan langsung mencoba sinkronisasi bila online.
 */
export async function queueAndSyncStudentSession(
  profileId: string,
  session: QuizSession,
): Promise<SyncBatchResult | null> {
  const payload = buildSessionSyncPayload(session);
  await enqueueSync(profileId, session.id, payload);
  if (typeof navigator !== 'undefined' && navigator.onLine && isSupabaseConfigured) {
    return syncPendingStudentSessions({ profileId, sessionId: session.id });
  }
  return null;
}

let activeSyncPromise: Promise<SyncBatchResult> | null = null;

/**
 * Mengirim seluruh antrean hasil permainan Santri GenQuPa yang tertunda saat offline.
 * Mengembalikan ringkasan jumlah berhasil, gagal, dan daftar error per sesi.
 */
export async function syncPendingStudentSessions(
  options: SyncBatchOptions = {},
): Promise<SyncBatchResult> {
  if (!isSupabaseConfigured || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { attempted: 0, syncedCount: 0, failedCount: 0, errors: [] };
  }
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    let attempted = 0;
    let syncedCount = 0;
    let failedCount = 0;
    const errors: Array<{ sessionId: string; code?: string; message: string }> = [];

    try {
      const allPending = await listPendingSyncs();
      const pending = allPending.filter((item) => {
        if (options.profileId && item.profileId !== options.profileId) return false;
        if (options.sessionId && item.sessionId !== options.sessionId) return false;
        return true;
      });

      for (const item of pending) {
        const profile = await getProfile(item.profileId);
        if (!profile || profile.type !== 'genqupa') {
          continue;
        }
        attempted += 1;

        if (!profile.pin) {
          const message = 'PIN santri tidak ditemukan di sesi lokal. Silakan login ulang.';
          await markSyncFailed(item.id, message, 'MISSING_PIN');
          failedCount += 1;
          errors.push({ sessionId: item.sessionId, code: 'MISSING_PIN', message });
          continue;
        }

        try {
          await markSyncSyncing(item.id);
          await submitStudentSessionResult(profile.username, profile.pin, item.payload);
          await markSyncDone(item.id);
          syncedCount += 1;
        } catch (err) {
          const code = err instanceof StudentSyncRpcError ? err.code : undefined;
          const message = err instanceof Error ? err.message : 'Gagal sinkronisasi';
          await markSyncFailed(item.id, message, code);
          failedCount += 1;
          errors.push({ sessionId: item.sessionId, code, message });
        }
      }
    } finally {
      activeSyncPromise = null;
      if (attempted > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(SYNC_UPDATED_EVENT));
      }
    }

    return { attempted, syncedCount, failedCount, errors };
  })();

  return activeSyncPromise;
}
