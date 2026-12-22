import type { QuizSession } from '../../types/quiz';
import { questionLabelAfterAnswer } from '../../features/quiz/logic/bank';
import { summarizeSession } from '../../features/quiz/logic/session';
import {
  enqueueSync,
  getProfile,
  listPendingSyncs,
  markSyncDone,
  markSyncFailed,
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

/**
 * Mengirim satu hasil permainan Santri GenQuPa secara idempotent ke Supabase.
 */
export async function submitStudentSessionResult(
  username: string,
  pin: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('submit_student_session_result', {
    p_username: username,
    p_pin: pin,
    p_payload: payload,
  });
  if (error) {
    throw new Error(error.message || 'Gagal mengirim hasil latihan ke server.');
  }
}

/**
 * Menyimpan hasil sesi ke antrean lokal (Dexie) dan langsung mencoba sinkronisasi bila online.
 */
export async function queueAndSyncStudentSession(
  profileId: string,
  session: QuizSession,
): Promise<void> {
  const payload = buildSessionSyncPayload(session);
  await enqueueSync(profileId, session.id, payload);
  if (typeof navigator !== 'undefined' && navigator.onLine && isSupabaseConfigured) {
    await syncPendingStudentSessions();
  }
}

let activeSyncPromise: Promise<number> | null = null;

/**
 * Mengirim seluruh antrean hasil permainan Santri GenQuPa yang tertunda saat offline.
 * Mengembalikan jumlah sesi yang berhasil disinkronkan.
 */
export async function syncPendingStudentSessions(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    let syncedCount = 0;
    try {
      const pending = await listPendingSyncs();
      for (const item of pending) {
        const profile = await getProfile(item.profileId);
        if (!profile || profile.type !== 'genqupa' || !profile.pin) {
          continue;
        }
        try {
          await submitStudentSessionResult(profile.username, profile.pin, item.payload);
          await markSyncDone(item.id);
          syncedCount += 1;
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Gagal sinkronisasi';
          await markSyncFailed(item.id, message);
        }
      }
    } finally {
      activeSyncPromise = null;
    }
    return syncedCount;
  })();

  return activeSyncPromise;
}
