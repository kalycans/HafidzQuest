import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { Button, LinkButton } from '../../../components/Button';
import { StackedCard } from '../../../components/StackedCard';
import { LoadingState } from '../../../components/States';
import {
  getCurrentAdmin,
  signOutSupabase,
  type AdminLoginResult,
} from '../../../services/supabase/auth';
import { isSupabaseConfigured } from '../../../services/supabase/config';

/**
 * Gerbang sementara untuk `/admin/*` setelah login admin berhasil.
 * H-10 s.d. H-12 (Dashboard, Detail Santri, Kelola Santri) dibangun di Tahap 6.
 */
export function AdminPendingPage() {
  const navigate = useNavigate();
  const configured = isSupabaseConfigured();

  const [checking, setChecking] = useState(configured);
  const [admin, setAdmin] = useState<AdminLoginResult['admin'] | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!configured) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    void getCurrentAdmin()
      .then((found) => {
        if (!cancelled) {
          setAdmin(found);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAdmin(null);
          setChecking(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [configured]);

  if (!configured) {
    return <Navigate to="/admin" replace />;
  }

  if (checking) {
    return (
      <PageShell>
        <div className="flex flex-1 flex-col justify-center px-page-margin py-gutter-xl">
          <LoadingState label="Memeriksa sesi admin..." />
        </div>
      </PageShell>
    );
  }

  if (!admin) {
    return <Navigate to="/admin" replace />;
  }

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOutSupabase();
      navigate('/admin', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <PageShell>
      <PageBody>
        <BackHeader
          to="/"
          eyebrow="Panel Admin"
          title="Dashboard Admin"
          backLabel="Kembali ke beranda"
        />

        <StackedCard
          offset="primary"
          className="flex flex-col items-center gap-gutter-md bg-surface p-gutter-xl text-center"
        >
          <div className="ink-border inline-flex h-16 w-16 items-center justify-center rounded-full bg-mint-surface">
            <span
              className="material-symbols-outlined text-[32px] leading-none text-on-mint-surface"
              aria-hidden="true"
            >
              verified_user
            </span>
          </div>
          <h2 className="font-headline text-headline-md text-on-surface">
            Masuk sebagai {admin.fullName}
          </h2>
          <p className="max-w-sm text-pretty font-body text-body-md text-on-surface-variant">
            Sesi admin Supabase sudah aktif. Halaman Dashboard Progres, Detail Santri, dan Kelola
            Santri Genqupa disiapkan pada tahap berikutnya.
          </p>
          <div className="w-full pt-gutter-xs">
            <Button
              variant="secondary"
              icon="logout"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
            >
              {signingOut ? 'Keluar...' : 'Keluar admin'}
            </Button>
          </div>
        </StackedCard>

        <LinkButton to="/" variant="tertiary" icon="home">
          Kembali ke beranda
        </LinkButton>
      </PageBody>
    </PageShell>
  );
}
