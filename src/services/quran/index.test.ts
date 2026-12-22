import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RangeSelection } from '../../types/quiz';
import type { QuranIndex, SurahText } from '../../types/quran';
import { surahRangePortion } from '../../lib/surahRange';

// Memuat data nyata hasil scripts/fetch-quran.mjs; tidak ada teks ayat yang diketik di tes (NFR-13).

function readJson<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(join(process.cwd(), ...parts), 'utf8')) as T;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function loadQuran() {
  vi.resetModules();
  return import('./index');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('bundel Juz 30', () => {
  it('isi bundel identik dengan berkas surat 76-114', () => {
    const bundle = readJson<{ surahs: SurahText[] }>('public', 'data', 'juz30.json');
    expect(bundle.surahs).toHaveLength(39);
    for (let i = 0; i < bundle.surahs.length; i++) {
      const n = 76 + i;
      const single = readJson<SurahText>(
        'public',
        'data',
        'surah',
        `${String(n).padStart(3, '0')}.json`,
      );
      expect(bundle.surahs[i]).toEqual(single);
    }
  });

  it('memuat banyak surat Juz 30 lewat satu permintaan bundel', async () => {
    const bundle = readJson<{ surahs: SurahText[] }>('public', 'data', 'juz30.json');
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input));
        return jsonResponse(bundle);
      }),
    );
    const quran = await loadQuran();
    const [anNaba, anNas] = await Promise.all([quran.getSurahText(78), quran.getSurahText(114)]);
    expect(anNaba.nomor).toBe(78);
    expect(anNas.nomor).toBe(114);
    expect(calls).toEqual(['/data/juz30.json']);
  });

  it('prefetch rentang Juz 30 memakai bundel yang sama saat permainan dimulai', async () => {
    const bundle = readJson<{ surahs: SurahText[] }>('public', 'data', 'juz30.json');
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input));
        return jsonResponse(bundle);
      }),
    );
    const quran = await loadQuran();
    const selection: RangeSelection = { category: 'juz30', juz: 30, portion: '1/2_akhir' };
    quran.prefetchQuranSource(selection);
    const source = await quran.loadQuranSource(selection);
    expect(source.surah(76)?.nomor).toBe(76);
    expect(source.surah(114)?.nomor).toBe(114);
    expect(calls).toEqual(['/data/juz30.json']);
  });

  it('rentang surat memuat surat terpilih beserta tetangga untuk pengecoh', async () => {
    const quran = await loadQuran();
    const juz30 = quran.surahNumbersForSelection({
      category: 'juz30',
      juz: 30,
      portion: surahRangePortion(100, 114),
    });
    expect(juz30[0]).toBe(98);
    expect(juz30[juz30.length - 1]).toBe(114);

    const juz1 = quran.surahNumbersForSelection({
      category: 'juz_lain',
      juz: 1,
      portion: surahRangePortion(1, 2),
    });
    expect(juz1).toEqual([1, 2, 3, 4]);
  });

  it('mengosongkan cache bundel yang gagal agar percobaan berikutnya memuat ulang', async () => {
    const bundle = readJson<{ surahs: SurahText[] }>('public', 'data', 'juz30.json');
    let attempts = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        attempts += 1;
        return attempts === 1 ? jsonResponse({ message: 'gagal' }, 500) : jsonResponse(bundle);
      }),
    );
    const quran = await loadQuran();
    await expect(quran.getSurahText(78)).rejects.toMatchObject({
      name: 'QuranLoadError',
      kind: 'network',
    });
    const surah = await quran.getSurahText(78);
    expect(surah.nomor).toBe(78);
    expect(attempts).toBe(2);
  });

  it('menolak bundel yang tidak lengkap sebagai data rusak', async () => {
    const bundle = readJson<{ surahs: SurahText[] }>('public', 'data', 'juz30.json');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ surahs: bundle.surahs.slice(0, 10) })),
    );
    const quran = await loadQuran();
    await expect(quran.getSurahText(78)).rejects.toMatchObject({
      name: 'QuranLoadError',
      kind: 'invalid',
    });
  });

  it('pratinjau landing memuat satu berkas surat, bukan seluruh bundel', async () => {
    const single = readJson<SurahText>('public', 'data', 'surah', '094.json');
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input));
        return jsonResponse(single);
      }),
    );
    const quran = await loadQuran();
    const ayah = await quran.getAyahPreview(94, 5);
    expect(ayah?.n).toBe(5);
    expect(calls).toEqual(['/data/surah/094.json']);
  });

  it('surat di luar Juz 30 tetap dimuat dari berkasnya sendiri', async () => {
    const single = readJson<SurahText>('public', 'data', 'surah', '001.json');
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input));
        return jsonResponse(single);
      }),
    );
    const quran = await loadQuran();
    const surah = await quran.getSurahText(1);
    expect(surah.nomor).toBe(1);
    expect(calls).toEqual(['/data/surah/001.json']);
  });
});

describe('qari dan font QPC V2', () => {
  it('indeks mencatat Khalifah Al Tunaiji dan QPC V2 Font', () => {
    const index = readJson<QuranIndex>('src', 'data', 'quran-index.json');
    expect(index.qariName).toBe('Khalifah Al Tunaiji');
    expect(index.qari).toBe('khalefa-al-tunaiji');
    expect(index.audioSource).toBe('everyayah.com');
    expect(index.fontName).toBe('QPC V2 Font');
    expect(index.totalAyahs).toBe(6236);
  });

  it('semua ayat memakai audio Khalifah Al Tunaiji dan glyph QPC V2 yang valid', () => {
    const pad3 = (n: number) => String(n).padStart(3, '0');
    let total = 0;
    for (let s = 1; s <= 114; s++) {
      const surah = readJson<SurahText>(
        'public',
        'data',
        'surah',
        `${pad3(s)}.json`,
      );
      for (const ayah of surah.ayat) {
        total++;
        expect(ayah.audio).toBe(
          `https://everyayah.com/data/khalefa_al_tunaiji_64kbps/${pad3(s)}${pad3(ayah.n)}.mp3`,
        );
        expect(Array.isArray(ayah.glyph)).toBe(true);
        expect(ayah.glyph.length).toBeGreaterThan(0);
        for (const run of ayah.glyph) {
          expect(Number.isInteger(run.p)).toBe(true);
          expect(run.p).toBeGreaterThanOrEqual(1);
          expect(run.p).toBeLessThanOrEqual(604);
          expect(run.t.length).toBeGreaterThan(0);
        }
      }
    }
    expect(total).toBe(6236);
  });
});
