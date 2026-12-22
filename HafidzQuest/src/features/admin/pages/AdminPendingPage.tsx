import { PageBody, PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { LinkButton } from '../../../components/Button';
import { StackedCard } from '../../../components/StackedCard';

/**
 * H-10 s.d. H-12 (Dashboard, Detail Santri, Kelola Santri) belum tersedia karena
 * memerlukan backend Supabase. Halaman ini menjelaskan keadaan itu tanpa data palsu.
 */
export function AdminPendingPage() {
  return (
    <PageShell>
      <PageBody>
        <BackHeader
          to="/admin"
          eyebrow="Panel Admin"
          title="Dashboard Admin"
          backLabel="Kembali ke login admin"
        />

        <StackedCard
          offset="primary"
          className="flex flex-col items-center gap-gutter-md bg-surface p-gutter-xl text-center"
        >
          <div className="ink-border inline-flex h-16 w-16 items-center justify-center rounded-full bg-yellow-surface">
            <span
              className="material-symbols-outlined text-[32px] leading-none text-on-surface"
              aria-hidden="true"
            >
              lock
            </span>
          </div>
          <h2 className="font-headline text-headline-md text-on-surface">
            Halaman admin belum tersedia
          </h2>
          <p className="max-w-sm text-pretty font-body text-body-md text-on-surface-variant">
            Dashboard, detail santri, dan kelola akun memerlukan backend Supabase yang belum
            dikonfigurasi pada versi ini.
          </p>
          <div className="w-full pt-gutter-xs">
            <LinkButton to="/admin" variant="secondary" icon="login">
              Ke Login Admin
            </LinkButton>
          </div>
        </StackedCard>

        <LinkButton to="/" variant="tertiary" icon="home">
          Kembali ke beranda
        </LinkButton>
      </PageBody>
    </PageShell>
  );
}
