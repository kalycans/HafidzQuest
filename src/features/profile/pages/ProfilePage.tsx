import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { BottomNav } from '../../../components/BottomNav';
import { Button } from '../../../components/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { useProfile } from '../../../components/ProfileContext';
import { StackedCard } from '../../../components/StackedCard';
import { LoadingState } from '../../../components/States';
import { formatDateId, getStudentDisplayName, initialOf } from '../../../lib/quizLabels';
import { deleteProfileCascade } from '../../../services/db/repository';

/** H-08 Profil: identitas santri, keluar profil, dan hapus profil beserta datanya (FR-03, FR-29). */
export function ProfilePage() {
  const navigate = useNavigate();
  const { profile, clearActiveProfile } = useProfile();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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

  const handleLogout = () => {
    clearActiveProfile();
    navigate('/', { replace: true });
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProfileCascade(profile.id);
      clearActiveProfile();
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
            offset="accent"
            className="flex flex-col items-center gap-gutter-md bg-surface p-gutter-xl text-center"
          >
            <div
              className="ink-border inline-flex h-20 w-20 items-center justify-center rounded-full bg-yellow-surface"
              aria-hidden="true"
            >
              <span className="font-display text-display-lg-mobile text-on-yellow-surface">
                {initialOf(getStudentDisplayName(profile))}
              </span>
            </div>
            <div className="flex max-w-full flex-col items-center gap-gutter-xs">
              <h2 className="break-words text-balance font-headline text-headline-lg text-on-surface">
                {getStudentDisplayName(profile)}
              </h2>
              {profile.type === 'genqupa' && profile.fullName && profile.fullName !== getStudentDisplayName(profile) ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  {profile.fullName}
                  {profile.className ? ` · ${profile.className}` : ''}
                </p>
              ) : null}
              <span className="ink-border rounded-full bg-mint-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-mint-surface">
                {profile.type === 'genqupa' ? 'Santri GenQuPa' : 'Santri Umum'}
              </span>
            </div>
            <p className="text-pretty font-body text-body-md text-on-surface-variant">
              Data latihan dan hasil kuismu tersimpan di perangkat ini dan dapat dilihat oleh admin.
            </p>
            <p className="flex flex-wrap items-center justify-center gap-gutter-xs font-label text-label-md text-on-surface-variant">
              <span>Bergabung {formatDateId(profile.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{profile.activeDates.length} hari aktif</span>
            </p>
          </StackedCard>
        </section>

        <section aria-label="Aksi profil" className="flex flex-col gap-gutter-md">
          <Button variant="secondary" icon="logout" onClick={handleLogout}>
            Keluar profil
          </Button>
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
          <p className="text-center text-pretty font-body text-body-md text-on-surface-variant">
            Keluar profil tidak menghapus data dan kamu bisa melanjutkannya lagi dari halaman
            Santri Umum. Hapus profil menghapus semua data di perangkat ini.
          </p>
        </section>
      </PageBody>
      <BottomNav />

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
    </PageShell>
  );
}
