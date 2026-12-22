import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { BottomNav } from '../../../components/BottomNav';
import { LinkButton } from '../../../components/Button';
import { useProfile } from '../../../components/ProfileContext';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import {
  formatDateId,
  getStudentDisplayName,
  modeIcon,
  modeLabel,
  selectionTitle,
} from '../../../lib/quizLabels';
import { listFinishedSessions } from '../../../services/db/repository';
import type { QuizMode, QuizSession } from '../../../types/quiz';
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

  const [sessions, setSessions] = useState<QuizSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!profileId) {
      setSessions([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    void listFinishedSessions(profileId)
      .then((rows) => {
        if (cancelled) return;
        setSessions(rows);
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
  }, [profileId, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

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
              <HistoryRow key={session.id} session={session} />
            ))}
          </section>
        )}
      </PageBody>
      <BottomNav />
    </PageShell>
  );
}

function HistoryRow({ session }: { session: QuizSession }) {
  const summary = summarizeSession(session);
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
            <span className="material-symbols-outlined text-[24px] leading-none text-on-surface" aria-hidden="true">
              {modeIcon(session.mode)}
            </span>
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
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-muted pt-gutter-sm">
        <span className="font-body text-body-md text-on-surface-variant">
          {summary.correctCount} dari {summary.total} benar · Akurasi {summary.accuracyPercent}%
        </span>
        <span className="font-label text-label-md text-on-surface-variant">
          {formatDateId(session.finishedAt ?? session.startedAt)}
        </span>
      </div>
    </Link>
  );
}
