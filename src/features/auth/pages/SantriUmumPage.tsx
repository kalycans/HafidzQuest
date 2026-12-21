import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { BackHeader } from '../../../components/BackHeader';
import { Button } from '../../../components/Button';
import { useProfile } from '../../../components/ProfileContext';
import { StackedCard } from '../../../components/StackedCard';
import { LoadingState } from '../../../components/States';
import { initialOf } from '../../../lib/quizLabels';
import {
  USERNAME_MAX,
  USERNAME_MIN,
  createUmumProfile,
  listProfiles,
  validateUsername,
} from '../../../services/db/repository';
import { clearNonAnonymousSession } from '../../../services/supabase/auth';
import { triggerSync } from '../../../services/sync';
import type { Profile } from '../../../types/quiz';

/** H-02 Santri Umum: persetujuan orang tua, buat username, atau lanjutkan profil di perangkat ini. */
export function SantriUmumPage() {
  const navigate = useNavigate();
  const { activateProfile } = useProfile();

  const [consent, setConsent] = useState(false);
  const [username, setUsername] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [profilesError, setProfilesError] = useState(false);
  const [profilesAttempt, setProfilesAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setProfilesLoading(true);
    setProfilesError(false);
    void listProfiles()
      .then((all) => {
        if (cancelled) return;
        setProfiles(all.filter((profile) => profile.type === 'umum'));
        setProfilesLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setProfilesError(true);
        setProfilesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profilesAttempt]);

  const retryProfiles = useCallback(() => setProfilesAttempt((value) => value + 1), []);

  const validation = validateUsername(username);
  const normalizedLength = username.trim().replace(/\s+/g, ' ').length;
  const showFieldError = !validation.ok && (touched || username.length > 0);
  const helperText = !consent
    ? 'Centang persetujuan orang tua terlebih dahulu untuk memulai.'
    : !validation.ok
      ? validation.message
      : 'Semua siap. Tekan Mulai untuk masuk ke beranda.';
  const canSubmit = consent && validation.ok && !submitting;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!consent || submitting || !validation.ok) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await clearNonAnonymousSession();
      const created = await createUmumProfile(validation.value);
      activateProfile(created);
      triggerSync();
      navigate('/beranda', { replace: true });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Profil belum berhasil dibuat. Coba lagi.',
      );
      setSubmitting(false);
    }
  };

  const handleContinue = async (existing: Profile) => {
    await clearNonAnonymousSession();
    activateProfile(existing);
    triggerSync();
    navigate('/beranda');
  };

  return (
    <PageShell>
      <div className="flex flex-1 flex-col gap-gutter-xl px-page-margin py-gutter-xl">
        <BackHeader
          to="/"
          eyebrow="HafidzQuest"
          title="Santri Umum"
          backLabel="Kembali ke beranda awal"
        />

        <main className="flex flex-1 flex-col gap-gutter-xl">
          {/* Catatan untuk orang tua: data dapat dilihat admin */}
          <StackedCard
            offset="accent"
            className="flex items-start gap-gutter-md bg-surface p-gutter-xl"
          >
            <div className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pink-surface">
              <span
                className="material-symbols-outlined text-[24px] leading-none text-on-pink-surface"
                aria-hidden="true"
              >
                visibility
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-on-surface">Catatan untuk orang tua</h2>
              <p className="text-pretty font-body text-body-md text-on-surface-variant">
                Data latihan dan hasil kuis santri umum dapat dilihat oleh admin untuk memantau
                perkembangan belajar.
              </p>
            </div>
          </StackedCard>

          {profilesLoading ? (
            <LoadingState label="Memeriksa profil di perangkat ini..." />
          ) : profilesError ? (
            <div
              role="alert"
              className="ink-border flex flex-col gap-gutter-sm rounded-card bg-pink-surface p-gutter-lg"
            >
              <p className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
                <span
                  className="material-symbols-outlined text-[20px] leading-none text-error"
                  aria-hidden="true"
                >
                  error
                </span>
                <span>Daftar profil di perangkat ini belum bisa dimuat.</span>
              </p>
              <button
                type="button"
                onClick={retryProfiles}
                className="press ink-border ink-stack-shadow-sm inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-surface px-gutter-lg py-gutter-sm font-label text-label-lg text-on-surface"
              >
                <span className="material-symbols-outlined text-[20px] leading-none" aria-hidden="true">
                  refresh
                </span>
                <span>Coba lagi</span>
              </button>
            </div>
          ) : profiles.length > 0 ? (
            <section
              aria-label="Profil yang tersimpan di perangkat ini"
              className="flex flex-col gap-gutter-sm"
            >
              <h2 className="font-title text-title-md text-on-surface">Lanjut sebagai</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Pilih profil yang sudah ada di perangkat ini tanpa membuat profil baru.
              </p>
              <div className="flex flex-col gap-gutter-sm">
                {profiles.map((existing) => (
                  <button
                    key={existing.id}
                    type="button"
                    onClick={() => void handleContinue(existing)}
                    className="press ink-border ink-stack-shadow-sm flex min-h-12 w-full items-center gap-gutter-md rounded-full bg-surface py-gutter-sm pl-gutter-sm pr-gutter-md text-left hover:bg-mint-surface"
                  >
                    <span
                      className="ink-border inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pink-surface font-headline text-headline-md text-on-pink-surface"
                      aria-hidden="true"
                    >
                      {initialOf(existing.username)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-label text-label-lg text-on-surface">
                      <span className="sr-only">Lanjut sebagai </span>
                      {existing.username}
                    </span>
                    <span
                      className="material-symbols-outlined shrink-0 text-[22px] leading-none text-on-surface"
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-gutter-md pt-gutter-sm" aria-hidden="true">
                <span className="h-0.5 flex-1 bg-outline-muted" />
                <span className="font-label text-label-md text-on-surface-variant">
                  atau buat profil baru
                </span>
                <span className="h-0.5 flex-1 bg-outline-muted" />
              </div>
            </section>
          ) : null}

          {/* Formulir persetujuan dan username */}
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-lg">
            <label className="ink-border flex min-h-12 cursor-pointer select-none items-center gap-gutter-md rounded-card bg-mint-surface px-gutter-lg py-gutter-md">
              <input
                type="checkbox"
                name="persetujuan"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                aria-describedby="consent-helper"
                className="ink-border h-6 w-6 shrink-0 cursor-pointer rounded-sm accent-primary"
              />
              <span className="font-body text-body-lg text-on-mint-surface">
                Orang tua saya setuju
              </span>
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label
                  htmlFor="umum-username"
                  className="font-label text-label-md text-on-surface"
                >
                  Nama pengguna
                </label>
                <span
                  className={`font-label text-label-md tabular-nums ${
                    normalizedLength > USERNAME_MAX ? 'text-error' : 'text-on-surface-variant'
                  }`}
                >
                  {normalizedLength}/{USERNAME_MAX}
                </span>
              </div>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined pointer-events-none absolute left-4 text-[22px] leading-none text-on-surface-variant"
                  aria-hidden="true"
                >
                  person
                </span>
                <input
                  id="umum-username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  onBlur={() => setTouched(true)}
                  placeholder="Ketik nama panggilanmu"
                  autoComplete="nickname"
                  enterKeyHint="done"
                  aria-invalid={showFieldError}
                  aria-describedby="username-help"
                  className="ink-border min-h-12 w-full rounded-field bg-surface py-gutter-md pl-12 pr-gutter-lg font-body text-body-lg text-on-surface placeholder:text-on-surface-variant"
                />
              </div>
              <p
                id="username-help"
                className={`flex items-start gap-gutter-xs font-body text-body-md ${
                  showFieldError ? 'text-error' : 'text-on-surface-variant'
                }`}
              >
                {showFieldError ? (
                  <span
                    className="material-symbols-outlined text-[18px] leading-none"
                    aria-hidden="true"
                  >
                    error
                  </span>
                ) : null}
                <span>
                  {showFieldError
                    ? !validation.ok
                      ? validation.message
                      : ''
                    : `Nama ini akan tampil di halaman berandamu. ${USERNAME_MIN}–${USERNAME_MAX} karakter.`}
                </span>
              </p>
            </div>

            <div className="flex flex-col gap-gutter-sm pb-gutter-sm pt-gutter-xs">
              {submitError ? (
                <p
                  role="alert"
                  className="ink-border rounded-card bg-pink-surface px-gutter-md py-gutter-sm text-center font-body text-body-md text-error"
                >
                  {submitError}
                </p>
              ) : null}
              <Button type="submit" disabled={!canSubmit} icon="arrow_forward">
                {submitting ? 'Menyiapkan...' : 'Mulai'}
              </Button>
              <p
                id="consent-helper"
                className="text-center font-body text-body-md text-on-surface-variant"
              >
                {helperText}
              </p>
            </div>
          </form>
        </main>
      </div>
    </PageShell>
  );
}
