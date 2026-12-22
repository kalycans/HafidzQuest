import { describe, expect, it, vi } from 'vitest';
import {
  checkVoiceRecitation,
  computeArabicSimilarity,
  evaluateVoiceConfidence,
  normalizeArabicForComparison,
} from './voiceRecitationChecker';

describe('voiceRecitationChecker', () => {
  it('menormalisasi harakat, waqaf, dan alif pada teks Arab', () => {
    const a = 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ';
    const b = 'قل اعوذ برب الناس';
    expect(normalizeArabicForComparison(a)).toBe(b);
    expect(computeArabicSimilarity(a, b)).toBe(1);
  });

  it('mengevaluasi ambang confidence >= 0.72 benar, < 0.45 salah, dan rentang ragu', () => {
    expect(evaluateVoiceConfidence(0.85).status).toBe('auto_correct');
    expect(evaluateVoiceConfidence(0.72).isCorrect).toBe(true);
    expect(evaluateVoiceConfidence(0.44).status).toBe('auto_wrong');
    expect(evaluateVoiceConfidence(0.3).isCorrect).toBe(false);
    expect(evaluateVoiceConfidence(0.58).status).toBe('uncertain');
    expect(evaluateVoiceConfidence(0.58).isCorrect).toBeNull();
  });

  it('skenario online lolos auto-check dari transkrip / skor API', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ transcript: 'ملك الناس' }),
    }) as unknown as typeof fetch;

    const res = await checkVoiceRecitation({
      sessionId: 's1',
      questionKey: 'sa:114:1',
      mode: 'sambung_ayat',
      surah: 114,
      ayahStart: 2,
      ayahEnd: 2,
      expectedText: 'مَلِكِ النَّاسِ',
      audioBlob: new Blob(['audio'], { type: 'audio/webm' }),
      mimeType: 'audio/webm',
      apiUrl: 'https://voice.example.com/check',
      isOnline: true,
      fetchImpl: mockFetch,
    });

    expect(res.status).toBe('auto_correct');
    expect(res.isCorrect).toBe(true);
  });

  it('skenario online gagal/timeout -> fallback + antre ke Dexie', async () => {
    const saveOffline = vi.fn().mockResolvedValue(undefined);
    const mockFetch = vi.fn().mockRejectedValue(new Error('Network timeout')) as unknown as typeof fetch;

    const res = await checkVoiceRecitation({
      sessionId: 's1',
      questionKey: 'sa:114:1',
      mode: 'sambung_ayat',
      surah: 114,
      ayahStart: 2,
      ayahEnd: 2,
      expectedText: 'مَلِكِ النَّاسِ',
      audioBlob: new Blob(['audio'], { type: 'audio/webm' }),
      mimeType: 'audio/webm',
      apiUrl: 'https://voice.example.com/check',
      isOnline: true,
      fetchImpl: mockFetch,
      saveOffline,
    });

    expect(res.status).toBe('api_fallback');
    expect(res.isCorrect).toBeNull();
    if (res.status === 'api_fallback') {
      expect(res.queuedOffline).toBe(true);
    }
    expect(saveOffline).toHaveBeenCalledTimes(1);
  });

  it('skenario offline -> langsung antre Dexie tanpa memblokir', async () => {
    const saveOffline = vi.fn().mockResolvedValue(undefined);

    const res = await checkVoiceRecitation({
      sessionId: 's1',
      questionKey: 'sa:114:1',
      mode: 'sambung_ayat',
      surah: 114,
      ayahStart: 2,
      ayahEnd: 2,
      expectedText: 'مَلِكِ النَّاسِ',
      audioBlob: new Blob(['audio'], { type: 'audio/webm' }),
      mimeType: 'audio/webm',
      apiUrl: 'https://voice.example.com/check',
      isOnline: false,
      saveOffline,
    });

    expect(res.status).toBe('offline_fallback');
    expect(res.isCorrect).toBeNull();
    if (res.status === 'offline_fallback') {
      expect(res.queuedOffline).toBe(true);
    }
    expect(saveOffline).toHaveBeenCalledTimes(1);
  });
});
