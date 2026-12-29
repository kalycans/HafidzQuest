import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { AppIcon } from '../../../components/AppIcon';
import { AyahText } from '../../../components/AyahText';
import { BackHeader } from '../../../components/BackHeader';
import { Button, LinkButton } from '../../../components/Button';
import { LitLantern } from '../../../components/Lantern';
import { useProfile } from '../../../components/ProfileContext';
import { StackedCard } from '../../../components/StackedCard';
import { ErrorState, LoadingState } from '../../../components/States';
import { useAudioPlayer } from '../../../components/useAudioPlayer';
import { useOnlineStatus } from '../../../components/useOnlineStatus';
import {
  formatDateId,
  getStudentDisplayName,
  modeLabel,
  selectionShort,
} from '../../../lib/quizLabels';
import { enqueueSync, getSession, getSyncQueueBySessionId } from '../../../services/db/repository';
import { isQuranLoadError } from '../../../services/quran';
import {
  SYNC_UPDATED_EVENT,
  buildSessionSyncPayload,
  syncPendingStudentSessions,
} from '../../../services/supabase/studentRpc';
import type { Question, QuizSession, SyncQueueItem, WrongItem } from '../../../types/quiz';
import { QuizStartError, startSession } from '../hooks/sessionActions';
import { questionLabelAfterAnswer } from '../logic/bank';
import { summarizeSession } from '../logic/session';

function replayErrorMessage(error: unknown): string {
  if (isQuranLoadError(error)) {
    return error.kind === 'offline'
      ? 'Tidak ada koneksi internet. Sambungkan lalu coba lagi.'
      : error.message;
  }
  if (error instanceof QuizStartError) return error.message;
  return 'Sesi baru belum berhasil disiapkan. Coba lagi.';
}

/** H-07 Hasil: skor akhir, lentera menyala, daftar ayat untuk diulang, dan tombol main lagi. */
export function ResultPage() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const { profile, ready, activateProfile } = useProfile();
  const profileId = profile?.id;

  const [session, setSession] = useState<QuizSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [replayError, setReplayError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || !profileId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);

    void (async () => {
      try {
        const found = await getSession(sessionId);
        if (cancelled) return;
        if (!found || found.profileId !== profileId) {
          setSession(null);
          setLoading(false);
          return;
        }
        if (found.status === 'in_progress') {
          // Sesi yang belum selesai dilanjutkan di layar permainan.
          navigate(`/main/${found.id}`, { replace: true });
          return;
        }
        setSession(found);
        setLoading(false);
      } catch {
        if (cancelled) return;
        setLoadError(true);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, profileId, sessionId, attempt, navigate]);

  const retry = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const handleReplay = useCallback(async () => {
    if (!session || !profile || replaying) return;
    setReplaying(true);
    setReplayError(null);
    try {
      const res = await startSession({
        profile,
        mode: session.mode,
        selection: session.selection,
        questionCount: session.questionCount,
        optionCount: session.optionCount,
        isChallenge: session.isChallenge,
      });
      activateProfile(res.profile);
      navigate(`/main/${res.session.id}`, { replace: true });
    } catch (error) {
      setReplayError(replayErrorMessage(error));
      setReplaying(false);
    }
  }, [session, profile, replaying, activateProfile, navigate]);

  if (loading) {
    return (
      <PageShell>
        <div className="flex flex-1 flex-col justify-center px-page-margin py-gutter-xl">
          <LoadingState label="Memuat hasil muraja'ah..." />
        </div>
      </PageShell>
    );
  }

  if (loadError || !session) {
    return (
      <PageShell>
        <PageBody>
          <BackHeader
            to="/hasil"
            eyebrow="HafidzQuest"
            title="Hasil Muraja'ah"
            backLabel="Kembali ke riwayat"
          />
          <ErrorState
            title={loadError ? 'Hasil belum berhasil dimuat' : 'Hasil tidak ditemukan'}
            message={
              loadError
                ? 'Hasil sesi ini belum bisa dibaca dari perangkat. Coba lagi atau kembali ke riwayat.'
                : 'Sesi ini tidak ada di profil yang sedang aktif. Pilih sesi lain dari riwayat atau mulai permainan baru.'
            }
            onRetry={loadError ? retry : undefined}
            backTo="/hasil"
            backLabel="Lihat riwayat"
          />
        </PageBody>
      </PageShell>
    );
  }

  return (
    <ResultScreen
      session={session}
      profileId={profileId ?? ''}
      isGenqupa={profile?.type === 'genqupa'}
      studentName={getStudentDisplayName(profile)}
      replaying={replaying}
      replayError={replayError}
      onReplay={() => void handleReplay()}
    />
  );
}

interface ResultScreenProps {
  session: QuizSession;
  profileId: string;
  isGenqupa: boolean;
  studentName: string;
  replaying: boolean;
  replayError: string | null;
  onReplay: () => void;
}

interface RepeatLine {
  arab: string;
  glyph?: Question['prompt'][number]['glyph'];
}

interface RepeatContent {
  arabLines: RepeatLine[];
  note?: string;
  audioUrls: string[];
}

