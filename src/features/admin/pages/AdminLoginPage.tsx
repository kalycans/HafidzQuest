import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { Button, LinkButton } from '../../../components/Button';
import { BrandMark } from '../../../components/Lantern';
import { StackedCard } from '../../../components/StackedCard';
import { Notice } from '../../../components/States';
import { isSupabaseConfigured } from '../../../services/supabase/client';
import {
  getCurrentStaffProfile,
  sendStaffPasswordReset,
  signInStaff,
} from '../../../services/supabase/auth';

/**
 * H-09 Login Admin & Pembimbing.
 * Mendukung Superadmin (superadmin@genqupa.com) dan Guru (<username>@guru.genqupa.com)
 * melalui Supabase Auth, lalu mengarahkan ke dashboard sesuai role.
 */
export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    void getCurrentStaffProfile().then((staff) => {
      if (cancelled || !staff) return;
      navigate(staff.role === 'superadmin' ? '/admin/superadmin' : '/admin/guru', {
        replace: true,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isSupabaseConfigured || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    setResetMessage(null);
    try {
      const profile = await signInStaff(email, password);
      navigate(profile.role === 'superadmin' ? '/admin/superadmin' : '/admin/guru', {
        replace: true,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke akun pembimbing.');
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!isSupabaseConfigured) return;
    setErrorMsg(null);
    setResetMessage(null);
    try {
      await sendStaffPasswordReset(email);
      setResetMessage('Tautan reset kata sandi telah dikirim ke email tersebut.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim email reset.');
    }
  };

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
            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-xl">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg text-on-surface">
                  Login Admin &amp; Guru
                </h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  Masuk sebagai Superadmin atau Guru untuk memantau progres dan mengelola santri
                  GenQuPa.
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
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="nama@guru.genqupa.com"
                    autoComplete="email"
                    disabled={!isSupabaseConfigured || submitting}
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-gutter-lg font-body text-body-lg text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-password"
                    className="font-label text-label-md text-on-surface"
                  >
                    Kata sandi
                  </label>
                  {isSupabaseConfigured ? (
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      className="font-label text-label-md text-on-surface-variant underline underline-offset-4 hover:text-on-surface"
                    >
                      Lupa kata sandi?
                    </button>
                  ) : null}
                </div>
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
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Masukkan kata sandi"
                    autoComplete="current-password"
                    disabled={!isSupabaseConfigured || submitting}
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-10 font-body text-body-lg text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={!isSupabaseConfigured || submitting}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-3 inline-flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg ? (
                <p
                  role="alert"
                  className="ink-border rounded-card bg-yellow-surface px-gutter-md py-gutter-sm font-body text-body-md text-error"
                >
                  {errorMsg}
                </p>
              ) : null}

              {resetMessage ? (
                <p
                  role="status"
                  className="ink-border rounded-card bg-mint-surface px-gutter-md py-gutter-sm font-body text-body-md text-on-mint-surface"
                >
                  {resetMessage}
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={!isSupabaseConfigured || submitting || !email.trim() || !password}
                icon="login"
              >
                {submitting ? 'Memeriksa...' : 'Masuk'}
              </Button>
            </form>
          </StackedCard>

          {!isSupabaseConfigured ? (
            <div id="admin-pending">
              <Notice icon="cloud_off" title="Belum tersambung ke Supabase" tone="yellow">
                <p>
                  Panel admin memerlukan konfigurasi Supabase pada environment aplikasi agar email
                  dan kata sandi dapat diverifikasi.
                </p>
              </Notice>
            </div>
          ) : null}

          <LinkButton to="/" variant="secondary" icon="arrow_back">
            Kembali ke beranda
          </LinkButton>
        </main>
      </div>
    </PageShell>
  );
}
