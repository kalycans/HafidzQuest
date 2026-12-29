// Sumber acak yang bisa diinjeksi agar logika kuis dapat diuji (skill logika-kuis).
export type Rng = () => number;

/** Generator acak deterministik untuk tes. */
export function mulberry32(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates, mengembalikan array baru tanpa mengubah sumber. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Stratified shuffle berdasarkan surat (dan otomatis menyebar lintas juz):
 * - Mengelompokkan item per surat
 * - Mengacak urutan item di dalam tiap surat (Fisher-Yates)
 * - Mengacak urutan antar-surat (Fisher-Yates)
 * - Mengambil bergiliran (round-robin) agar soal beruntun tidak menumpuk di 1 surat.
 */
export function stratifiedShuffleByJuzAndSurah<T>(
  items: readonly T[],
  getSurah: (item: T) => number,
  rng: Rng,
): T[] {
  if (items.length <= 1) return [...items];

  const buckets = new Map<number, T[]>();
  for (const item of items) {
    const s = getSurah(item);
    const list = buckets.get(s);
    if (list) list.push(item);
    else buckets.set(s, [item]);
  }

  const shuffledBuckets = shuffle([...buckets.keys()], rng).map((s) =>
    shuffle(buckets.get(s)!, rng),
  );

  const out: T[] = [];
  let round = 0;
  let added = true;
  while (added) {
    added = false;
    for (const bucket of shuffledBuckets) {
      if (round < bucket.length) {
        out.push(bucket[round]);
        added = true;
      }
    }
    round += 1;
  }
  return out;
}
