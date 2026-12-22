import type { QuizMode } from '../types/quiz';
import { saveVoiceSubmission } from './db/repository';

export const VOICE_CONFIDENCE_PASS = 0.72;
export const VOICE_CONFIDENCE_LOW = 0.45;
export const VOICE_API_TIMEOUT_MS = 10_000;

export interface VoiceCheckInput {
  sessionId: string;
  questionKey: string;
  mode: QuizMode;
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  expectedText: string;
  audioBlob: Blob | null;
  mimeType: string;
  /** Opsional untuk testing: override endpoint URL atau status online. */
  apiUrl?: string;
  isOnline?: boolean;
  fetchImpl?: typeof fetch;
  saveOffline?: (input: Parameters<typeof saveVoiceSubmission>[0]) => Promise<unknown>;
}

export type VoiceCheckResult =
  | {
      status: 'auto_correct';
      isCorrect: true;
      confidence: number;
      transcript?: string;
    }
  | {
      status: 'auto_wrong';
      isCorrect: false;
      confidence: number;
      transcript?: string;
    }
  | {
      status: 'uncertain';
      isCorrect: null;
      confidence: number;
      transcript?: string;
      message: string;
    }
  | {
      status: 'offline_fallback' | 'api_fallback';
      isCorrect: null;
      queuedOffline: boolean;
      message: string;
    };

/**
 * Normalisasi teks Arab untuk perbandingan hafalan:
 * - Menghapus harakat/tashkeel, tanda waqaf, dan tatweel
 * - Menyeragamkan variasi Alif (أ إ آ ٱ -> ا), Ta Marbuta (ة -> ه), dan Alif Maksura (ى -> ي)
 * - Merapikan spasi
 */
export function normalizeArabicForComparison(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

/**
 * Menghitung skor kemiripan (0..1) antara teks target & transkrip bacaan Arab.
 */
export function computeArabicSimilarity(expected: string, transcript: string): number {
  const normA = normalizeArabicForComparison(expected);
  const normB = normalizeArabicForComparison(transcript);
  if (!normA && !normB) return 1;
  if (!normA || !normB) return 0;

  const maxLen = Math.max(normA.length, normB.length);
  const charSim = 1 - levenshteinDistance(normA, normB) / maxLen;

  const wordsA = new Set(normA.split(' ').filter(Boolean));
  const wordsB = normB.split(' ').filter(Boolean);
  const matchedWords = wordsB.filter((w) => wordsA.has(w)).length;
  const wordSim = matchedWords / Math.max(wordsA.size, wordsB.length, 1);

  return Math.max(0, Math.min(1, 0.65 * charSim + 0.35 * wordSim));
}

export function evaluateVoiceConfidence(
  confidence: number,
  transcript?: string,
): Extract<VoiceCheckResult, { status: 'auto_correct' | 'auto_wrong' | 'uncertain' }> {
  if (confidence >= VOICE_CONFIDENCE_PASS) {
    return { status: 'auto_correct', isCorrect: true, confidence, transcript };
  }
  if (confidence < VOICE_CONFIDENCE_LOW) {
    return { status: 'auto_wrong', isCorrect: false, confidence, transcript };
  }
  return {
    status: 'uncertain',
    isCorrect: null,
    confidence,
    transcript,
    message: 'Suara kurang jelas terdengar. Kamu bisa coba ulang atau tandai sendiri.',
  };
}

/**
 * Memeriksa rekaman bacaan anak secara hybrid:
 * 1. Jika online & VITE_QURAN_VOICE_API_URL tersedia -> kirim audio + metadata ke server.
 * 2. Jika offline, endpoint belum dikonfigurasi, atau API timeout/error -> simpan ke antrean
 *    Dexie.js dan kembalikan fallback agar alur kuis anak tidak pernah terblokir.
 */
export async function checkVoiceRecitation(input: VoiceCheckInput): Promise<VoiceCheckResult> {
  const endpoint = (input.apiUrl ?? import.meta.env.VITE_QURAN_VOICE_API_URL ?? '').trim();
  const online =
    input.isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
  const persistOffline = input.saveOffline ?? saveVoiceSubmission;

  const queueToDexie = async (): Promise<boolean> => {
    if (!input.audioBlob) return false;
    try {
      await persistOffline({
        sessionId: input.sessionId,
        questionKey: input.questionKey,
        mode: input.mode,
        surah: input.surah,
        ayahStart: input.ayahStart,
        ayahEnd: input.ayahEnd,
        expectedText: input.expectedText,
        mimeType: input.mimeType,
        audioBlob: input.audioBlob,
        status: 'pending',
      });
      return true;
    } catch {
      return false;
    }
  };

  if (!online || !endpoint || !input.audioBlob) {
    const queuedOffline = await queueToDexie();
    return {
      status: 'offline_fallback',
      isCorrect: null,
      queuedOffline,
      message: !online
        ? 'Sedang offline. Rekaman disimpan di perangkat; tandai Benar/Salah untuk lanjut.'
        : 'Pemeriksa suara otomatis belum aktif. Tandai Benar/Salah untuk lanjut.',
    };
  }

  const formData = new FormData();
  const ext = input.mimeType.includes('mp4') ? 'm4a' : 'webm';
  formData.append('audio', input.audioBlob, `recitation.${ext}`);
  formData.append('surah', String(input.surah));
  formData.append('ayah_start', String(input.ayahStart));
  formData.append('ayah_end', String(input.ayahEnd));
  formData.append('expected_text', input.expectedText);
  formData.append('mode', input.mode);

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), VOICE_API_TIMEOUT_MS);
  const fetchFn = input.fetchImpl ?? fetch;

  try {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as {
      confidence?: number;
      similarity?: number;
      transcript?: string;
    };

    const transcript = typeof data.transcript === 'string' ? data.transcript : undefined;
    let confidence =
      typeof data.confidence === 'number'
        ? data.confidence
        : typeof data.similarity === 'number'
          ? data.similarity
          : undefined;

    if (confidence === undefined && transcript !== undefined) {
      confidence = computeArabicSimilarity(input.expectedText, transcript);
    }

    if (confidence === undefined || Number.isNaN(confidence)) {
      throw new Error('Skor kecocokan suara tidak tersedia');
    }

    return evaluateVoiceConfidence(confidence, transcript);
  } catch {
    const queuedOffline = await queueToDexie();
    return {
      status: 'api_fallback',
      isCorrect: null,
      queuedOffline,
      message: 'Pemeriksa suara sedang lambat/sibuk. Tandai Benar/Salah secara manual untuk lanjut.',
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}
