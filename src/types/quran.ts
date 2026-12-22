// Tipe data acuan Al-Qur'an. Dibentuk oleh scripts/fetch-quran.mjs dari EQuran.id,
// Quran.com, EveryAyah, Quran Foundation, dan metadata Al Quran Cloud.
// Teks ayat tidak pernah diketik manual (NFR-13).

export type AyahRef = { s: number; a: number };
export type Pair = [number, number];

/** Satu deretan glyph QPC V2 pada halaman mushaf p (1-604). */
export interface GlyphRun {
  p: number;
  t: string;
}

export interface SurahMeta {
  n: number;
  name: string;
  arti: string;
  count: number;
  place: string;
}

export interface RubInfo {
  rub: number;
  juz: number;
  start: Pair;
  end: Pair;
  count: number;
}

export interface QuranIndex {
  source: string;
  sourceUrl: string;
  qari: string;
  qariName: string;
  audioSource: string;
  audioSourceUrl: string;
  fontName: string;
  fontSource: string;
  fontSourceUrl: string;
  glyphSource: string;
  metaSource: string;
  generatedAt: string;
  totalAyahs: number;
  surahs: SurahMeta[];
  rubs: RubInfo[];
  /** Ayat yang teksnya persis sama di lebih dari satu tempat (BR-05). */
  duplicateAyahs: Pair[];
  duplicateGroups: Pair[][];
  /** Ayat basmalah pembuka yang berdiri sendiri (BR-06). */
  basmalahAyahs: Pair[];
}

/** Bentuk satu ayat pada berkas public/data/surah/NNN.json */
export interface Ayah {
  n: number;
  arab: string;
  latin: string;
  arti: string;
  /** Kode glyph QPC V2 per halaman mushaf untuk tampilan ayat. */
  glyph: GlyphRun[];
  audio: string;
}

/** Bentuk satu berkas surat pada public/data/surah/NNN.json */
export interface SurahText {
  nomor: number;
  namaLatin: string;
  arti: string;
  jumlahAyat: number;
  tempatTurun: string;
  ayat: Ayah[];
}

/**
 * Sumber data untuk logika kuis. Logika hanya melihat surat yang sudah dimuat;
 * pemuatan berkas dan jaringan menjadi tugas services/quran.
 */
export interface QuranSource {
  index: QuranIndex;
  surah(n: number): SurahText | undefined;
}
