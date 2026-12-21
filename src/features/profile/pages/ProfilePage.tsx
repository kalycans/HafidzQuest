import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { BottomNav } from '../../../components/BottomNav';
import { Button } from '../../../components/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { useProfile } from '../../../components/ProfileContext';
import { StackedCard } from '../../../components/StackedCard';
import { LoadingState } from '../../../components/States';
import { useOnlineStatus } from '../../../components/useOnlineStatus';
import { formatDateId, initialOf } from '../../../lib/quizLabels';
import { deleteProfileCascade, listOutbox } from '../../../services/db/repository';
import { signOutSupabase } from '../../../services/supabase/auth';
import { isSupabaseConfigured } from '../../../services/supabase/config';
import { flushOutbox, triggerSync } from '../../../services/sync';
import type { OutboxItem } from '../../../types/quiz';

interface SyncSummary {
  pendingCount: number;
  blockedInactive: boolean;
}

/** H-08 Profil: identitas santri, status sinkronisasi, keluar profil, dan hapus profil umum (FR-03, FR-29, AC-18). */
export function ProfilePage() {
  const navigate = useNavigate();
  const { profile, clearActiveProfile } = useProfile();
  const online = useOnlineStatus();
  const configured = isSupabaseConfigured();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [syncSummary, setSyncSummary] = useState<SyncSummary>({
    pendingCount: 0,
    blockedInactive: false,
  });

  const profileId = profile?.id;

  const refreshOutboxStatus = useCallback(async () => {
    if (!profileId) return;
    const all = await listOutbox();
    const mine = all.filter((item: OutboxItem) => item.profileId === profileId);
    setSyncSummary({
      pendingCount: mine.filter((item) => !item.blockedReason).length,
      blockedInactive: mine.some((item) => item.blockedReason === 'inactive_account'),
    });
  }, [profileId]);

  useEffect(() => {
    void refreshOutboxStatus();
  }, [refreshOutboxStatus, online]);

  if (!profile) {
    return (
      <PageShell>
        <div className="flex flex-1 flex-col justify-center px-page-margin py-gutter-xl">
          <LoadingState label="Menyiapkan profil..." />
        </div>
        <BottomNav />
      </PageShell>
    );
  }

  const isGenqupa = profile.type === 'genqupa';

  const handleManualSync = async () => {
    if (!configured || !online || syncingNow) return;
    setSyncingNow(true);
    try {
      await flushOutbox();
    } finally {
      await refreshOutboxStatus();
      setSyncingNow(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      if (isGenqupa) {
        if (configured && online) {
          await Promise.race([
            flushOutbox(),
            new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
          ]);
        }
        await signOutSupabase();
      }
    } finally {
      clearActiveProfile();
      navigate('/', { replace: true });
    }
  };

  const handleDelete = async () => {
    if (deleting || isGenqupa) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProfileCascade(profile.id);
      clearActiveProfile();
      triggerSync();
      navigate('/', { replace: true });
    } catch {
      setDeleteError('Profil belum berhasil dihapus. Periksa penyimpanan perangkat lalu coba lagi.');
      setDeleting(false);
    }
  };

  const closeDialog = () => {
    if (deleting) return;
    setConfirmOpen(false);
    setDeleteError(null);
  };

  return (
    <PageShell>
      <PageBody className="pb-gutter-xl">
        <header>
          <span className="font-label text-label-md text-on-surface-variant">HafidzQuest</span>
          <h1 className="font-headline text-headline-lg text-on-surface">Profil</h1>
        </header>

        <section aria-label="Informasi profil">
          <StackedCard
            offset={isGenqupa ? 'primary' : 'accent'}
            className="flex flex-col items-center gap-gutter-md bg-surface p-gutter-xl text-center"
          >
            <div
              className={`ink-border inline-flex h-20 w-20 items-center justify-center rounded-full ${
                isGenqupa ? 'bg-mint-surface' : 'bg-yellow-surface'
              }`}
              aria-hidden="true"
            >
              <span
                className={`font-display text-display-lg-mobile ${
                  isGenqupa ? 'text-on-mint-surface' : 'text-on-yellow-surface'
                }`}
              >
                {initialOf(profile.username)}
              </span>
            </div>
            <div className="flex max-w-full flex-col items-center gap-gutter-xs">
              <h2 className="break-words text-balance font-headline text-headline-lg text-on-surface">
                {profile.username}
              </h2>
              <span
                className={`ink-border rounded-full px-gutter-md py-gutter-xs font-label text-label-md ${
                  isGenqupa
                    ? 'bg-highlight text-on-highlight'
                    : 'bg-mint-surface text-on-mint-surface'
                }`}
              >
                {isGenqupa ? 'Santri Genqupa' : 'Santri Umum'}
              </span>
            </div>

            {isGenqupa ? (
              <div className="ink-border flex w-full items-center justify-between gap-gutter-md rounded-field bg-mint-surface p-gutter-md">
                <span className="font-body text-body-md text-on-surface-variant">Nama pengguna</span>
                <span className="truncate font-title text-title-md text-on-mint-surface">
                  {profile.username}
                </span>
              </div>
            ) : null}

            <p className="text-pretty font-body text-body-md text-on-surface-variant">
              Data latihan dan hasil kuismu tersimpan di perangkat ini dan dapat dilihat oleh admin.
            </p>
            <p className="flex flex-wrap items-center justify-center gap-gutter-xs font-label text-label-md text-on-surface-variant">
              <span>Bergabung {formatDateId(profile.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{profile.activeDates.length} hari aktif</span>
            </p>

            {/* Indikator status sinkronisasi yang jujur */}
            <div
              className={`ink-border flex w-full items-center justify-between gap-gutter-sm rounded-field px-gutter-md py-gutter-sm text-left ${
                syncSummary.blockedInactive
                  ? 'bg-pink-surface text-on-pink-surface'
                  : !configured || syncSummary.pendingCount > 0
                    ? 'bg-yellow-surface text-on-yellow-surface'
                    : 'bg-mint-surface text-on-mint-surface'
              }`}
            >
              <div className="flex min-w-0 items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined shrink-0 text-[20px] leading-none"
                  aria-hidden="true"
                >
                  {syncSummary.blockedInactive
                    ? 'block'
                    : !configured
                      ? 'cloud_off'
                      : syncSummary.pendingCount > 0
                        ? online
                          ? 'cloud_upload'
                          : 'wifi_off'
                        : 'cloud_done'}
                </span>
                <span className="font-body text-body-md">
                  {syncSummary.blockedInactive
                    ? 'Akun ini dinonaktifkan oleh admin.'
                    : !configured
                      ? 'Tersimpan di perangkat (server belum tersambung).'
                      : syncSummary.pendingCount > 0
                        ? online
                          ? `${syncSummary.pendingCount} data menunggu dikirim ke server.`
                          : `Menunggu internet · ${syncSummary.pendingCount} data belum terkirim.`
                        : 'Semua hasil latihan sudah tersinkron.'}
                </span>
              </div>
              {configured &&
              online &&
              syncSummary.pendingCount > 0 &&
              !syncSummary.blockedInactive ? (
                <button
                  type="button"
                  onClick={() => void handleManualSync()}
                  disabled={syncingNow}
                  className="press ink-border shrink-0 rounded-full bg-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-surface disabled:opacity-40"
                >
                  {syncingNow ? 'Mengirim...' : 'Kirim'}
                </button>
              ) : null}
            </div>
          </StackedCard>
        </section>

        <section aria-label="Aksi profil" className="flex flex-col gap-gutter-md">
          <Button
            variant={isGenqupa ? 'danger' : 'secondary'}
            icon="logout"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
          >
            {loggingOut ? 'Keluar...' : isGenqupa ? 'Keluar' : 'Keluar profil'}
          </Button>

          {!isGenqupa ? (
            <Button
              variant="danger"
              icon="delete"
              onClick={() => {
                setDeleteError(null);
                setConfirmOpen(true);
              }}
            >
              Hapus profil
            </Button>
          ) : null}

          <p className="text-center text-pretty font-body text-body-md text-on-surface-variant">
            {isGenqupa
              ? 'Keluar akan mengakhiri sesi di perangkat ini. Kamu bisa masuk lagi nanti dengan nama pengguna dan PIN.'
              : 'Keluar profil tidak menghapus data dan kamu bisa melanjutkannya lagi dari halaman Santri Umum. Hapus profil menghapus semua data dari perangkat ini dan server.'}
          </p>
        </section>
      </PageBody>
      <BottomNav />

      {!isGenqupa ? (
        <ConfirmDialog
          open={confirmOpen}
          title="Hapus profil ini?"
          description="Semua data latihan, lentera harian, dan riwayat skor pada profil ini akan dihapus dan tidak dapat dikembalikan."
          confirmLabel="Hapus"
          cancelLabel="Batal"
          busy={deleting}
          error={deleteError}
          onConfirm={() => void handleDelete()}
          onCancel={closeDialog}
        />
      ) : null}
    </PageShell>
  );
}
