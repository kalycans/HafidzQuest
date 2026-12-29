import type { AyahRef, GlyphRun } from './quran';

// Tipe bersama untuk kuis. Mengacu docs/03-prd.md dan docs/07-database-design.md.

export type QuizMode = 'sambung_ayat' | 'sambung_surat' | 'tebak_surat';
export type Category = 'juz30' | 'juz_lain' | 'custom';
export type StandardPortion = '1/8' | '1/4' | '1/2_awal' | '1/2_akhir' | 'full';
/** Rentang surat utuh, mis. `surat:78-84` = QS. 78 sampai QS. 84. */
export type SurahRangePortion = `surat:${number}-${number}`;
export type Portion = StandardPortion | SurahRangePortion;

export interface RangeSelection {
  category: Category;
  /** 30 untuk kategori juz30; 1-29 untuk kategori juz_lain; Juz Awal (1-30) untuk kategori custom. */
  juz: number;
  portion: Portion;
  /** Khusus kategori custom: Juz Akhir (1-30, >= juz). */
  endJuz?: number;
  /** Khusus kategori custom: Surat Awal opsional di dalam Juz Awal. */
  startSurah?: number;
  /** Khusus kategori custom: Surat Akhir opsional di dalam Juz Akhir. */
  endSurah?: number;
}

export interface Option {
  key: string;
  kind: 'ayah' | 'surah';
  /** Nomor surat; untuk opsi ayat sekaligus surat ayat jawaban. */
  s: number;
  /** Nomor ayat untuk opsi ayat; kosong untuk opsi nama surat. */
  a?: number;
  /** Teks Arab ayat (dari API) atau nama surat. */
  text: string;
  /** Kode glyph QPC V2 untuk opsi ayat. */
  glyph?: GlyphRun[];
  /** Audio ayat; tidak ada untuk opsi nama surat. */
  audio?: string;
}

export interface PromptAyah {
  s: number;
  a: number;
  arab: string;
  glyph?: GlyphRun[];
  audio: string;
}

/** Info yang tampil setelah jawaban benar di mode Tebak Nama Surat (FR-25, AC-07). */
export interface AfterCorrect {
  surahNumber: number;
  surahName: string;
  ayahCount: number;
  ayatNumber: number;
}

export interface Question {
  /** Kunci unik soal untuk mencegah pengulangan dalam bank/sesi. */
  key: string;
  mode: QuizMode;
  /** Ayat utama soal; pada sambung_surat: surah yang akhirnya ditanyakan. */
  candidate: AyahRef;
  /** Label yang tampil sebelum menjawab (kecuali tantangan) dan sesudah menjawab. */
  label: string;
  /** Label yang baru boleh tampil setelah menjawab (Tebak Nama Surat / tantangan). */
  revealLabel?: string;
  prompt: PromptAyah[];
  options: Option[];
  correctKey: string;
  afterCorrect?: AfterCorrect;
  isChallenge: boolean;
}

export interface SessionAnswer {
  /** UUID jawaban yang dibuat di perangkat untuk sinkronisasi idempoten. */
  id?: string;
  questionKey: string;
  selectedKey: string;
  isCorrect: boolean;
  answeredAt: string;
}

export interface QuizSession {
  id: string;
  profileId: string;
  mode: QuizMode;
  selection: RangeSelection;
  optionCount: number;
  questionCount: number;
  isChallenge: boolean;
  /** true bila sesi dimainkan dalam Mode Expert (Auto-Check Suara / Hybrid tanpa pilihan ganda). */
  isExpertVoice?: boolean;
  questions: Question[];
  currentIndex: number;
  answers: SessionAnswer[];
  status: 'in_progress' | 'finished';
  startedAt: string;
  finishedAt?: string;
  /** Tanggal perangkat saat sesi selesai (BR-10). */
  localDate?: string;
  /** Waktu saat sesi dikonfirmasi tersimpan di server. */
  syncedAt?: string;
}

export interface WrongItem {
  questionNo: number;
  question: Question;
  selectedKey: string;
}

export interface SessionSummary {
  total: number;
  answered: number;
  correctCount: number;
  wrongCount: number;
  /** Benar x 10, salah tidak mengurangi (BR-08). */
  score: number;
  /** Benar percobaan pertama / soal dijawab x 100, dibulatkan (BR-07). */
  accuracyPercent: number;
  completed: boolean;
  wrong: WrongItem[];
}

export interface ModeAvailability {
  enabled: boolean;
  reason?: string;
}

export interface CountChoices {
  /** Pilihan jumlah soal yang aktif (10, 20, 30, 50). */
  available: number[];
  /** Semua pilihan beserta status dan alasan bila nonaktif. */
  options: { count: number; enabled: boolean; reason?: string }[];
  /** Terisi bila bank berisi kurang dari 10 soal: sesi memakai semua soal (BR-18). */
  forcedCount: number | null;
}

export interface StoredBank {
  key: string;
  profileId: string;
  mode: QuizMode;
  selection: RangeSelection;
  optionCount: number;
  isChallenge: boolean;
  source: string;
  questions: Question[];
  /** Kunci soal pada bank ini yang sudah pernah direncanakan muncul di sesi (siklus berjalan). */
  servedKeys: string[];
  /** Semua kunci soal yang pernah muncul, untuk mengutamakan ayat belum keluar saat bank diperbarui (BR-19). */
  seenKeys: string[];
  updatedAt: string;
}

export interface DailyQuotaUsage {
  date: string;
  questions: number;
}

export interface Profile {
  id: string;
  username: string;
  type: 'umum' | 'genqupa';
  createdAt: string;
  /** Waktu persetujuan orang tua (FR-04). */
  consentAt: string;
  activeDates: string[];
  lastMode?: QuizMode;
  lastSelection?: RangeSelection;
  lastOptionCount?: number;
  lastChallenge?: boolean;
  lastPlayedAt?: string;
  /** Identitas Santri GenQuPa dari Supabase (opsional untuk Santri Umum). */
  studentId?: string;
  nis?: string;
  fullName?: string;
  nickname?: string;
  namaPanggilan?: string;
  classId?: string;
  className?: string;
  /** Disimpan lokal di IndexedDB agar sesi offline dapat disinkronkan via RPC saat online. */
  pin?: string;
  /** Pelacakan kuota harian untuk Santri Umum. */
  dailyQuotaUsed?: DailyQuotaUsage;
}

export interface SyncQueueItem {
  id: string;
  profileId: string;
  sessionId: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
  retryCount: number;
  lastError?: string;
  lastErrorCode?: string;
  createdAt: string;
  syncedAt?: string;
}

export interface VoiceSubmissionItem {
  id: string;
  sessionId: string;
  questionKey: string;
  mode: QuizMode;
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  expectedText: string;
  mimeType: string;
  audioBlob: Blob;
  status: 'pending' | 'checked';
  confidence?: number;
  createdAt: string;
}

export type MistakeMode = QuizMode | 'expert_voice';

export interface MistakeHistoryEntry {
  /** Kunci komposit `${studentId}:${mode}:${surahNumber}:${startAyah}` */
  id: string;
  studentId: string;
  surahNumber: number;
  startAyah: number;
  endAyah?: number;
  juz: number;
  mode: MistakeMode;
  wrongCount: number;
  lastWrongAt: string;
}
