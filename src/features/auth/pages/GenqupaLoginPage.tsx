import { PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { Button, LinkButton } from '../../../components/Button';
import { StackedCard } from '../../../components/StackedCard';
import { Notice } from '../../../components/States';

const PIN_DIGITS = [0, 1, 2, 3, 4, 5] as const;

/**
 * H-02 Login Santri Genqupa.
 * Login username + PIN memerlukan backend Supabase yang belum tersambung, sehingga
 * formulir sengaja dinonaktifkan dan dijelaskan apa adanya (tidak ada login palsu).
 */
export function GenqupaLoginPage() {
  return (
    <PageShell>
      <div className="flex flex-1 flex-col gap-gutter-xl px-page-margin py-gutter-xl">
        <BackHeader
          to="/"
          eyebrow="HafidzQuest"
          title="Login Santri Genqupa"
          backLabel="Kembali ke beranda awal"
        />

        <main className="flex flex-1 flex-col gap-gutter-xl">
          <StackedCard
            offset="primary"
            className="flex flex-col gap-gutter-xl bg-mint-surface p-gutter-xl"
          >
            <form
              aria-describedby="genqupa-pending"
              onSubmit={(event) => event.preventDefault()}
              className="flex flex-col gap-gutter-xl"
            >
              <div className="flex items-start gap-gutter-md">
                <div className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-highlight">
                  <span
                    className="material-symbols-outlined text-[24px] leading-none text-on-highlight"
                    aria-hidden="true"
                  >
                    badge
                  </span>
                </div>
                <div className="flex min-w-0 flex-col gap-gutter-xs">
                  <h2 className="font-title text-title-md text-on-mint-surface">
                    Masuk dengan akun kelas
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Masukkan nama pengguna dan 6 digit PIN dari ustadz/ustadzah.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="genqupa-username"
                  className="font-label text-label-md text-on-mint-surface"
                >
                  Nama pengguna
                </label>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined pointer-events-none absolute left-4 text-[22px] leading-none text-on-surface-variant"
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <input
                    id="genqupa-username"
                    type="text"
                    name="username"
                    placeholder="Contoh: aisyah_01"
                    autoComplete="username"
                    disabled
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-gutter-lg font-body text-body-lg text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                </div>
              </div>

              <fieldset className="flex flex-col gap-gutter-sm">
                <legend className="mb-gutter-xs font-label text-label-md text-on-mint-surface">
                  PIN 6 digit
                </legend>
                <div className="grid grid-cols-6 gap-gutter-sm">
                  {PIN_DIGITS.map((digit) => (
                    <input
                      key={digit}
                      type="password"
                      inputMode="numeric"
                      maxLength={1}
                      disabled
                      aria-label={`Digit PIN ${digit + 1}`}
                      className="ink-border min-h-12 w-full rounded-sm bg-surface py-gutter-md text-center font-headline text-headline-md tabular-nums text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle"
                    />
                  ))}
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  PIN terdiri dari 6 angka rahasia.
                </p>
              </fieldset>

              <Button type="button" disabled icon="login">
                Masuk
              </Button>
            </form>
          </StackedCard>

          <div id="genqupa-pending">
            <Notice icon="cloud_off" title="Belum tersambung" tone="yellow">
              <p>
                Login Santri Genqupa belum tersambung ke Supabase pada versi ini, jadi nama
                pengguna dan PIN belum bisa diverifikasi.
              </p>
              <p className="pt-gutter-sm">
                Sementara itu, kamu tetap bisa bermain sebagai Santri Umum tanpa akun.
              </p>
              <div className="pt-gutter-md">
                <LinkButton to="/mulai" variant="secondary" icon="explore">
                  Main sebagai Santri Umum
                </LinkButton>
              </div>
            </Notice>
          </div>
        </main>

        <footer className="pb-gutter-sm text-center">
          <p className="font-body text-body-md text-on-surface-variant">
            Lupa PIN? Minta bantuan pembimbing atau orang tua.
          </p>
        </footer>
      </div>
    </PageShell>
  );
}
