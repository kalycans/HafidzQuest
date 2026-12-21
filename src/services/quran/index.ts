import rawIndex from '../../data/quran-index.json';
import type { Ayah, QuranIndex, QuranSource, SurahText } from '../../types/quran';
import type { RangeSelection } from '../../types/quiz';

// Satu pintu ke data Al-Qur'an (NFR-14). Teks dan audio berasal dari EQuran.id v2
// yang sudah diunduh ke public/data/surah/ oleh scripts/fetch-quran.mjs (BR-01, NFR-13).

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

function surahFilePath(n: number): string {
  return `/data/surah/${String(n).padStart(3, '0')}.json`;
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
    if (
      typeof ayah?.arab !== 'string' ||
      ayah.arab.length === 0 ||
      typeof ayah.audio !== 'string' ||
      ayah.audio.length === 0
    ) {
      throw new QuranLoadError('invalid', `Data ayat surat ${n} tidak lengkap. Coba muat ulang.`);
    }
  }
  return surah as SurahText;
}

/**
 * Memuat satu surat dari berkas lokal. Hasil di-cache per surat.
 * Gagal jaringan/offline melempar QuranLoadError agar halaman bisa menampilkan keadaan gagal.
 */
export function getSurahText(n: number): Promise<SurahText> {
  if (!Number.isInteger(n) || n < 1 || n > 114) {
    return Promise.reject(new QuranLoadError('invalid', 'Nomor surat tidak dikenal.'));
  }
  const cached = surahCache.get(n);
  if (cached) return cached;

  const promise = (async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new QuranLoadError('offline', 'Tidak ada koneksi internet. Sambungkan lalu coba lagi.');
    }
    let response: Response;
    try {
      response = await fetch(surahFilePath(n));
    } catch {
      throw new QuranLoadError('network', 'Data ayat gagal dimuat. Periksa koneksi lalu coba lagi.');
    }
    if (!response.ok) {
      throw new QuranLoadError('network', 'Data ayat gagal dimuat. Periksa koneksi lalu coba lagi.');
    }
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new QuranLoadError('invalid', `Data surat ${n} rusak. Coba muat ulang.`);
    }
    return validateSurah(n, json);
  })();

  surahCache.set(n, promise);
  promise.catch(() => {
    // Jangan menyimpan kegagalan agar tombol "Coba lagi" benar-benar memuat ulang.
    if (surahCache.get(n) === promise) surahCache.delete(n);
  });
  return promise;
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

/** Meta ringkas surat untuk tampilan (dari indeks, tanpa memuat teks). */
export function surahMetaOf(n: number) {
  const meta = quranIndex.surahs[n - 1];
  return meta && meta.n === n ? meta : undefined;
}

/** Ayat tertentu untuk pratinjau (mis. ilustrasi landing). null bila belum/gagal dimuat. */
export async function getAyahPreview(s: number, a: number): Promise<Ayah | null> {
  try {
    const surah = await getSurahText(s);
    return surah.ayat[a - 1] ?? null;
  } catch {
    return null;
  }
}
