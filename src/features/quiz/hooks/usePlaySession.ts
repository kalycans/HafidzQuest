import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Profile, QuizSession } from '../../../types/quiz';
import { useProfile } from '../../../components/ProfileContext';
import { getSession, saveSession } from '../../../services/db/repository';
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
  const runKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    const runKey = `${attempt}|${sessionId}|${location.search}|${profile?.id ?? 'none'}`;
    if (runKeyRef.current === runKey) return;
    runKeyRef.current = runKey;
    let cancelled = false;

    void (async () => {
      if (!profile) {
        setError({
          kind: 'notfound',
          title: 'Profil belum dipilih',
          message: 'Pilih atau buat profil terlebih dahulu untuk mulai bermain.',
        });
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setActionError(null);
      try {
        if (sessionId === 'baru') {
          const spec = parseStartSpec(location.search, profile);
          if (!spec) {
            navigate('/mode', { replace: true });
            return;
          }
          const res = await startSession({ profile, ...spec });
          if (cancelled) return;
          activateProfile(res.profile);
          setSession(res.session);
          setLoading(false);
          navigate(`/main/${res.session.id}`, { replace: true });
          return;
        }

        const found = await getSession(sessionId);
        if (cancelled) return;
        if (!found || found.profileId !== profile.id) {
          setError({
            kind: 'notfound',
            title: 'Sesi tidak ditemukan',
            message: 'Sesi ini tidak ada di profil yang sedang aktif. Mulai permainan baru dari beranda.',
          });
          setLoading(false);
          return;
        }
        if (found.status === 'finished') {
          navigate(`/hasil/${found.id}`, { replace: true });
          return;
        }
        setSession(found);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(mapPlayError(err));
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, attempt, sessionId, location.search, profile, activateProfile, navigate]);

  const retry = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const chooseOption = useCallback(
    (optionKey: string) => {
      if (!session || session.status === 'finished' || isCurrentAnswered(session)) return;
      setActionError(null);
      const next = answerQuestion(session, optionKey, new Date().toISOString());
      if (next === session) return;
      // Umpan balik langsung (< 200 ms); penyimpanan berjalan di latar.
      setSession(next);
      void saveSession(next).catch(() => {
        setActionError('Jawaban belum tersimpan di perangkat. Periksa penyimpanan lalu coba lagi.');
      });
    },
    [session],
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
      }
      await saveSession(next);
      if (finished) {
        await persistProfile(nextProfile);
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
