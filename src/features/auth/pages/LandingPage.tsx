import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageShell } from '../../../app/PageShell';
import { Button, LinkButton } from '../../../components/Button';
import { AyahText } from '../../../components/AyahText';
import { BrandMark, QuestPathIllustration } from '../../../components/Lantern';
import { useProfile } from '../../../components/ProfileContext';
import { getOrCreateGuestProfile } from '../../../services/db/repository';
import { getAyahPreview, surahMetaOf } from '../../../services/quran';
import type { Ayah } from '../../../types/quran';

/** Ayat contoh dari API (bukan diketik manual) untuk ilustrasi beranda awal. */
const HERO_AYAH = { s: 94, a: 5 } as const;

/** H-01 Landing: masuk sebagai Santri GenQuPa, langsung main sebagai Santri Umum, atau Login Admin & Pembimbing. */
export function LandingPage() {
  const navigate = useNavigate();
  const { activateProfile } = useProfile();
  const [preview, setPreview] = useState<Ayah | null>(null);
  const [startingGuest, setStartingGuest] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getAyahPreview(HERO_AYAH.s, HERO_AYAH.a).then((ayah) => {
      if (!cancelled) setPreview(ayah);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const meta = surahMetaOf(HERO_AYAH.s);

  const handleGuestStart = async () => {
    if (startingGuest) return;
    setStartingGuest(true);
    try {
      const guest = await getOrCreateGuestProfile();
      activateProfile(guest);
      navigate('/beranda');
    } finally {
      setStartingGuest(false);
    }
  };

  return (
    <PageShell>
      <div className="flex flex-1 flex-col justify-between gap-section px-page-margin py-gutter-xl">
        {/* Merek HafidzQuest */}
        <header className="flex items-center justify-center pt-gutter-sm">
          <div className="ink-border inline-flex items-center gap-gutter-sm rounded-full bg-yellow-surface px-gutter-lg py-gutter-sm">
            <BrandMark size={26} />
            <span className="font-headline text-headline-md text-on-surface">HafidzQuest</span>
          </div>
        </header>

        {/* Ilustrasi jalur petualangan dan potongan ayat nyata */}
        <main className="flex flex-col items-center gap-gutter-xl">
          <div className="relative w-full max-w-xs">
            <div
              className="ink-border absolute inset-0 translate-x-2 translate-y-2 rounded-lg bg-primary"
              aria-hidden="true"
            />
            <div className="ink-border relative flex flex-col items-center gap-gutter-md rounded-lg bg-mint-surface p-gutter-xl text-center">
              <QuestPathIllustration />
              {preview ? (
                <div className="ink-border flex w-full flex-col items-center gap-gutter-xs rounded-card bg-surface px-gutter-md py-gutter-sm">
                  <AyahText
                    arab={preview.arab}
                    glyph={preview.glyph}
                    className="ayah w-full break-words text-center"
                  />
                  <span className="font-label text-label-md text-on-surface-variant">
                    QS. {meta?.name ?? `Surat ${HERO_AYAH.s}`}: {HERO_AYAH.a}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col items-center gap-gutter-sm px-gutter-sm text-center">
            <h1 className="text-balance font-display text-display-lg-mobile text-on-surface min-[400px]:text-display-lg">
              Muraja&apos;ah jadi petualangan
            </h1>
            <p className="max-w-xs text-pretty font-body text-body-md text-on-surface-variant">
              Kuis hafalan Al-Qur&apos;an yang ramah untuk usia 3–15 tahun. Tenang, seru, dan tanpa
              batas waktu.
            </p>
          </div>
        </main>

        {/* Pilihan masuk */}
        <footer className="flex flex-col items-center gap-gutter-md pb-gutter-sm">
          <LinkButton to="/genqupa" variant="primary" icon="school">
            Masuk Santri GenQuPa
          </LinkButton>
          <Button
            type="button"
            variant="secondary"
            icon="explore"
            disabled={startingGuest}
            onClick={handleGuestStart}
          >
            {startingGuest ? 'Menyiapkan...' : 'Main sebagai Santri Umum'}
          </Button>
          <Link
            to="/admin"
            className="inline-flex min-h-12 items-center justify-center rounded-full px-gutter-lg font-label text-label-md text-on-surface-variant underline underline-offset-4 hover:text-on-surface"
          >
            Login Admin &amp; Pembimbing
          </Link>
        </footer>
      </div>
    </PageShell>
  );
}
