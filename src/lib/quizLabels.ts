import rawIndex from '../data/quran-index.json';
import type { QuranIndex } from '../types/quran';
import type { Category, Portion, QuizMode, RangeSelection, StandardPortion } from '../types/quiz';
import { parseSurahRangePortion } from './surahRange';

// Label antarmuka berbahasa Indonesia untuk mode, porsi, dan tanggal.
// Aturan permainan tetap di features/quiz/logic; berkas ini hanya teks tampilan.

const SURAH_NAMES = (rawIndex as unknown as QuranIndex).surahs;

export const MODE_LABELS: Record<QuizMode, string> = {
  sambung_ayat: 'Sambung Ayat',
  sambung_surat: 'Sambung Surat',
  tebak_surat: 'Tebak Nama Surat',
};

export const MODE_TAGLINES: Record<QuizMode, string> = {
  sambung_ayat: 'Lanjutkan potongan ayat dengan pilihan yang tepat.',
  sambung_surat: 'Hubungkan akhir surat dengan ayat pertama surat berikutnya.',
  tebak_surat: 'Kenali nama surat dari potongan ayat yang tampil.',
};

export const MODE_ICONS: Record<QuizMode, string> = {
  sambung_ayat: 'auto_stories',
  sambung_surat: 'format_list_numbered',
  tebak_surat: 'quiz',
};

/** Kata kerja instruksi di layar permainan. */
export const MODE_INSTRUCTIONS: Record<QuizMode, string> = {
  sambung_ayat: 'Pilih lanjutan ayat yang tepat:',
  sambung_surat: 'Pilih ayat pertama surat berikutnya:',
  tebak_surat: 'Pilih nama surat untuk potongan ayat ini:',
};

export const PORTION_LABELS: Record<StandardPortion, string> = {
  '1/8': '1/8',
  '1/4': '1/4',
  '1/2_awal': '1/2 Awal',
  '1/2_akhir': '1/2 Akhir',
  full: 'Full',
};

export const PORTION_FULL_LABELS: Record<StandardPortion, string> = {
  '1/8': '1/8 bagian',
  '1/4': '1/4 bagian',
  '1/2_awal': '1/2 awal',
  '1/2_akhir': '1/2 akhir',
  full: 'satu juz penuh',
};

function surahRangeLabel(portion: string): string | null {
  const range = parseSurahRangePortion(portion);
  if (!range) return null;
  const from = SURAH_NAMES[range.from - 1]?.name;
  const to = SURAH_NAMES[range.to - 1]?.name;
  if (!from || !to) return null;
  return range.from === range.to ? `QS. ${from}` : `QS. ${from} s.d. QS. ${to}`;
}

export function modeLabel(mode: QuizMode | string | undefined): string {
  if (mode === 'sambung_ayat' || mode === 'sambung_surat' || mode === 'tebak_surat') {
    return MODE_LABELS[mode];
  }
  return 'Kuis';
}

export function modeIcon(mode: QuizMode): string {
  return MODE_ICONS[mode];
}

export function modeDescription(mode: QuizMode): string {
  return MODE_TAGLINES[mode];
}

export function modeInstruction(mode: QuizMode): string {
  return MODE_INSTRUCTIONS[mode];
}

export function portionLabel(portion: Portion | string): string {
  if (portion === '1/8' || portion === '1/4' || portion === '1/2_awal' || portion === '1/2_akhir' || portion === 'full') {
    return PORTION_LABELS[portion];
  }
  return surahRangeLabel(portion) ?? String(portion);
}

export function categoryLabel(category: Category): string {
  if (category === 'juz30') return 'Juz 30';
  if (category === 'custom') return 'Juz & Surat';
  return 'Juz 1-29';
}

export function selectionTitle(selection: RangeSelection): string {
  if (selection.category === 'juz30') {
    return `Juz 'Amma (Juz 30) · ${portionLabel(selection.portion)}`;
  }
  if (selection.category === 'custom') {
    const endJuz = selection.endJuz ?? selection.juz;
    return endJuz === selection.juz
      ? `Juz ${selection.juz} (Rentang Surat)`
      : `Juz ${selection.juz}–${endJuz}`;
  }
  return `Juz ${selection.juz} · ${portionLabel(selection.portion)}`;
}

export function selectionShort(selection: RangeSelection): string {
  if (selection.category === 'juz30') return `Juz 30 ${portionLabel(selection.portion)}`;
  if (selection.category === 'custom') {
    const endJuz = selection.endJuz ?? selection.juz;
    return endJuz === selection.juz ? `Juz ${selection.juz} Pilihan` : `Juz ${selection.juz}–${endJuz}`;
  }
  return `Juz ${selection.juz} ${portionLabel(selection.portion)}`;
}

/** Format tanggal perangkat, mis. "21 Des 2026". */
export function formatDateId(iso: string | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

/** Inisial untuk avatar bulat: huruf pertama nama tampil. */
export function initialOf(name: string): string {
  const trimmed = name.trim();
  return trimmed ? Array.from(trimmed)[0].toUpperCase() : '?';
}

/** Mendeteksi format username bertanda suffix angka seperti `aira_0001`. */
export function isSuffixedUsername(value: string | undefined | null): boolean {
  if (!value) return false;
  return /^[a-z0-9_]+_[0-9]{2,}$/i.test(value.trim());
}

export interface StudentNameFields {
  nama_panggilan?: string | null;
  namaPanggilan?: string | null;
  nickname?: string | null;
  full_name?: string | null;
  fullName?: string | null;
  username?: string | null;
}

/**
 * Menentukan nama tampil santri:
 * 1. nickname / nama_panggilan (bukan string kosong dan bukan format `*_0001`)
 * 2. fallback ke full_name / fullName
 * 3. fallback terakhir ke username
 */
export function getStudentDisplayName(student: StudentNameFields | null | undefined): string {
  if (!student) return 'Santri';
  const panggilan = (student.nickname ?? student.nama_panggilan ?? student.namaPanggilan ?? '').trim();
  if (panggilan.length > 0 && !isSuffixedUsername(panggilan)) {
    return panggilan;
  }
  const full = (student.full_name ?? student.fullName ?? '').trim();
  if (full.length > 0 && !isSuffixedUsername(full)) {
    return full;
  }
  return (student.username ?? '').trim() || 'Santri';
}

export const displayNameOf = getStudentDisplayName;