/** Ayat yang perlu diulang: jawaban benar (ayat) atau potongan ayat + nama surat untuk Tebak Nama Surat. */
function repeatContentOf(question: Question): RepeatContent {
  const correct = question.options.find((option) => option.key === question.correctKey);
  if (correct?.kind === 'ayah') {
    return {
      arabLines: [{ arab: correct.text, glyph: correct.glyph }],
      audioUrls: correct.audio ? [correct.audio] : [],
    };
  }
  return {
    arabLines: question.prompt.map((ayah) => ({ arab: ayah.arab, glyph: ayah.glyph })),
    note: correct ? `Jawaban: ${correct.text}` : undefined,
    audioUrls: question.prompt.map((ayah) => ayah.audio),
  };
}

function ResultScreen({
  session,
  profileId,
  isGenqupa,
  studentName,
  replaying,
  replayError,
  onReplay,
}: ResultScreenProps) {
  const summary = useMemo(() => summarizeSession(session), [session]);
  const audio = useAudioPlayer();
  const online = useOnlineStatus();
  const [syncItem, setSyncItem] = useState<SyncQueueItem | undefined>(undefined);
  const [syncing, setSyncing] = useState(false);

  const loadSyncState = useCallback(async () => {
    if (!isGenqupa) return;
    const item = await getSyncQueueBySessionId(session.id);
    setSyncItem(item);
  }, [isGenqupa, session.id]);

  useEffect(() => {
    void loadSyncState();
  }, [loadSyncState]);

  useEffect(() => {
    if (!isGenqupa) return;
    const onUpdated = () => {
      void loadSyncState();
    };
    window.addEventListener(SYNC_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(SYNC_UPDATED_EVENT, onUpdated);
  }, [isGenqupa, loadSyncState]);

  const handleManualSync = useCallback(async () => {
    if (!isGenqupa || !profileId || !online || syncing) return;
    setSyncing(true);
    try {
      const existing = await getSyncQueueBySessionId(session.id);
      if (!existing) {
        await enqueueSync(profileId, session.id, buildSessionSyncPayload(session));
      }
      await syncPendingStudentSessions({ profileId, sessionId: session.id });
      await loadSyncState();
    } finally {
      setSyncing(false);
    }
  }, [isGenqupa, profileId, online, syncing, session, loadSyncState]);

  const syncStatus = syncItem?.status ?? 'pending';

  return (
    <PageShell>
      <div className="flex flex-1 flex-col gap-gutter-xl px-page-margin py-gutter-xl">
        <header className="text-center">
          <span className="font-label text-label-md text-on-surface-variant">
            Sesi Selesai · {studentName}
          </span>
          <h1 className="font-headline text-headline-lg text-on-surface">Hasil Muraja'ah</h1>
          <p className="pt-gutter-xs font-body text-body-md text-on-surface-variant">
            {modeLabel(session.mode)} · {selectionShort(session.selection)}
          </p>
        </header>

        {/* Skor dan lentera yang menyala */}
        <section aria-label="Skor dan lentera">
          <StackedCard
            offset="highlight"
            className="flex flex-col items-center gap-gutter-md bg-surface p-gutter-xl text-center"
          >
            <div className="ink-border inline-flex h-20 w-20 items-center justify-center rounded-full bg-yellow-surface">
              <LitLantern size={46} />
            </div>
            <div className="ink-border inline-flex items-center gap-gutter-xs rounded-full bg-highlight px-gutter-md py-gutter-xs text-on-highlight">
              <AppIcon name="lightbulb" className="h-4.5 w-4.5" />
              <span className="font-label text-label-md">Lentera menyala!</span>
            </div>
            <div className="flex flex-col items-center gap-gutter-xs">
              <span className="score-number text-on-surface">{summary.score}</span>
              <p className="font-title text-title-md text-on-surface-variant">
                {summary.correctCount} dari {summary.total} benar
              </p>
              <p className="font-body text-body-md text-on-surface-variant">
                Akurasi {summary.accuracyPercent}% · {formatDateId(session.finishedAt)}
              </p>
              {isGenqupa ? (
                <div className="mt-1 flex flex-col items-center gap-gutter-xs">
                  <span
                    className={`ink-border inline-flex items-center gap-1.5 rounded-full px-gutter-md py-0.5 font-label text-label-md ${
                      syncStatus === 'synced'
                        ? 'bg-mint-surface text-on-mint-surface'
                        : syncStatus === 'failed'
                          ? 'bg-pink-surface text-error'
                          : 'bg-yellow-surface text-on-surface'
                    }`}
                  >
                    <AppIcon
                      name={
                        syncStatus === 'synced'
                          ? 'check_circle'
                          : syncStatus === 'failed'
                            ? 'error'
                            : online
                              ? 'cloud_upload'
                              : 'cloud_off'
                      }
                      className="h-4 w-4"
                    />
                    <span>
                      {syncStatus === 'synced'
                        ? 'Tersimpan & tersinkron'
                        : syncStatus === 'failed'
                          ? 'Gagal sinkron'
                          : syncing || syncStatus === 'syncing'
                            ? 'Menyinkronkan...'
                            : online
                              ? 'Menunggu sinkronisasi'
                              : 'Tersimpan offline (akan sinkron otomatis saat online)'}
                    </span>
                  </span>
                  {syncStatus === 'failed' && syncItem?.lastError ? (
                    <p className="font-body text-body-md text-error">
                      {syncItem.lastErrorCode ? `[${syncItem.lastErrorCode}] ` : ''}
                      {syncItem.lastError}
                    </p>
                  ) : null}
                  {syncStatus !== 'synced' && online ? (
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => void handleManualSync()}
                      className="press ink-border inline-flex items-center gap-1.5 rounded-full bg-surface px-gutter-md py-1 font-label text-label-md text-on-surface hover:bg-yellow-surface disabled:opacity-40"
                    >
                      <AppIcon name={syncing ? 'progress_activity' : 'refresh'} className="h-4 w-4" />
                      <span>
                        {syncing
                          ? 'Menyinkronkan...'
                          : syncStatus === 'failed'
                            ? 'Coba Ulang'
                            : 'Sinkronkan'}
                      </span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <span className="ink-border mt-1 inline-flex items-center gap-1.5 rounded-full bg-mint-surface px-gutter-md py-0.5 font-label text-label-md text-on-mint-surface">
                  <AppIcon name="check_circle" className="h-4 w-4" />
                  <span>Tersimpan di perangkat</span>
                </span>
              )}
            </div>
          </StackedCard>
        </section>

        {/* Daftar ayat yang perlu diulang */}
        <section aria-label="Ayat untuk diulang" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-title text-title-md text-on-surface">Ayat untuk diulang</h2>
            <span className="ink-border shrink-0 rounded-full bg-pink-surface px-gutter-sm py-gutter-xs font-label text-label-md tabular-nums text-on-pink-surface">
              {summary.wrong.length} ayat
            </span>
          </div>

          {audio.error ? (
            <p
              role="alert"
              className="ink-border rounded-card bg-pink-surface px-gutter-md py-gutter-sm font-body text-body-md text-error"
            >
              {audio.error}
            </p>
          ) : null}

          {summary.wrong.length === 0 ? (
            <div className="ink-border flex items-center gap-gutter-md rounded-card bg-mint-surface p-gutter-lg">
              <span className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface">
                <AppIcon name="check_circle" className="h-6 w-6 text-success" />
              </span>
              <p className="font-body text-body-md text-on-surface">
                MasyaAllah, semua jawabanmu benar. Tidak ada ayat yang perlu diulang.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {summary.wrong.map((item) => (
                <RepeatItemCard
                  key={item.question.key}
                  item={item}
                  playing={audio.playingKey === `wrong:${item.question.key}`}
                  onPlay={(urls) =>
                    audio.toggle({ key: `wrong:${item.question.key}`, urls })
                  }
                />
              ))}
            </div>
          )}
        </section>

        <footer className="mt-auto flex flex-col gap-gutter-md pb-gutter-sm pt-gutter-xs">
          {replayError ? (
            <p
              role="alert"
              className="ink-border rounded-card bg-pink-surface px-gutter-md py-gutter-sm text-center font-body text-body-md text-error"
            >
              {replayError}
            </p>
          ) : null}
          <Button onClick={onReplay} disabled={replaying} icon="replay">
            {replaying ? 'Menyiapkan soal...' : 'Main lagi'}
          </Button>
          <LinkButton to="/beranda" variant="secondary">
            Selesai
          </LinkButton>
        </footer>
      </div>
    </PageShell>
  );
}

interface RepeatItemCardProps {
  item: WrongItem;
  playing: boolean;
  onPlay: (urls: string[]) => void;
}

function RepeatItemCard({ item, playing, onPlay }: RepeatItemCardProps) {
  const content = repeatContentOf(item.question);
  const hasAudio = content.audioUrls.length > 0;

  return (
    <article className="ink-border flex items-center justify-between gap-gutter-md rounded-card bg-pink-surface p-gutter-md">
      <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">Soal {item.questionNo}</span>
          <span className="ink-border rounded-full bg-surface px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface">
            {questionLabelAfterAnswer(item.question)}
          </span>
        </div>
        {content.arabLines.map((line, index) => (
          <AyahText
            key={`${item.question.key}:${index}`}
            arab={line.arab}
            glyph={line.glyph}
            className="ayah w-full wrap-break-word"
          />
        ))}
        {content.note ? (
          <p className="font-body text-body-md text-on-surface-variant">{content.note}</p>
        ) : null}
      </div>
      {hasAudio ? (
        <button
          type="button"
          onClick={() => onPlay(content.audioUrls)}
          aria-label={playing ? `Hentikan audio soal ${item.questionNo}` : `Putar audio soal ${item.questionNo}`}
          aria-pressed={playing}
          className={`press ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-on-surface ${
            playing ? 'bg-highlight' : 'bg-surface hover:bg-yellow-surface'
          }`}
        >
          <AppIcon name={playing ? 'stop' : 'volume_up'} className="h-6 w-6" />
        </button>
      ) : null}
    </article>
  );
}
