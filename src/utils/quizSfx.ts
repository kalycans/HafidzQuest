// Utilitas efek suara ringan (SFX) berbasis Web Audio API untuk kuis HafidzQuest.
// Tanpa musik latar; hanya umpan balik singkat saat menjawab benar atau salah.

const SFX_MUTED_KEY = 'hafidzquest.sfxMuted';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {
      // Abaikan bila browser memblokir resume sebelum interaksi
    });
  }
  return sharedAudioCtx;
}

export function isSfxMuted(): boolean {
  try {
    return window.localStorage.getItem(SFX_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean): void {
  try {
    if (muted) window.localStorage.setItem(SFX_MUTED_KEY, '1');
    else window.localStorage.removeItem(SFX_MUTED_KEY);
  } catch {
    // Abaikan bila storage diblokir
  }
}

/**
 * SFX jawaban BENAR ("toeng-toeng"):
 * Dua nada naik ceria & lembut (E5 -> B5, total ~240ms) dengan triangle/sine & envelope halus.
 */
export function playCorrectSfx(): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [
    { freq: 659.25, start: 0, dur: 0.11, peak: 0.18 }, // E5
    { freq: 987.77, start: 0.1, dur: 0.15, peak: 0.2 }, // B5
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    gain.gain.setValueAtTime(0.0001, now + n.start);
    gain.gain.exponentialRampToValueAtTime(n.peak, now + n.start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}

/**
 * SFX jawaban SALAH:
 * Dua nada turun tumpul & lembut (D4 -> A3, total ~260ms) dengan sine + low-pass filter.
 */
export function playWrongSfx(): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(650, now);
  filter.connect(ctx.destination);

  const notes = [
    { freq: 293.66, start: 0, dur: 0.12, peak: 0.16 }, // D4
    { freq: 220.0, start: 0.11, dur: 0.15, peak: 0.15 }, // A3
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    gain.gain.setValueAtTime(0.0001, now + n.start);
    gain.gain.exponentialRampToValueAtTime(n.peak, now + n.start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

    osc.connect(gain);
    gain.connect(filter);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}

/**
 * Bel Musabaqah (MHQ):
 * - 2 kali: Ganti Soal (tawaqquf / tidak mampu melanjutkan)
 * - 3 kali: Selesai seluruh rangkaian soal
 * - 4 kali: Mulai / Persiapan sesi
 */
export function playBellSfx(count: 2 | 3 | 4): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const interval = 0.34;

  for (let i = 0; i < count; i += 1) {
    const start = now + i * interval;

    // Nada utama bel (A5) + harmonik lembut (E6) untuk karakter bel logam yang ramah telinga
    const partials = [
      { freq: 880, peak: 0.16, dur: 0.28 },
      { freq: 1318.51, peak: 0.06, dur: 0.22 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(p.peak, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + p.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + p.dur + 0.02);
    }
  }
}
