import type { SurahRangePortion } from '../types/quiz';

// Bentuk portion rentang surat: "surat:<awal>-<akhir>", mis. "surat:78-84".

const SURAH_RANGE_PATTERN = /^surat:(\d{1,3})-(\d{1,3})$/;

export interface SurahRange {
  from: number;
  to: number;
}

export function surahRangePortion(from: number, to: number): SurahRangePortion {
  return `surat:${from}-${to}`;
}

export function parseSurahRangePortion(portion: string): SurahRange | null {
  const match = SURAH_RANGE_PATTERN.exec(portion);
  if (!match) return null;
  const from = Number(match[1]);
  const to = Number(match[2]);
  if (!Number.isInteger(from) || !Number.isInteger(to)) return null;
  if (from < 1 || to > 114 || from > to) return null;
  return { from, to };
}

export function isSurahRangePortion(portion: string): portion is SurahRangePortion {
  return parseSurahRangePortion(portion) !== null;
}
