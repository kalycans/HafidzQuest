import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { AppIcon } from '../../../components/AppIcon';
import { BottomNav } from '../../../components/BottomNav';
import { Button, LinkButton } from '../../../components/Button';
import { useProfile } from '../../../components/ProfileContext';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { useOnlineStatus } from '../../../components/useOnlineStatus';
import {
  formatDateId,
  getStudentDisplayName,
  modeIcon,
  modeLabel,
  selectionTitle,
} from '../../../lib/quizLabels';
import {
  enqueueSync,
  listFinishedSessions,
  listSyncQueueByProfile,
} from '../../../services/db/repository';
import {
  SYNC_UPDATED_EVENT,
  buildSessionSyncPayload,
  syncPendingStudentSessions,
} from '../../../services/supabase/studentRpc';
import type { QuizMode, QuizSession, SyncQueueItem } from '../../../types/quiz';
import { summarizeSession } from '../../quiz/logic/session';

const MODE_ICON_BG: Record<QuizMode, string> = {
  sambung_ayat: 'bg-mint-surface',
  sambung_surat: 'bg-pink-surface',
  tebak_surat: 'bg-yellow-surface',
};

/** Riwayat sesi selesai milik profil aktif (FR-15, FR-17). */
export function HistoryPage() {
  const { profile } = useProfile();
  const profileId = profile?.id;
  const isGenqupa = profile?.type === 'genqupa';
  const online = useOnlineStatus();

  const [sessions, setSessions] = useState<QuizSession[]>([]);
  const [syncItems, setSyncItems] = useState<SyncQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [retryingSessionId, setRetryingSessionId] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!profileId) {
      setSessions([]);
      setSyncItems([]);
      setLoading(false);
      return;
    }
    const [rows, queueRows] = await Promise.all([
      listFinishedSessions(profileId),
      isGenqupa ? listSyncQueueByProfile(profileId) : Promise.resolve([]),
    ]);
    setSessions(rows);
    setSyncItems(queueRows);
  }, [profileId, isGenqupa]);

  useEffect(() => {
    if (!profileId) {
      setSessions([]);
      setSyncItems([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    void fetchHistory()
      .then(() => {
        if (cancelled) return;
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError(true);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profileId, attempt, fetchHistory]);

  useEffect(() => {
    const onSyncUpdated = () => {
      void fetchHistory().catch(() => {
        // Abaikan jika refresh latar belakang gagal
      });
    };
    window.addEventListener(SYNC_UPDATED_EVENT, onSyncUpdated);
    return () => window.removeEventListener(SYNC_UPDATED_EVENT, onSyncUpdated);
  }, [fetchHistory]);

  const syncBySessionId = useMemo(() => {
    const map: Record<string, SyncQueueItem> = {};
    for (const item of syncItems) {
      map[item.sessionId] = item;
    }
    return map;
  }, [syncItems]);

  const { pendingCount, failedCount } = useMemo(() => {
    if (!isGenqupa) return { pendingCount: 0, failedCount: 0 };
    let pending = 0;
    let failed = 0;
    for (const session of sessions) {
      const item = syncBySessionId[session.id];
      if (!item || item.status === 'pending' || item.status === 'syncing') {
        pending += 1;
      } else if (item.status === 'failed') {
        failed += 1;
      }
    }
    return { pendingCount: pending, failedCount: failed };
  }, [isGenqupa, sessions, syncBySessionId]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const ensureSessionsQueued = useCallback(
    async (targetSessionId?: string) => {
      if (!profileId || !isGenqupa) return;
      const targets = targetSessionId
        ? sessions.filter((s) => s.id === targetSessionId)
        : sessions;
      for (const session of targets) {
        if (!syncBySessionId[session.id]) {
          await enqueueSync(profileId, session.id, buildSessionSyncPayload(session));
        }
      }
    },
    [profileId, isGenqupa, sessions, syncBySessionId],
  );

  const handleSyncAll = useCallback(async () => {
    if (!profileId || !isGenqupa || syncing) return;
    if (!online) {
      setSyncFeedback({
        tone: 'error',
        message: 'Perangkat sedang offline. Sambungkan internet untuk sinkronisasi.',
      });
      return;
    }
    setSyncing(true);
    setSyncFeedback(null);
    try {
      await ensureSessionsQueued();
      const result = await syncPendingStudentSessions({ profileId });
      await fetchHistory();
      if (result.failedCount > 0) {
        const firstErr = result.errors[0];
        const detail = firstErr
          ? `${firstErr.code ? `[${firstErr.code}] ` : ''}${firstErr.message}`
          : 'Periksa alasan pada kartu di bawah.';
        setSyncFeedback({
          tone: 'error',
          message: `${result.syncedCount} berhasil, ${result.failedCount} gagal: ${detail}`,
        });
      } else if (result.syncedCount > 0) {
        setSyncFeedback({
          tone: 'success',
          message: `${result.syncedCount} hasil latihan berhasil disinkronkan.`,
        });
      } else {
        setSyncFeedback({
          tone: 'success',
          message: 'Semua hasil latihan sudah tersinkron.',
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menjalankan sinkronisasi.';
      setSyncFeedback({ tone: 'error', message });
    } finally {
      setSyncing(false);
    }
  }, [profileId, isGenqupa, syncing, online, ensureSessionsQueued, fetchHistory]);

  const handleRetryOne = useCallback(
    async (session: QuizSession) => {
      if (!profileId || !isGenqupa || syncing || retryingSessionId) return;
      if (!online) {
        setSyncFeedback({
          tone: 'error',
          message: 'Perangkat sedang offline. Sambungkan internet untuk mencoba ulang.',
        });
        return;
      }
      setRetryingSessionId(session.id);
      setSyncFeedback(null);
      try {
        await ensureSessionsQueued(session.id);
        const result = await syncPendingStudentSessions({ profileId, sessionId: session.id });
        await fetchHistory();
        if (result.failedCount > 0) {
          const err = result.errors[0];
          setSyncFeedback({
            tone: 'error',
            message: err
              ? `${err.code ? `[${err.code}] ` : ''}${err.message}`
              : 'Sinkronisasi sesi gagal.',
          });
        } else if (result.syncedCount > 0) {
          setSyncFeedback({
            tone: 'success',
            message: 'Sesi berhasil disinkronkan ke server.',
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal mencoba ulang sinkronisasi.';
        setSyncFeedback({ tone: 'error', message });
      } finally {
        setRetryingSessionId(null);
      }
    },
    [profileId, isGenqupa, syncing, retryingSessionId, online, ensureSessionsQueued, fetchHistory],
  );

  return (
    <PageShell>
      <PageBody className="pb-gutter-xl">
        <header className="flex items-end justify-between gap-gutter-md">
          <div className="flex flex-col">
            <span className="font-label text-label-md text-on-surface-variant">
              HafidzQuest · {getStudentDisplayName(profile)}
            </span>
            <h1 className="font-headline text-headline-lg text-on-surface">Hasil Muraja&apos;ah</h1>
          </div>
          {!loading && !loadError && sessions.length > 0 ? (
            <span className="ink-border shrink-0 rounded-full bg-mint-surface px-gutter-md py-gutter-xs font-label text-label-md tabular-nums text-on-mint-surface">
              {sessions.length} sesi
            </span>
          ) : null}
        </header>

        {!loading && !loadError && isGenqupa && sessions.length > 0 ? (
          <section
            aria-label="Status sinkronisasi"
            className="ink-border flex flex-col gap-gutter-sm rounded-card bg-surface p-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <AppIcon
                  name={
                    failedCount > 0
                      ? 'error'
                      : pendingCount > 0
                        ? online
                          ? 'cloud_upload'
                          : 'cloud_off'
                        : 'check_circle'
                  }
                  className={`h-5 w-5 shrink-0 ${
                    failedCount > 0
                      ? 'text-error'
                      : pendingCount > 0
                        ? 'text-on-surface-variant'
                        : 'text-success'
                  }`}
                />
                <div className="flex flex-col">
                  <span className="font-label text-label-lg text-on-surface">
                    {failedCount > 0
                      ? `${failedCount} sesi gagal sinkron${pendingCount > 0 ? ` · ${pendingCount} menunggu` : ''}`
                      : pendingCount > 0
                        ? `${pendingCount} sesi belum tersinkron`
                        : 'Semua hasil tersinkron'}
                  </span>
                  {!online && (pendingCount > 0 || failedCount > 0) ? (
                    <span className="font-body text-body-md text-on-surface-variant">
                      Sedang offline. Sambungkan internet untuk sinkronisasi.
                    </span>
                  ) : null}
                </div>
              </div>
              <Button
                fullWidth={false}
                variant={failedCount > 0 || pendingCount > 0 ? 'primary' : 'secondary'}
                icon={syncing ? 'progress_activity' : 'cloud_upload'}
                disabled={syncing || !online || (pendingCount === 0 && failedCount === 0)}
                onClick={() => void handleSyncAll()}
              >
                {syncing ? 'Menyinkronkan...' : 'Sinkronkan'}
              </Button>
            </div>
            {syncFeedback ? (
              <p
                role={syncFeedback.tone === 'error' ? 'alert' : 'status'}
                className={`ink-border rounded-card px-gutter-md py-gutter-xs font-body text-body-md ${
                  syncFeedback.tone === 'error'
                    ? 'bg-pink-surface text-error'
                    : 'bg-mint-surface text-on-mint-surface'
                }`}
              >
                {syncFeedback.message}
              </p>
            ) : null}
          </section>
        ) : null}

        {loading ? (
          <LoadingState label="Memuat riwayat..." />
        ) : loadError ? (
          <ErrorState
            title="Riwayat belum berhasil dimuat"
            message="Riwayat sesi di perangkat ini belum bisa dibaca. Periksa penyimpanan perangkat lalu coba lagi."
            onRetry={retry}
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon="history"
            title="Belum ada riwayat"
            message="Selesaikan satu sesi kuis untuk melihat skor dan ayat yang perlu diulang di sini."
          >
            <LinkButton to="/beranda" variant="primary" icon="play_arrow">
              Mulai kuis
            </LinkButton>
          </EmptyState>
        ) : (
          <section aria-label="Daftar sesi selesai" className="flex flex-col gap-gutter-lg">
            {sessions.map((session) => (
              <HistoryRow
                key={session.id}
                session={session}
                isGenqupa={isGenqupa}
                syncItem={syncBySessionId[session.id]}
                retrying={retryingSessionId === session.id}
                online={online}
                onRetry={handleRetryOne}
              />
            ))}
          </section>
        )}
      </PageBody>
      <BottomNav />
    </PageShell>
  );
}

interface HistoryRowProps {
  session: QuizSession;
  isGenqupa: boolean;
  syncItem?: SyncQueueItem;
  retrying: boolean;
  online: boolean;
  onRetry: (session: QuizSession) => void;
}

function HistoryRow({ session, isGenqupa, syncItem, retrying, online, onRetry }: HistoryRowProps) {
  const summary = summarizeSession(session);
  const status = syncItem?.status ?? 'pending';

  return (
    <Link
      to={`/hasil/${session.id}`}
      className="press ink-border ink-stack-shadow-sm flex flex-col gap-gutter-md rounded-card bg-surface p-gutter-lg hover:bg-mint-surface"
    >
      <div className="flex items-start justify-between gap-gutter-md">
        <div className="flex min-w-0 items-center gap-gutter-md">
          <span
            className={`ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${MODE_ICON_BG[session.mode]}`}
          >
            <AppIcon name={modeIcon(session.mode)} className="h-6 w-6 text-on-surface" />
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 className="font-title text-title-md text-on-surface">{modeLabel(session.mode)}</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {selectionTitle(session.selection)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <span className="font-headline text-headline-md tabular-nums text-on-surface">{summary.score}</span>
          <span className="font-label text-label-md text-on-surface-variant">skor</span>
        </div>
      </div>

      {isGenqupa && status === 'failed' ? (
        <div className="ink-border flex flex-wrap items-center justify-between gap-gutter-sm rounded-card bg-pink-surface px-gutter-md py-gutter-sm">
          <div className="flex min-w-0 flex-1 items-start gap-gutter-xs text-error">
            <AppIcon name="error" className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-body text-body-md wrap-break-word">
              {syncItem?.lastErrorCode ? `[${syncItem.lastErrorCode}] ` : ''}
              {syncItem?.lastError || 'Gagal menyinkronkan ke server.'}
            </span>
          </div>
          <button
            type="button"
            disabled={retrying || !online}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRetry(session);
            }}
            className="press ink-border inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-gutter-md py-1 font-label text-label-md text-on-surface hover:bg-yellow-surface disabled:opacity-40"
          >
            <AppIcon name={retrying ? 'progress_activity' : 'refresh'} className="h-3.5 w-3.5" />
            <span>{retrying ? 'Mengirim...' : 'Coba Ulang'}</span>
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-muted pt-gutter-sm">
        <span className="font-body text-body-md text-on-surface-variant">
          {summary.correctCount} dari {summary.total} benar · Akurasi {summary.accuracyPercent}%
        </span>
        <div className="flex items-center gap-gutter-sm">
          {isGenqupa ? (
            <span
              className={`ink-border inline-flex items-center gap-1 rounded-full px-gutter-sm py-0.5 font-label text-label-md ${
                status === 'synced'
                  ? 'bg-mint-surface text-on-mint-surface'
                  : status === 'failed'
                    ? 'bg-pink-surface text-error'
                    : 'bg-yellow-surface text-on-surface'
              }`}
            >
              <AppIcon
                name={
                  status === 'synced'
                    ? 'check_circle'
                    : status === 'failed'
                      ? 'error'
                      : status === 'syncing'
                        ? 'progress_activity'
                        : 'cloud_off'
                }
                className="h-3.5 w-3.5"
              />
              <span>
                {status === 'synced'
                  ? 'Tersinkron'
                  : status === 'failed'
                    ? 'Gagal Sinkron'
                    : status === 'syncing'
                      ? 'Menyinkronkan...'
                      : 'Menunggu Online'}
              </span>
            </span>
          ) : null}
          <span className="font-label text-label-md text-on-surface-variant">
            {formatDateId(session.finishedAt ?? session.startedAt)}
          </span>
        </div>
      </div>
    </Link>
  );
}
