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

let activeVoAudio: HTMLAudioElement | null = null;

function stopActiveVo(): void {
  if (!activeVoAudio) return;
  activeVoAudio.pause();
  activeVoAudio.currentTime = 0;
  activeVoAudio = null;
}

/** Menghentikan SFX / VO yang sedang aktif (dipanggil saat klik Lanjut agar tidak menabrak murattal). */
export function stopAllSfx(): void {
  stopActiveVo();
}

/** Membuka kunci AudioContext secara sinkron saat interaksi tombol. */
export function unlockSfxAudio(): void {
  getAudioContext();
}

/**
 * Mencoba memutar file suara lokal di `/sfx/*.mp3` (offline-ready) dengan
 * fallback senyap ke Web Audio API apabila file audio lokal belum tersedia.
 */
function tryPlayLocalAudio(url: string): void {
  if (typeof window === 'undefined' || isSfxMuted()) return;
  try {
    stopActiveVo();
    const audio = new Audio(url);
    audio.volume = 0.85;
    activeVoAudio = audio;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Fallback Web Audio API sudah berbunyi, abaikan bila file .mp3 belum ada
      });
    }
  } catch {
    // Abaikan
  }
}

/**
 * SFX jawaban BENAR ("toeng-toeng"):
 * Dua nada naik ceria & lembut (E5 -> B5, total ~240ms) + suara lokal `/sfx/masyaallah.mp3` bila tersedia.
 */
export function playCorrectSfx(): void {
  if (isSfxMuted()) return;
  tryPlayLocalAudio('/sfx/masyaallah.mp3');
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
 * Efek turun dramatis ala kuis ("tee-tee-teeuuuw...", ~900ms) dengan
 * 3 langkah nada turun + pitch slide & low-pass filter lembut (tetap ramah telinga anak)
 * serta dukungan file lokal `/sfx/wrong-bell.mp3` bila tersedia.
 */
export function playWrongSfx(): void {
  if (isSfxMuted()) return;
  tryPlayLocalAudio('/sfx/wrong-bell.mp3');
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(950, now);
  filter.frequency.exponentialRampToValueAtTime(380, now + 0.88);
  filter.connect(ctx.destination);

  const steps = [
    { startFreq: 311.13, endFreq: 300.0, start: 0, dur: 0.18, peak: 0.18 }, // Eb4
    { startFreq: 293.66, endFreq: 282.0, start: 0.19, dur: 0.18, peak: 0.19 }, // D4
    { startFreq: 277.18, endFreq: 175.0, start: 0.38, dur: 0.52, peak: 0.21 }, // Db4 -> turun panjang
  ];

  for (const s of steps) {
    const oscMain = ctx.createOscillator();
    const oscSub = ctx.createOscillator();
    const gain = ctx.createGain();

    oscMain.type = 'sawtooth';
    oscSub.type = 'triangle';

    oscMain.frequency.setValueAtTime(s.startFreq, now + s.start);
    oscMain.frequency.exponentialRampToValueAtTime(s.endFreq, now + s.start + s.dur);

    // Sub-oktaf tipis agar terdengar lebih dalam dan menegangkan
    oscSub.frequency.setValueAtTime(s.startFreq * 0.5, now + s.start);
    oscSub.frequency.exponentialRampToValueAtTime(s.endFreq * 0.5, now + s.start + s.dur);

    gain.gain.setValueAtTime(0.0001, now + s.start);
    gain.gain.linearRampToValueAtTime(s.peak, now + s.start + 0.02);
    gain.gain.setValueAtTime(s.peak * 0.85, now + s.start + s.dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + s.start + s.dur);

    oscMain.connect(gain);
    oscSub.connect(gain);
    gain.connect(filter);

    oscMain.start(now + s.start);
    oscSub.start(now + s.start);
    oscMain.stop(now + s.start + s.dur + 0.03);
    oscSub.stop(now + s.start + s.dur + 0.03);
  }
}

/**
 * Bel Musabaqah (MHQ) bergaya bel meja hotel / bel sepeda ("ting..."):
 * - 2 kali: Ganti Soal (tawaqquf / tidak mampu melanjutkan)
 * - 3 kali: Selesai seluruh rangkaian soal
 * - 4 kali: Mulai / Persiapan sesi
 */
export function playBellSfx(count: 2 | 3 | 4): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const interval = 0.38;
  const baseFreq = 1975.53; // B6 — nada bel meja / sepeda yang jernih

  for (let i = 0; i < count; i += 1) {
    const start = now + i * interval;
    const isLast = i === count - 1;

    // Parsial logam (inharmonic ratios) khas bel meja/sepeda:
    // serangan sangat cepat (2ms) dan ekor dengung ("ting...") yang panjang di nada akhir
    const partials = [
      { ratio: 1.0, peak: 0.22, dur: isLast ? 0.95 : 0.45 },
      { ratio: 2.0, peak: 0.12, dur: isLast ? 0.65 : 0.32 },
      { ratio: 2.756, peak: 0.08, dur: 0.24 },
      { ratio: 3.96, peak: 0.05, dur: 0.14 },
      { ratio: 5.4, peak: 0.03, dur: 0.07 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.ratio, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(p.peak, start + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + p.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + p.dur + 0.03);
    }
  }
}
