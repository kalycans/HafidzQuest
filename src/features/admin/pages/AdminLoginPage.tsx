import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { Button, LinkButton } from '../../../components/Button';
import { BrandMark } from '../../../components/Lantern';
import { StackedCard } from '../../../components/StackedCard';
import { Notice } from '../../../components/States';
import { useOnlineStatus } from '../../../components/useOnlineStatus';
import {
  AuthServiceError,
  getCurrentAdmin,
  loginAdmin,
} from '../../../services/supabase/auth';
import { isSupabaseConfigured } from '../../../services/supabase/config';

function formatWaitDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins > 0 && secs > 0) return `${mins} menit ${secs} detik`;
  if (mins > 0) return `${mins} menit`;
  return `${secs} detik`;
}

/** H-09 Login Admin: autentikasi email + kata sandi melalui Edge Function auth-login. */
export function AdminLoginPage() {
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number | undefined>(undefined);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    void getCurrentAdmin().then((admin) => {
      if (!cancelled && admin) {
        navigate('/admin/dashboard', { replace: true });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [configured, navigate]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!configured || submitting || lockoutSeconds > 0) return;

    if (!online) {
      setErrorMessage('Tidak ada koneksi internet. Sambungkan perangkat untuk masuk.');
      setRemainingAttempts(undefined);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setRemainingAttempts(undefined);

    try {
      await loginAdmin(email, password);
      navigate('/admin/dashboard', { replace: true });
    } catch (error) {
      if (error instanceof AuthServiceError) {
        if (error.code === 'rate_limited') {
          setLockoutSeconds(error.retryAfterSeconds ?? 300);
        }
        setErrorMessage(error.message);
        setRemainingAttempts(error.remainingAttempts);
      } else {
        setErrorMessage('Gagal masuk saat ini. Coba beberapa saat lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = configured && online && !submitting && lockoutSeconds === 0;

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
              aria-describedby={!configured ? 'admin-pending' : undefined}
              onSubmit={(event) => void handleSubmit(event)}
              noValidate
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
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="admin@contoh.id"
                    autoComplete="email"
                    disabled={!configured || submitting}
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
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Masukkan kata sandi"
                    autoComplete="current-password"
                    disabled={!configured || submitting}
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-12 font-body text-body-lg text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={!configured || submitting}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface disabled:opacity-40"
                  >
                    <span className="material-symbols-outlined text-[22px] leading-none" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  Lupa kata sandi? Atur ulang melalui dashboard Supabase.
                </p>
              </div>

              {errorMessage || lockoutSeconds > 0 ? (
                <div
                  role="alert"
                  className="ink-error-border flex items-start gap-gutter-sm rounded-field bg-pink-surface px-gutter-md py-gutter-sm"
                >
                  <span
                    className="material-symbols-outlined shrink-0 text-[20px] leading-none text-error"
                    aria-hidden="true"
                  >
                    error
                  </span>
                  <div className="flex min-w-0 flex-col gap-gutter-xs font-body text-body-md text-error">
                    <p>
                      {lockoutSeconds > 0
                        ? `Terlalu banyak percobaan gagal. Coba lagi dalam ${formatWaitDuration(lockoutSeconds)}.`
                        : errorMessage}
                    </p>
                    {lockoutSeconds === 0 &&
                    typeof remainingAttempts === 'number' &&
                    remainingAttempts > 0 ? (
                      <p className="text-on-surface-variant">
                        Sisa percobaan: {remainingAttempts} kali.
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <Button type="submit" disabled={!canSubmit} icon="login">
                {submitting
                  ? 'Memeriksa...'
                  : lockoutSeconds > 0
                    ? `Tunggu ${formatWaitDuration(lockoutSeconds)}`
                    : 'Masuk'}
              </Button>
            </form>
          </StackedCard>

          {!configured ? (
            <div id="admin-pending">
              <Notice icon="cloud_off" title="Login admin belum tersambung" tone="yellow">
                <p>
                  Panel admin memerlukan konfigurasi proyek Supabase di berkas lingkungan (.env)
                  yang belum diisi.
                </p>
              </Notice>
            </div>
          ) : !online ? (
            <Notice icon="wifi_off" title="Perangkat sedang offline" tone="yellow">
              <p>Sambungkan perangkat ke internet untuk masuk ke Panel Admin.</p>
            </Notice>
          ) : null}

          <LinkButton to="/" variant="secondary" icon="arrow_back">
            Kembali ke beranda
          </LinkButton>
        </main>
      </div>
    </PageShell>
  );
}
