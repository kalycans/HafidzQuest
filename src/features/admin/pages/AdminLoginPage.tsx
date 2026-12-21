import { PageShell } from '../../../app/PageShell';
import { Button, LinkButton } from '../../../components/Button';
import { BrandMark } from '../../../components/Lantern';
import { StackedCard } from '../../../components/StackedCard';
import { Notice } from '../../../components/States';

/**
 * H-09 Login Admin.
 * Autentikasi admin memerlukan Supabase (email + kata sandi) yang belum dikonfigurasi,
 * jadi formulir sengaja dinonaktifkan dan diberi penjelasan apa adanya.
 */
export function AdminLoginPage() {
  return (
    <PageShell className="justify-center">
      <div className="flex flex-1 flex-col justify-center gap-gutter-xl px-page-margin py-section">
        <header className="flex items-center justify-center gap-gutter-md">
          <div className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-yellow-surface">
            <BrandMark size={26} />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-headline-md text-on-surface">HafidzQuest</span>
            <span className="font-label text-label-md text-on-surface-variant">
              Panel Admin &amp; Pembimbing
            </span>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-md flex-col gap-gutter-xl">
          <StackedCard
            offset="primary"
            className="flex flex-col gap-gutter-xl bg-surface p-gutter-xl min-[400px]:p-section"
          >
            <form
              aria-describedby="admin-pending"
              onSubmit={(event) => event.preventDefault()}
              className="flex flex-col gap-gutter-xl"
            >
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg text-on-surface">Login Admin</h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  Masuk untuk memantau progres muraja'ah dan mengelola akun santri Genqupa.
                </p>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="admin-email" className="font-label text-label-md text-on-surface">
                  Email
                </label>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined pointer-events-none absolute left-4 text-[22px] leading-none text-on-surface-variant"
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  <input
                    id="admin-email"
                    type="email"
                    name="email"
                    placeholder="admin@contoh.id"
                    autoComplete="email"
                    disabled
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-gutter-lg font-body text-body-lg text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-password"
                  className="font-label text-label-md text-on-surface"
                >
                  Kata sandi
                </label>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined pointer-events-none absolute left-4 text-[22px] leading-none text-on-surface-variant"
                    aria-hidden="true"
                  >
                    lock
                  </span>
                  <input
                    id="admin-password"
                    type="password"
                    name="password"
                    placeholder="Masukkan kata sandi"
                    autoComplete="current-password"
                    disabled
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-gutter-lg font-body text-body-lg text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                </div>
              </div>

              <Button type="button" disabled icon="login">
                Masuk
              </Button>
            </form>
          </StackedCard>

          <div id="admin-pending">
            <Notice icon="cloud_off" title="Login admin belum tersambung" tone="yellow">
              <p>
                Panel admin memerlukan proyek Supabase (URL, anon key, dan Edge Function admin)
                yang belum dikonfigurasi. Karena itu email dan kata sandi belum bisa diverifikasi.
              </p>
              <p className="pt-gutter-sm">
                Dashboard, detail santri, dan kelola akun santri Genqupa belum tersedia pada versi
                ini.
              </p>
            </Notice>
          </div>

          <LinkButton to="/" variant="secondary" icon="arrow_back">
            Kembali ke beranda
          </LinkButton>
        </main>
      </div>
    </PageShell>
  );
}
