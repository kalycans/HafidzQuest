import rawIndex from '../../data/quran-index.json';
import type { Ayah, QuranIndex, QuranSource, SurahText } from '../../types/quran';
import type { RangeSelection } from '../../types/quiz';
import { parseSurahRangePortion } from '../../lib/surahRange';

// Satu pintu ke data Al-Qur'an (NFR-14). Teks dan terjemahan berasal dari EQuran.id v2,
// audio ayat dari EveryAyah (Khalifah Al Tunaiji), glyph QPC V2 dari Quran.com API;
// semuanya disimpan ke public/data/surah/ oleh scripts/fetch-quran.mjs (BR-01, NFR-13).

export const quranIndex = rawIndex as unknown as QuranIndex;

export type QuranErrorKind = 'offline' | 'network' | 'invalid';

export class QuranLoadError extends Error {
  readonly kind: QuranErrorKind;

  constructor(kind: QuranErrorKind, message: string) {
    super(message);
    this.name = 'QuranLoadError';
    this.kind = kind;
  }
}

export function isQuranLoadError(error: unknown): error is QuranLoadError {
  return error instanceof QuranLoadError;
}

const surahCache = new Map<number, Promise<SurahText>>();

// Juz 30 (surat 76-114) juga tersedia sebagai satu bundel berkas agar permainan
// pertama cukup memuat satu permintaan, bukan 39 berkas terpisah.
const JUZ30_FIRST_SURAH = 76;
const JUZ30_LAST_SURAH = 114;
const JUZ30_BUNDLE_PATH = '/data/juz30.json';
let juz30Bundle: Promise<Map<number, SurahText>> | null = null;

function surahFilePath(n: number): string {
  return `/data/surah/${String(n).padStart(3, '0')}.json`;
}

function isJuz30Surah(n: number): boolean {
  return n >= JUZ30_FIRST_SURAH && n <= JUZ30_LAST_SURAH;
}

function offlineError(): QuranLoadError {
  return new QuranLoadError('offline', 'Tidak ada koneksi internet. Sambungkan lalu coba lagi.');
}

function networkError(): QuranLoadError {
  return new QuranLoadError('network', 'Data ayat gagal dimuat. Periksa koneksi lalu coba lagi.');
}

function validateSurah(n: number, data: unknown): SurahText {
  const surah = data as Partial<SurahText> | null;
  if (
    !surah ||
    surah.nomor !== n ||
    typeof surah.namaLatin !== 'string' ||
    !Array.isArray(surah.ayat) ||
    surah.ayat.length === 0 ||
    surah.ayat.length !== surah.jumlahAyat ||
    surah.ayat.length !== quranIndex.surahs[n - 1]?.count
  ) {
    throw new QuranLoadError('invalid', `Data surat ${n} tidak lengkap. Coba muat ulang.`);
  }
  for (const ayah of surah.ayat) {
    const glyph = ayah?.glyph;
    const glyphValid =
      Array.isArray(glyph) &&
      glyph.length > 0 &&
      glyph.every(
        (run) =>
          Number.isInteger(run?.p) &&
          run.p >= 1 &&
          run.p <= 604 &&
          typeof run?.t === 'string' &&
          run.t.length > 0,
      );
    if (
      typeof ayah?.arab !== 'string' ||
      ayah.arab.length === 0 ||
      !glyphValid ||
      typeof ayah.audio !== 'string' ||
      ayah.audio.length === 0
    ) {
      throw new QuranLoadError('invalid', `Data ayat surat ${n} tidak lengkap. Coba muat ulang.`);
    }
  }
  return surah as SurahText;
}

/** Mengunduh satu berkas surat langsung dari /data/surah tanpa memicu bundel Juz 30. */
async function fetchSurahFile(n: number): Promise<SurahText> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw offlineError();
  let response: Response;
  try {
    response = await fetch(surahFilePath(n));
  } catch {
    throw networkError();
  }
  if (!response.ok) throw networkError();
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new QuranLoadError('invalid', `Data surat ${n} rusak. Coba muat ulang.`);
  }
  return validateSurah(n, json);
}

function cacheSurah(n: number, start: () => Promise<SurahText>): Promise<SurahText> {
  const cached = surahCache.get(n);
  if (cached) return cached;
  const promise = start();
  surahCache.set(n, promise);
  promise.catch(() => {
    // Jangan menyimpan kegagalan agar tombol "Coba lagi" benar-benar memuat ulang.
    if (surahCache.get(n) === promise) surahCache.delete(n);
  });
  return promise;
}

function loadJuz30Bundle(): Promise<Map<number, SurahText>> {
  if (juz30Bundle) return juz30Bundle;
  const bundle = (async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw offlineError();
    let response: Response;
    try {
      response = await fetch(JUZ30_BUNDLE_PATH);
    } catch {
      throw networkError();
    }
    if (!response.ok) throw networkError();
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new QuranLoadError('invalid', 'Data Juz 30 rusak. Coba muat ulang.');
    }
    const surahs = (json as { surahs?: unknown } | null)?.surahs;
    const expected = JUZ30_LAST_SURAH - JUZ30_FIRST_SURAH + 1;
    if (!Array.isArray(surahs) || surahs.length !== expected) {
      throw new QuranLoadError('invalid', 'Data Juz 30 tidak lengkap. Coba muat ulang.');
    }
    const byNumber = new Map<number, SurahText>();
    for (let i = 0; i < surahs.length; i++) {
      const n = JUZ30_FIRST_SURAH + i;
      byNumber.set(n, validateSurah(n, surahs[i]));
    }
    return byNumber;
  })();
  juz30Bundle = bundle;
  bundle.catch(() => {
    // Kosongkan cache bundel yang gagal agar percobaan berikutnya memuat ulang.
    if (juz30Bundle === bundle) juz30Bundle = null;
  });
  return bundle;
}

