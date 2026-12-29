import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Profile, QuizSession } from '../../../types/quiz';
import { useProfile } from '../../../components/ProfileContext';
import {
  getSession,
  saveSession,
  withUmumQuotaIncrement,
} from '../../../services/db/repository';
import { recordQuestionMistake } from '../../../services/db/mistakeHistory';
import { queueAndSyncStudentSession } from '../../../services/supabase/studentRpc';
import { isQuranLoadError } from '../../../services/quran';
import { recordActiveDate, toLocalDateString } from '../logic/lantern';
import { advanceSession, answerQuestion, isCurrentAnswered } from '../logic/session';
import { QuizStartError, parseStartSpec, startSession } from './sessionActions';

export interface PlayError {
  kind: 'offline' | 'network' | 'invalid' | 'empty' | 'notfound' | 'unknown';
  title: string;
  message: string;
}

function mapPlayError(error: unknown): PlayError {
  if (isQuranLoadError(error)) {
    if (error.kind === 'offline') {
      return {
        kind: 'offline',
        title: 'Tidak ada koneksi',
        message:
          'Materi untuk rentang ini belum tersimpan di perangkat. Sambungkan internet untuk mengunduh materi lalu coba lagi.',
      };
    }
    if (error.kind === 'invalid') {
      return { kind: 'invalid', title: 'Materi belum lengkap', message: error.message };
    }
    return { kind: 'network', title: 'Materi belum berhasil dimuat', message: error.message };
  }
  if (error instanceof QuizStartError) {
    return { kind: 'empty', title: 'Belum bisa memulai', message: error.message };
  }
  return {
    kind: 'unknown',
    title: 'Sesi belum berhasil disiapkan',
    message: 'Terjadi kendala saat menyiapkan soal. Coba lagi atau kembali ke beranda.',
  };
}

type PlayOutcome =
  | { type: 'session'; session: QuizSession; profile?: Profile; redirectTo?: string }
  | { type: 'error'; error: PlayError }
  | { type: 'redirect'; to: string };

interface PlayOperation {
  key: string;
  promise: Promise<PlayOutcome>;
  applied: boolean;
}

async function runPlayLoad(input: {
  sessionId: string;
  search: string;
  profile: Profile | null;
}): Promise<PlayOutcome> {
  const { sessionId, search, profile } = input;
  if (!profile) {
    return {
      type: 'error',
      error: {
        kind: 'notfound',
        title: 'Profil belum dipilih',
        message: 'Pilih atau buat profil terlebih dahulu untuk mulai bermain.',
      },
    };
  }
  try {
    if (sessionId === 'baru') {
      const spec = parseStartSpec(search, profile);
      if (!spec) return { type: 'redirect', to: '/mode' };
      const res = await startSession({ profile, ...spec });
      return {
        type: 'session',
        session: res.session,
        profile: res.profile,
        redirectTo: `/main/${res.session.id}`,
      };
    }

    const found = await getSession(sessionId);
    if (!found || found.profileId !== profile.id) {
      return {
        type: 'error',
        error: {
          kind: 'notfound',
          title: 'Sesi tidak ditemukan',
          message: 'Sesi ini tidak ada di profil yang sedang aktif. Mulai permainan baru dari beranda.',
        },
      };
    }
    if (found.status === 'finished') return { type: 'redirect', to: `/hasil/${found.id}` };
    return { type: 'session', session: found };
  } catch (err) {
    return { type: 'error', error: mapPlayError(err) };
  }
}

/**
 * Mengelola sesi permainan: memulai sesi baru (/main/baru), memuat sesi berjalan
 * dari IndexedDB (/main/:id), menyimpan jawaban segera, dan melanjutkan soal.
 */
