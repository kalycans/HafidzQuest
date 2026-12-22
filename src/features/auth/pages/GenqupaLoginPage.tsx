import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { Button } from '../../../components/Button';
import { useProfile } from '../../../components/ProfileContext';
import { StackedCard } from '../../../components/StackedCard';
import { Notice } from '../../../components/States';
import { getOrCreateGuestProfile, upsertGenqupaProfile } from '../../../services/db/repository';
import { isSupabaseConfigured } from '../../../services/supabase/client';
import { loginSantriByPin } from '../../../services/supabase/studentRpc';

/**
 * H-02 Login Santri GenQuPa.
 * Memverifikasi NIS/Nama + PIN 6 digit (disimpan sebagai string agar leading zero aman)
 * melalui RPC Supabase `login_santri_hafidzquest`.
 */
export function GenqupaLoginPage() {
  const navigate = useNavigate();
  const { activateProfile } = useProfile();

  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canSubmit = isSupabaseConfigured && identifier.trim().length > 0 && !submitting;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isSupabaseConfigured || submitting) return;
    if (!/^[0-9]{6}$/.test(pin)) {
      setErrorMsg('PIN harus tepat 6 digit angka.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const identity = await loginSantriByPin(identifier, pin);
      const localProfile = await upsertGenqupaProfile(identity, pin);
      activateProfile(localProfile);
      navigate('/beranda', { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'NIS/Nama atau PIN tidak cocok. Pastikan PIN sesuai kartu anak di Dashboard Orang Tua qlms.genqupa.com.',
      );
      setSubmitting(false);
    }
  };

  const handleGuestFallback = async () => {
    const guest = await getOrCreateGuestProfile();
    activateProfile(guest);
    navigate('/beranda');
  };

  return (
    <PageShell>
      <div className="flex flex-1 flex-col gap-gutter-xl px-page-margin py-gutter-xl">
        <BackHeader
          to="/"
          eyebrow="HafidzQuest"
          title="Login Santri GenQuPa"
          backLabel="Kembali ke beranda awal"
        />

        <main className="flex flex-1 flex-col gap-gutter-xl">
          <StackedCard
            offset="primary"
            className="flex flex-col gap-gutter-xl bg-mint-surface p-gutter-xl"
          >
            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-xl">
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
                    Masukkan NIS atau Nama, lalu 6 digit PIN dari kartu anak di qlms.genqupa.com.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="genqupa-identifier"
                  className="font-label text-label-md text-on-mint-surface"
                >
                  NIS atau Nama
                </label>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined pointer-events-none absolute left-4 text-[22px] leading-none text-on-surface-variant"
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <input
                    id="genqupa-identifier"
                    type="text"
                    name="identifier"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder="Contoh: 00099 atau Fathan"
                    autoComplete="username"
                    disabled={!isSupabaseConfigured || submitting}
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-gutter-lg font-body text-body-lg text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="genqupa-pin"
                  className="font-label text-label-md text-on-mint-surface"
                >
                  PIN 6 Digit
                </label>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined pointer-events-none absolute left-4 text-[22px] leading-none text-on-surface-variant"
                    aria-hidden="true"
                  >
                    pin
                  </span>
                  <input
                    id="genqupa-pin"
                    type={showPin ? 'text' : 'password'}
                    name="pin"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Masukkan 6 digit PIN"
                    autoComplete="current-password"
                    disabled={!isSupabaseConfigured || submitting}
                    className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-10 font-mono text-body-lg tracking-widest text-on-surface placeholder:font-body placeholder:tracking-normal placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-on-surface-variant"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    disabled={!isSupabaseConfigured || submitting}
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                    className="absolute right-3 inline-flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {showPin ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  PIN terdiri dari 6 angka rahasia (termasuk angka 0 di depan bila ada).
                </p>
              </div>

              {errorMsg ? (
                <p
                  role="alert"
                  className="ink-border rounded-card bg-yellow-surface px-gutter-md py-gutter-sm font-body text-body-md text-error"
                >
                  {errorMsg}
                </p>
              ) : null}

              <Button type="submit" disabled={!canSubmit} icon="login">
                {submitting ? 'Memeriksa...' : 'Masuk'}
              </Button>
            </form>
          </StackedCard>

          {!isSupabaseConfigured ? (
            <div id="genqupa-pending">
              <Notice icon="cloud_off" title="Belum tersambung ke Supabase" tone="yellow">
                <p>
                  Konfigurasi Supabase belum diisi di environment aplikasi, sehingga NIS/Nama dan
                  PIN belum bisa diverifikasi.
                </p>
                <div className="pt-gutter-md">
                  <Button
                    type="button"
                    variant="secondary"
                    icon="explore"
                    onClick={handleGuestFallback}
                  >
                    Main sebagai Santri Umum
                  </Button>
                </div>
              </Notice>
            </div>
          ) : null}
        </main>

        <footer className="pb-gutter-sm text-center">
          <p className="font-body text-body-md text-on-surface-variant">
            Lupa PIN? Cek kartu anak di Dashboard Orang Tua qlms.genqupa.com atau hubungi
            pembimbing.
          </p>
        </footer>
      </div>
    </PageShell>
  );
}