/**
 * Memuat satu surat. Surat Juz 30 (76-114) diambil dari bundel /data/juz30.json
 * satu kali; surat lain dari /data/surah/NNN.json. Hasil di-cache per surat.
 * Gagal jaringan/offline melempar QuranLoadError agar halaman bisa menampilkan keadaan gagal.
 */
export function getSurahText(n: number): Promise<SurahText> {
  if (!Number.isInteger(n) || n < 1 || n > 114) {
    return Promise.reject(new QuranLoadError('invalid', 'Nomor surat tidak dikenal.'));
  }
  if (isJuz30Surah(n)) {
    return cacheSurah(n, () => loadJuz30Bundle().then((byNumber) => byNumber.get(n)!));
  }
  return cacheSurah(n, () => fetchSurahFile(n));
}

/** Satu surat langsung dari berkasnya (tanpa bundel) untuk pratinjau ringan di landing. */
function getSurahTextSingle(n: number): Promise<SurahText> {
  if (!Number.isInteger(n) || n < 1 || n > 114) {
    return Promise.reject(new QuranLoadError('invalid', 'Nomor surat tidak dikenal.'));
  }
  return cacheSurah(n, () => fetchSurahFile(n));
}

function addSurah(out: Set<number>, n: number): void {
  if (n >= 1 && n <= 114) out.add(n);
}

function addNeighbors(out: Set<number>, from: number, to: number, radius: number): void {
  for (let s = from - radius; s <= to + radius; s++) addSurah(out, s);
}

/**
 * Daftar surat yang perlu dimuat untuk sebuah rentang.
 * Menyertakan surat tetangga agar jawaban Sambung Surat (surat berikutnya) dan
 * pengecoh terdekat di luar rentang tersedia (BR-03, BR-14).
 */
export function surahNumbersForSelection(selection: RangeSelection): number[] {
  const out = new Set<number>();
  const surahRange = parseSurahRangePortion(selection.portion);
  if (surahRange) {
    addNeighbors(out, surahRange.from, surahRange.to, 2);
    return [...out].sort((a, b) => a - b);
  }
  if (selection.category === 'juz30') {
    if (selection.portion === '1/8' || selection.portion === '1/4') {
      const firstRub = selection.portion === '1/8' ? 240 : 239;
      const rubs = quranIndex.rubs.filter((r) => r.rub >= firstRub && r.rub <= 240);
      if (rubs.length > 0) {
        addNeighbors(out, rubs[0].start[0], rubs[rubs.length - 1].end[0], 0);
      } else {
        addNeighbors(out, 78, 114, 2);
      }
    } else {
      addNeighbors(out, 78, 114, 2);
    }
    return [...out].sort((a, b) => a - b);
  }

  if (selection.category === 'custom') {
    const startJuz = selection.juz;
    const endJuz = selection.endJuz ?? startJuz;
    const rubs = quranIndex.rubs.filter((r) => r.juz >= startJuz && r.juz <= endJuz);
    if (rubs.length > 0) {
      addNeighbors(out, rubs[0].start[0], rubs[rubs.length - 1].end[0], 2);
    }
    return [...out].sort((a, b) => a - b);
  }

  const rubs = quranIndex.rubs.filter((r) => r.juz === selection.juz);
  if (rubs.length > 0) {
    addNeighbors(out, rubs[0].start[0], rubs[rubs.length - 1].end[0], 2);
  } else {
    for (let s = 1; s <= 114; s++) out.add(s);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * Memuat semua surat yang dibutuhkan logika kuis untuk rentang terpilih,
 * lalu mengembalikan QuranSource siap pakai untuk buildQuestionBank.
 */
export async function loadQuranSource(selection: RangeSelection): Promise<QuranSource> {
  const numbers = surahNumbersForSelection(selection);
  const surahs = await Promise.all(numbers.map((n) => getSurahText(n)));
  const byNumber = new Map<number, SurahText>();
  for (const surah of surahs) byNumber.set(surah.nomor, surah);
  return {
    index: quranIndex,
    surah: (n) => byNumber.get(n),
  };
}

/**
 * Memanaskan cache surat untuk rentang terpilih lebih awal (mis. saat anak masih
 * memilih rentang) agar tombol "Mulai" tidak menunggu unduhan.
 */
export function prefetchQuranSource(selection: RangeSelection): void {
  for (const n of surahNumbersForSelection(selection)) {
    void getSurahText(n).catch(() => {
      // Kegagalan prefetch tidak perlu ditampilkan; "Mulai" akan mencoba memuat lagi.
    });
  }
}

/** Meta ringkas surat untuk tampilan (dari indeks, tanpa memuat teks). */
export function surahMetaOf(n: number) {
  const meta = quranIndex.surahs[n - 1];
  return meta && meta.n === n ? meta : undefined;
}

/** Ayat tertentu untuk pratinjau (mis. ilustrasi landing). null bila belum/gagal dimuat. */
export async function getAyahPreview(s: number, a: number): Promise<Ayah | null> {
  try {
    // Sengaja satu berkas saja agar landing tidak mengunduh seluruh bundel Juz 30.
    const surah = await getSurahTextSingle(s);
    return surah.ayat[a - 1] ?? null;
  } catch {
    return null;
  }
}
