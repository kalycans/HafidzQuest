import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { Button, LinkButton } from '../../../components/Button';
import { useProfile } from '../../../components/ProfileContext';
import { StackedCard } from '../../../components/StackedCard';
import { Notice } from '../../../components/States';
import { useOnlineStatus } from '../../../components/useOnlineStatus';
import { upsertGenqupaProfileFromServer } from '../../../services/db/repository';
import {
  AuthServiceError,
  loginGenqupa,
  validateGenqupaUsername,
  type AuthErrorCode,
} from '../../../services/supabase/auth';
import { isSupabaseConfigured } from '../../../services/supabase/config';

const PIN_DIGITS = [0, 1, 2, 3, 4, 5] as const;

interface LoginErrorBanner {
  code: AuthErrorCode;
  message: string;
  remainingAttempts?: number;
}

function formatWaitDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins > 0 && secs > 0) return `${mins} menit ${secs} detik`;
  if (mins > 0) return `${mins} menit`;
  return `${secs} detik`;
}

/** H-02 Login Santri Genqupa: username + PIN 6 digit melalui Edge Function auth-login. */
export function GenqupaLoginPage() {
  const navigate = useNavigate();
  const { activateProfile } = useProfile();
  const online = useOnlineStatus();
  const configured = isSupabaseConfigured();

  const [username, setUsername] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<LoginErrorBanner | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  const pinRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const pinValue = digits.join('');
  const isPinError =
    errorBanner?.code === 'invalid_credentials' ||
    errorBanner?.code === 'rate_limited' ||
    errorBanner?.code === 'validation';

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      setDigits((prev) => {
        const next = [...prev];
        for (let offset = 0; offset < cleaned.length && index + offset < 6; offset++) {
          next[index + offset] = cleaned[offset]!;
        }
        return next;
      });
      const focusTarget = Math.min(5, index + cleaned.length);
      pinRefs.current[focusTarget]?.focus();
      setErrorBanner(null);
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    setErrorBanner(null);
    if (index < 5) {
      pinRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        event.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        event.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
        pinRefs.current[index - 1]?.focus();
      }
      return;
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      pinRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      pinRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitPaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    event.preventDefault();
    const startAt = pasted.length >= 6 ? 0 : index;
    setDigits((prev) => {
      const next = [...prev];
      for (let i = 0; i < pasted.length && startAt + i < 6; i++) {
        next[startAt + i] = pasted[i]!;
      }
      return next;
    });
    setErrorBanner(null);
    const focusTarget = Math.min(5, startAt + pasted.length - 1);
    pinRefs.current[focusTarget]?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!configured || submitting || lockoutSeconds > 0) return;

    if (!online) {
      setErrorBanner({
        code: 'offline',
        message: 'Tidak ada koneksi internet. Sambungkan perangkat untuk masuk.',
      });
      return;
    }

    const check = validateGenqupaUsername(username);
    if (!check.ok) {
      setErrorBanner({ code: 'validation', message: check.message });
      return;
    }

    if (pinValue.length !== 6) {
      setErrorBanner({ code: 'validation', message: 'Lengkapi 6 angka PIN terlebih dahulu.' });
      const firstEmpty = digits.findIndex((d) => !d);
      pinRefs.current[firstEmpty >= 0 ? firstEmpty : 0]?.focus();
      return;
    }

    setSubmitting(true);
    setErrorBanner(null);

    try {
      const result = await loginGenqupa(check.value, pinValue);
      const savedProfile = await upsertGenqupaProfileFromServer({
        id: result.santri.id,
        username: result.santri.username,
        consentAt: result.santri.consentAt,
        createdAt: result.santri.createdAt,
        remoteActiveDates: result.remoteActiveDates,
      });
      activateProfile(savedProfile);
      navigate('/beranda', { replace: true });
    } catch (error) {
      if (error instanceof AuthServiceError) {
        if (error.code === 'rate_limited') {
          setLockoutSeconds(error.retryAfterSeconds ?? 300);
        }
        if (error.code === 'invalid_credentials') {
          setDigits(['', '', '', '', '', '']);
          window.setTimeout(() => pinRefs.current[0]?.focus(), 0);
        }
        setErrorBanner({
          code: error.code,
          message: error.message,
          remainingAttempts: error.remainingAttempts,
        });
      } else {
        setErrorBanner({
          code: 'server',
          message: 'Gagal masuk saat ini. Coba beberapa saat lagi.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const disabledAll = !configured;
  const canSubmit = configured && online && !submitting && lockoutSeconds === 0;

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
              aria-describedby={!configured ? 'genqupa-pending' : undefined}
              onSubmit={(event) => void handleSubmit(event)}
              noValidate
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
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value);
                      if (errorBanner) setErrorBanner(null);
                    }}
                    placeholder="Contoh: aisyah_01"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={disabledAll || submitting}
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
                      ref={(el) => {
                        pinRefs.current[digit] = el;
                      }}
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={digits[digit]}
                      onChange={(event) => handleDigitChange(digit, event.target.value)}
                      onKeyDown={(event) => handleDigitKeyDown(digit, event)}
                      onPaste={(event) => handleDigitPaste(digit, event)}
                      onFocus={(event) => event.currentTarget.select()}
                      disabled={disabledAll || submitting || lockoutSeconds > 0}
                      aria-invalid={isPinError}
                      aria-describedby={errorBanner ? 'genqupa-login-error' : undefined}
                      aria-label={`Digit PIN ${digit + 1}`}
                      className={`min-h-12 w-full rounded-sm py-gutter-md text-center font-headline text-headline-md tabular-nums disabled:cursor-not-allowed disabled:bg-surface-subtle ${
                        isPinError
                          ? 'ink-error-border bg-pink-surface text-on-pink-surface'
                          : 'ink-border bg-surface text-on-surface'
                      }`}
                    />
                  ))}
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  PIN terdiri dari 6 angka rahasia.
                </p>

                {errorBanner ? (
                  <div
                    id="genqupa-login-error"
                    role="alert"
                    className="ink-error-border flex items-start gap-gutter-sm rounded-field bg-surface px-gutter-md py-gutter-sm"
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
                          : errorBanner.message}
                      </p>
                      {lockoutSeconds === 0 &&
                      typeof errorBanner.remainingAttempts === 'number' &&
                      errorBanner.remainingAttempts > 0 ? (
                        <p className="text-on-surface-variant">
                          Sisa percobaan: {errorBanner.remainingAttempts} kali.
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </fieldset>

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
            <div id="genqupa-pending">
              <Notice icon="cloud_off" title="Belum tersambung" tone="yellow">
                <p>
                  Login Santri Genqupa belum tersambung ke Supabase karena konfigurasi proyek di
                  berkas lingkungan belum diisi.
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
          ) : !online ? (
            <Notice icon="wifi_off" title="Perangkat sedang offline" tone="yellow">
              <p>
                Masuk dengan akun Genqupa memerlukan koneksi internet. Jika tidak punya akun kelas,
                kamu tetap bisa berlatih sebagai Santri Umum.
              </p>
            </Notice>
          ) : null}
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