export function usePlaySession(sessionId: string) {
  const { profile, ready, activateProfile, persistProfile } = useProfile();
  const location = useLocation();
  const navigate = useNavigate();

  const [session, setSession] = useState<QuizSession | null>(null);
  const [error, setError] = useState<PlayError | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [advancing, setAdvancing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const operationRef = useRef<PlayOperation | null>(null);

  useEffect(() => {
    if (!ready) return;
    const runKey = `${attempt}|${sessionId}|${location.search}|${profile?.id ?? 'none'}`;
    let active = true;

    // Di StrictMode (mode development) efek dipasang, dibersihkan, lalu dipasang lagi
    // dengan kunci sama. Operasi yang sama dipakai ulang agar tidak mulai dua kali dan
    // hasilnya tetap diterapkan oleh pemasangan efek yang aktif.
    if (operationRef.current?.key !== runKey) {
      setLoading(true);
      setError(null);
      setActionError(null);
      operationRef.current = {
        key: runKey,
        promise: runPlayLoad({ sessionId, search: location.search, profile: profile ?? null }),
        applied: false,
      };
    }

    const operation = operationRef.current;
    void operation.promise.then((outcome) => {
      if (!active || operation.applied) return;
      operation.applied = true;
      if (outcome.type === 'redirect') {
        navigate(outcome.to, { replace: true });
        return;
      }
      if (outcome.type === 'error') {
        setError(outcome.error);
        setLoading(false);
        return;
      }
      if (outcome.profile) activateProfile(outcome.profile);
      setSession(outcome.session);
      setLoading(false);
      if (outcome.redirectTo) navigate(outcome.redirectTo, { replace: true });
    });

    return () => {
      active = false;
    };
  }, [ready, attempt, sessionId, location.search, profile, activateProfile, navigate]);

  const retry = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const chooseOption = useCallback(
    (optionKey: string) => {
      if (!session || session.status === 'finished' || isCurrentAnswered(session)) return;
      setActionError(null);
      const answeredAt = new Date().toISOString();
      const next = answerQuestion(session, optionKey, answeredAt);
      if (next === session) return;
      // Umpan balik langsung (< 200 ms); penyimpanan berjalan di latar.
      setSession(next);
      void saveSession(next).catch(() => {
        setActionError('Jawaban belum tersimpan di perangkat. Periksa penyimpanan lalu coba lagi.');
      });

      const lastAnswer = next.answers[next.answers.length - 1];
      const currentQuestion = session.questions[session.currentIndex];
      if (lastAnswer && !lastAnswer.isCorrect && currentQuestion && profile) {
        const studentKey = profile.studentId ?? profile.id;
        void recordQuestionMistake({
          studentId: studentKey,
          question: currentQuestion,
          mode: session.isExpertVoice ? 'expert_voice' : session.mode,
          juz: session.selection.juz,
          wrongAt: answeredAt,
        }).catch(() => {
          // Pencatatan riwayat kesalahan bersifat ringan dan tidak memblokir kuis.
        });
      }
    },
    [session, profile],
  );

  const goNext = useCallback(async () => {
    if (!session || !profile || advancing) return;
    if (!isCurrentAnswered(session)) return;
    setAdvancing(true);
    setActionError(null);
    try {
      const now = new Date();
      const nowIso = now.toISOString();
      const next = advanceSession(session, nowIso, toLocalDateString(now));
      if (next === session) return;
      const finished = next.status === 'finished';
      let nextProfile: Profile = profile;
      if (finished && session.status !== 'finished') {
        const localDate = next.localDate ?? toLocalDateString(now);
        nextProfile = {
          ...profile,
          activeDates: recordActiveDate(profile.activeDates, localDate),
          lastPlayedAt: nowIso,
        };
        if (nextProfile.type === 'umum') {
          nextProfile = withUmumQuotaIncrement(nextProfile, localDate, next.answers.length);
        }
      }
      await saveSession(next);
      if (finished) {
        await persistProfile(nextProfile);
        if (nextProfile.type === 'genqupa') {
          void queueAndSyncStudentSession(nextProfile.id, next);
        }
        navigate(`/hasil/${next.id}`, { replace: true });
        return;
      }
      setSession(next);
    } catch {
      setActionError('Gagal menyimpan jawaban. Periksa penyimpanan perangkat lalu coba tekan Lanjut sekali lagi.');
    } finally {
      setAdvancing(false);
    }
  }, [session, profile, advancing, persistProfile, navigate]);

  return {
    session,
    error,
    loading,
    advancing,
    actionError,
    retry,
    chooseOption,
    goNext,
  };
}
