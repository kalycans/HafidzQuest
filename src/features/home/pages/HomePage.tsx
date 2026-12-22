import { useCallback, useEffect, useState } from 'react';
import { PageBody, PageShell } from '../../../app/PageShell';
import { AyahText } from '../../../components/AyahText';
import { BottomNav } from '../../../components/BottomNav';
import { LinkButton, Button } from '../../../components/Button';
import { GenqupaCtaModal } from '../../../components/GenqupaCtaModal';
import { BrandMark, LitLantern } from '../../../components/Lantern';
import { useProfile } from '../../../components/ProfileContext';
import { StackedCard } from '../../../components/StackedCard';
import { LoadingState } from '../../../components/States';
import { useOnlineStatus } from '../../../components/useOnlineStatus';
import { getStudentDisplayName, initialOf, modeLabel, selectionShort } from '../../../lib/quizLabels';
import {
  UMUM_DAILY_QUOTA,
  findInProgressSession,
  getUmumRemainingQuota,
} from '../../../services/db/repository';
import type { QuizSession } from '../../../types/quiz';
import { computeLantern, toLocalDateString } from '../../quiz/logic/lantern';
import { isValidSelection } from '../../quiz/logic/range';

/** H-03 Beranda: sapaan, lentera harian, lanjutkan sesi, dan mulai cepat. */
export function HomePage() {
  const { profile, ready } = useProfile();
  const online = useOnlineStatus();
  const profileId = profile?.id;
  const lastPlayedAt = profile?.lastPlayedAt;

  const [inProgress, setInProgress] = useState<QuizSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [ctaOpen, setCtaOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!profileId) {
      setInProgress(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    void findInProgressSession(profileId)
      .then((found) => {
        if (cancelled) return;
        setInProgress(found ?? null);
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
  }, [ready, profileId, lastPlayedAt, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (!profile) {
    return (
      <PageShell>
        <div className="flex flex-1 flex-col justify-center px-page-margin py-gutter-xl">
          <LoadingState label="Menyiapkan profil..." />
        </div>
      </PageShell>
    );
  }

  const today = toLocalDateString(new Date());
  const isUmum = profile.type === 'umum';
  const displayName = getStudentDisplayName(profile);
  const remainingQuota = getUmumRemainingQuota(profile, today);
  const lantern = computeLantern(profile.activeDates, today);
  const lanternTitle =
    lantern.streakDays > 0 ? `Lentera Harian · ${lantern.streakDays} Hari` : 'Lentera Harian';
  const lanternCopy = lantern.litToday
    ? 'MasyaAllah, tetap semangat menjaga hafalanmu hari ini.'
    : lantern.streakDays > 0
      ? 'Selesaikan satu sesi kuis hari ini agar lentera harianmu menyala kembali.'
      : 'Selesaikan satu sesi kuis hari ini untuk menyalakan lentera pertamamu.';

  const canQuickStart = Boolean(
    profile.lastMode && profile.lastSelection && isValidSelection(profile.lastSelection),
  );

  return (
    <PageShell>
      <PageBody>
        {/* Sapaan dan avatar inisial */}
        <header className="flex items-center justify-between gap-gutter-md">
          <div className="flex min-w-0 flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">HafidzQuest</span>
            <h1 className="break-words text-balance font-headline text-headline-lg text-on-surface">
              Assalamu&apos;alaikum, {displayName}
            </h1>
          </div>
          <div
            className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-mint-surface"
            aria-hidden="true"
          >
            <span className="font-headline text-headline-md text-on-mint-surface">
              {initialOf(displayName)}
            </span>
          </div>
        </header>

        {!online ? (
          <p
            role="status"
            className="ink-border flex items-start gap-gutter-sm rounded-card bg-yellow-surface px-gutter-md py-gutter-sm font-body text-body-md text-on-yellow-surface"
          >
            <span className="material-symbols-outlined text-[20px] leading-none" aria-hidden="true">
              cloud_off
            </span>
            <span>
              Kamu sedang offline. Materi yang sudah tersimpan di perangkat tetap bisa dimainkan.
            </span>
          </p>
        ) : null}

        {/* Status lentera harian */}
        <section aria-label="Status lentera harian">
          <StackedCard
            offset="highlight"
            className="flex items-center gap-gutter-lg bg-surface p-gutter-xl"
          >
            <div className="ink-border inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-yellow-surface">
              {lantern.litToday ? <LitLantern size={34} /> : <BrandMark size={34} />}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
              <div>
                <span
                  className={`ink-border inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-label text-label-md ${
                    lantern.litToday
                      ? 'bg-highlight text-on-highlight'
                      : 'bg-surface-subtle text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px] leading-none" aria-hidden="true">
                    {lantern.litToday ? 'lightbulb' : 'wb_twilight'}
                  </span>
                  {lantern.litToday ? 'Menyala hari ini' : 'Belum menyala hari ini'}
                </span>
              </div>
              <h2 className="font-title text-title-md text-on-surface">{lanternTitle}</h2>
              <p className="text-pretty font-body text-body-md text-on-surface-variant">{lanternCopy}</p>
            </div>
          </StackedCard>
        </section>

        {/* Muat sesi berjalan */}
        {loading ? (
          <LoadingState label="Memeriksa sesi yang belum selesai..." />
        ) : loadError ? (
          <div
            role="alert"
            className="ink-border flex flex-col gap-gutter-sm rounded-card bg-pink-surface p-gutter-lg"
          >
            <p className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-[20px] leading-none text-error" aria-hidden="true">
                error
              </span>
              <span>Sesi yang belum selesai belum bisa diperiksa di perangkat ini.</span>
            </p>
            <button
              type="button"
              onClick={retry}
              className="press ink-border ink-stack-shadow-sm inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-surface px-gutter-lg py-gutter-sm font-label text-label-lg text-on-surface"
            >
              <span className="material-symbols-outlined text-[20px] leading-none" aria-hidden="true">
                refresh
              </span>
              <span>Coba lagi</span>
            </button>
          </div>
        ) : inProgress ? (
          <ContinueSessionCard session={inProgress} />
        ) : null}

        {/* Mulai lagi (pengaturan terakhir) dan pilih mode */}
        <section aria-label="Mulai latihan" className="flex flex-col gap-gutter-sm">
          {isUmum && remainingQuota <= 0 ? (
            <StackedCard offset="highlight" className="flex flex-col gap-gutter-sm bg-yellow-surface p-gutter-lg">
              <p className="font-title text-title-md text-on-yellow-surface">
                Kuota Santri Umum hari ini ({UMUM_DAILY_QUOTA} soal) sudah habis
              </p>
              <p className="font-body text-body-md text-on-surface-variant">
                Gabung menjadi Santri GenQuPa untuk akses penuh Juz 1–30 tanpa batas harian!
              </p>
              <Button type="button" variant="primary" icon="school" onClick={() => setCtaOpen(true)}>
                Gabung Santri GenQuPa
              </Button>
            </StackedCard>
          ) : canQuickStart ? (
            <>
              <LinkButton
                to="/main/baru"
                variant={inProgress ? 'secondary' : 'primary'}
                icon="replay"
              >
                Mulai lagi
              </LinkButton>
              <p className="text-center font-body text-body-md text-on-surface-variant">
                Langsung pakai pengaturan terakhir:{' '}
                <strong className="font-label text-label-md text-on-surface">
                  {modeLabel(profile.lastMode)} · {selectionShort(profile.lastSelection!)}
                </strong>
              </p>
              <LinkButton
                to="/mode"
                variant={inProgress ? 'tertiary' : 'secondary'}
                icon="grid_view"
              >
                Pilih mode kuis
              </LinkButton>
            </>
          ) : (
            <LinkButton to="/mode" variant="primary" icon="grid_view">
              Pilih mode kuis
            </LinkButton>
          )}
        </section>
      </PageBody>
      <BottomNav />
      <GenqupaCtaModal
        open={ctaOpen}
        reason="quota_exhausted"
        onClose={() => setCtaOpen(false)}
      />
    </PageShell>
  );
}

function ContinueSessionCard({ session }: { session: QuizSession }) {
  const question = session.questions[session.currentIndex];
  const position = session.currentIndex + 1;
  const total = session.questions.length;

  return (
    <section aria-label="Lanjutkan sesi">
      <StackedCard offset="primary" className="flex flex-col gap-gutter-md bg-mint-surface p-gutter-xl">
        <header className="flex items-start justify-between gap-gutter-md">
          <div className="flex min-w-0 flex-col">
            <h2 className="font-headline text-headline-md text-on-mint-surface">Lanjutkan sesi</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {modeLabel(session.mode)} · Soal {position} dari {total}
            </p>
          </div>
          <span className="ink-border shrink-0 rounded-full bg-surface px-gutter-md py-gutter-xs font-label text-label-md tabular-nums text-on-surface">
            {position}/{total}
          </span>
        </header>

        {question ? (
          <div className="ink-border flex flex-col items-center gap-gutter-sm rounded-card bg-surface p-gutter-lg text-center">
            {question.prompt.map((ayah, index) => (
              <AyahText
                key={`${ayah.s}:${ayah.a}:${index}`}
                arab={ayah.arab}
                glyph={ayah.glyph}
                className="ayah w-full break-words text-center"
              />
            ))}
          </div>
        ) : null}

        <footer>
          <LinkButton to={`/main/${session.id}`} variant="primary" icon="play_arrow">
            Lanjutkan sesi
          </LinkButton>
        </footer>
      </StackedCard>
    </section>
  );
}
