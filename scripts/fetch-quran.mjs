// Mengambil data acuan Al-Qur'an dari API lalu menyimpannya sebagai berkas statis.
// Sumber teks & terjemahan: EQuran.id API v2. Metadata juz/rub': Al Quran Cloud.
// Audio per ayat: EveryAyah (qari Khalifah Al Tunaiji, 64 kbps).
// Teks glyph & nomor halaman QPC V2: Quran.com API v4; font QPC V2 per halaman:
// Quran Foundation. Teks ayat tidak pernah diketik di sini; semuanya berasal
// dari respons API (NFR-13).
// Jalankan: node scripts/fetch-quran.mjs
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = join(ROOT, 'public', 'data');
const SURAH_DIR = join(DATA_DIR, 'surah');
const JUZ30_BUNDLE_FILE = join(DATA_DIR, 'juz30.json');
const JUZ30_FIRST = 76;
const JUZ30_LAST = 114;
const QARI = 'khalefa-al-tunaiji';
const QARI_NAME = 'Khalifah Al Tunaiji';
const AUDIO_BASE = 'https://everyayah.com/data/khalefa_al_tunaiji_64kbps/';
const QPC_PAGES = 604;
const FONT_BASE = 'https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/';
const EQURAN = 'https://equran.id/api/v2';
const ALQURAN_CLOUD = 'https://api.alquran.cloud/v1';
const QURAN_COM = 'https://api.quran.com/api/v4';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 4) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} untuk ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      await sleep(400 * (i + 1));
    }
  }
  throw lastErr;
}

async function getText(url, tries = 4) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} untuk ${url}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      await sleep(400 * (i + 1));
    }
  }
  throw lastErr;
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function pad3(n) {
  return String(n).padStart(3, '0');
}

function audioFileFor(s, a) {
  return `${pad3(s)}${pad3(a)}.mp3`;
}

function audioUrlFor(s, a) {
  return `${AUDIO_BASE}${audioFileFor(s, a)}`;
}

/**
 * Mengunduh kode glyph QPC V2 per ayat (word_fields=code_v2 + page_number) dari
 * Quran.com API v4. Setiap ayat disimpan sebagai deretan run { p, t } agar ayat
 * yang melintasi batas halaman tetap memakai font halaman yang tepat.
 */
async function fetchQpcV2Glyphs() {
  console.log('Mengambil kode glyph QPC V2 dari Quran.com ...');
  const bySurah = new Map();
  await mapPool(
    Array.from({ length: 114 }, (_, i) => i + 1),
    6,
    async (nomor) => {
      const verses = [];
      let page = 1;
      let nextPage = 1;
      while (nextPage) {
        const url =
          `${QURAN_COM}/verses/by_chapter/${nomor}?words=true&word_fields=code_v2` +
          `&fields=text_qpc_hafs&per_page=300&page=${page}`;
        const res = await getJson(url);
        if (!Array.isArray(res.verses) || res.verses.length === 0) {
          throw new Error(`Glyph QPC V2 surat ${nomor} gagal diambil`);
        }
        verses.push(...res.verses);
        nextPage = res.pagination?.next_page ?? null;
        page += 1;
      }
      verses.sort((x, y) => x.verse_number - y.verse_number);
      const byAyah = new Map();
      for (const verse of verses) {
        if (!Array.isArray(verse.words) || verse.words.length === 0) {
          throw new Error(`Kata QPC V2 tidak lengkap di ${verse.verse_key}`);
        }
        // Jangan sertakan glyph penanda akhir ayat (char_type_name "end") agar
        // nomor ayat tidak tampil di soal maupun pilihan jawaban.
        const words = [...verse.words]
          .filter((word) => word.char_type_name !== 'end')
          .sort((x, y) => x.position - y.position);
        if (words.length === 0) {
          throw new Error(`Kata QPC V2 kosong di ${verse.verse_key}`);
        }
        const runs = [];
        for (const word of words) {
          const t = word.code_v2;
          const p = word.page_number;
          if (typeof t !== 'string' || t.length === 0) {
            throw new Error(`Kode glyph QPC V2 kosong di ${verse.verse_key}:${word.position}`);
          }
          if (!Number.isInteger(p) || p < 1 || p > QPC_PAGES) {
            throw new Error(`Halaman QPC V2 tidak valid di ${verse.verse_key}:${word.position}: ${p}`);
          }
          const last = runs[runs.length - 1];
          if (last && last.p === p) last.t += ` ${t}`;
          else runs.push({ p, t });
        }
        byAyah.set(verse.verse_number, runs);
      }
      bySurah.set(nomor, byAyah);
    },
  );
  return bySurah;
}

async function fetchAudioChecksums() {
  // Daftar MD5 resmi EveryAyah memuat seluruh berkas audio yang tersedia.
  const text = await getText(`${AUDIO_BASE}000_checksum.md5`);
  const available = new Set();
  for (const line of text.split(/\r?\n/)) {
    const match = line.trim().match(/^[0-9a-f]{32}\s+(\d{6}\.mp3)$/i);
    if (match) available.add(match[1]);
  }
  if (available.size !== 6236) {
    throw new Error(`Daftar checksum audio EveryAyah tidak lengkap (${available.size} berkas)`);
  }
  return available;
}

function compactSurah(s, glyphByAyah, audioAvailable) {
  if (!glyphByAyah || glyphByAyah.size !== s.jumlahAyat) {
    throw new Error(
      `Jumlah glyph QPC V2 surat ${s.nomor} tidak cocok: ${glyphByAyah?.size ?? 0} dari ${s.jumlahAyat}`,
    );
  }
  return {
    nomor: s.nomor,
    namaLatin: s.namaLatin,
    arti: s.arti,
    jumlahAyat: s.jumlahAyat,
    tempatTurun: s.tempatTurun,
    ayat: s.ayat.map((a) => {
      if (!a.teksArab || !a.teksIndonesia) {
        throw new Error(`Teks tidak lengkap di ${s.nomor}:${a.nomorAyat}`);
      }
      const file = audioFileFor(s.nomor, a.nomorAyat);
      if (!audioAvailable.has(file)) {
        throw new Error(`Audio qari ${QARI_NAME} tidak ada di ${s.nomor}:${a.nomorAyat} (${file})`);
      }
      const glyph = glyphByAyah.get(a.nomorAyat);
      if (!Array.isArray(glyph) || glyph.length === 0) {
        throw new Error(`Glyph QPC V2 tidak ada di ${s.nomor}:${a.nomorAyat}`);
      }
      return {
        n: a.nomorAyat,
        arab: a.teksArab,
        latin: a.teksLatin ?? '',
        arti: a.teksIndonesia,
        glyph,
        audio: audioUrlFor(s.nomor, a.nomorAyat),
      };
    }),
  };
}

async function writeQpcV2FontCss() {
  const lines = [
    '/* QPC V2 Font (KFGQPC) — satu berkas WOFF2 per halaman mushaf (1-604). */',
    '/* Dibangkitkan oleh scripts/fetch-quran.mjs; jangan disunting manual. */',
  ];
  for (let p = 1; p <= QPC_PAGES; p++) {
    lines.push(
      `@font-face { font-family: "QPC V2 p${p}"; src: url("${FONT_BASE}p${p}.woff2") format("woff2"); font-weight: 400; font-style: normal; font-display: swap; }`,
    );
  }
  await mkdir(join(ROOT, 'src', 'styles'), { recursive: true });
  await writeFile(join(ROOT, 'src', 'styles', 'qpc-v2.css'), `${lines.join('\n')}\n`, 'utf8');
}

async function fetchMeta() {
  // 1. Daftar surat (metadata nama & jumlah ayat)
  const list = await getJson(`${EQURAN}/surat`);
  if (list.code !== 200 || !Array.isArray(list.data) || list.data.length !== 114) {
    throw new Error('Daftar surat EQuran.id tidak lengkap');
  }
  const listByNumber = new Map(list.data.map((s) => [s.nomor, s]));

  // 2. Kode glyph QPC V2 dan daftar checksum audio qari
  const glyphs = await fetchQpcV2Glyphs();
  const audioAvailable = await fetchAudioChecksums();

  // 3. Detail tiap surat (teks, terjemah) dari EQuran.id
  console.log('Mengambil 114 surat dari EQuran.id ...');
  let done = 0;
  const surahs = await mapPool(
    Array.from({ length: 114 }, (_, i) => i + 1),
    6,
    async (nomor) => {
      const res = await getJson(`${EQURAN}/surat/${nomor}`);
      if (res.code !== 200 || !res.data?.ayat) throw new Error(`Surat ${nomor} gagal diambil`);
      const s = compactSurah(res.data, glyphs.get(nomor), audioAvailable);
      if (s.ayat.length !== listByNumber.get(nomor).jumlahAyat) {
        throw new Error(`Jumlah ayat ${nomor} tidak cocok dengan daftar surat`);
      }
      done++;
      if (done % 20 === 0) console.log(`  ${done}/114 surat`);
      return s;
    },
  );
  surahs.sort((a, b) => a.nomor - b.nomor);

  // 4. Metadata juz & rub' dari Al Quran Cloud (hanya untuk batas, bukan teks tampil)
  console.log('Mengambil metadata juz/rub\' dari Al Quran Cloud ...');
  const juzRaw = await mapPool(
    Array.from({ length: 30 }, (_, i) => i + 1),
    4,
    async (juz) => {
      const res = await getJson(`${ALQURAN_CLOUD}/juz/${juz}/quran-uthmani`);
      if (res.code !== 200 || !res.data?.ayahs) throw new Error(`Juz ${juz} gagal diambil`);
      return res.data.ayahs;
    },
  );

  // Susun daftar ayat berurutan dari data EQuran.id untuk memvalidasi cakupan rub'.
  const order = [];
  for (const s of surahs) for (const a of s.ayat) order.push([s.nomor, a.n]);

  const rubMap = new Map();
  for (const ayahs of juzRaw) {
    let prevRub = 0;
    for (const a of ayahs) {
      const rub = a.hizbQuarter;
      const key = `${a.surah.number}:${String(a.numberInSurah).padStart(3, '0')}`;
      if (!Number.isInteger(rub) || rub < 1 || rub > 240) {
        throw new Error(`hizbQuarter tidak valid di ${key}: ${rub}`);
      }
      if (!rubMap.has(rub)) {
        rubMap.set(rub, { rub, juz: a.juz, start: [a.surah.number, a.numberInSurah], end: null, count: 0 });
      }
      const r = rubMap.get(rub);
      const expectedJuz = Math.ceil(rub / 8);
      if (r.juz !== expectedJuz || a.juz !== expectedJuz) {
        throw new Error(`Rub' ${rub} tidak cocok dengan juz ${a.juz}`);
      }
      if (rub !== prevRub && prevRub !== 0 && rub !== prevRub + 1) {
        throw new Error(`Rub' tidak berurutan: ${prevRub} -> ${rub}`);
      }
      prevRub = rub;
      r.end = [a.surah.number, a.numberInSurah];
      r.count++;
    }
  }
  // Cek rub' berurutan dan menutup seluruh 6236 ayat tanpa celah.
  const rubs = [...rubMap.values()].sort((a, b) => a.rub - b.rub);
  if (rubs.length !== 240) throw new Error(`Jumlah rub' ${rubs.length}, seharusnya 240`);
  let idx = 0;
  for (const r of rubs) {
    if (r.juz !== Math.ceil(r.rub / 8)) throw new Error(`Rub' ${r.rub} di juz yang salah`);
    for (let i = 0; i < r.count; i++) {
      const [s, a] = order[idx++];
      if (i === 0 && (s !== r.start[0] || a !== r.start[1])) {
        throw new Error(`Awal rub' ${r.rub} tidak cocok`);
      }
    }
    const [es, ea] = order[idx - 1];
    if (es !== r.end[0] || ea !== r.end[1]) throw new Error(`Akhir rub' ${r.rub} tidak cocok`);
  }
  if (idx !== order.length) throw new Error(`Rub' tidak menutup semua ayat: ${idx} dari ${order.length}`);

  // 5. Ayat kembar (teks persis sama di lebih dari satu tempat) - BR-05
  const textMap = new Map();
  for (const s of surahs) {
    for (const a of s.ayat) {
      const key = a.arab;
      if (!textMap.has(key)) textMap.set(key, []);
      textMap.get(key).push([s.nomor, a.n]);
    }
  }
  const duplicateAyahs = [];
  const duplicateGroups = [];
  for (const group of textMap.values()) {
    if (group.length > 1) {
      duplicateGroups.push(group);
      for (const ref of group) duplicateAyahs.push(ref);
    }
  }
  duplicateAyahs.sort((x, y) => x[0] - y[0] || x[1] - y[1]);

  // 6. Basmalah pembuka - BR-06. Bandingkan ayat pertama tiap surat dengan teks 1:1.
  const fatihah1 = surahs[0].ayat[0].arab.trim();
  const basmalahAyahs = [];
  for (const s of surahs) {
    const first = s.ayat[0].arab.trim();
    if (first === fatihah1) basmalahAyahs.push([s.nomor, 1]);
    // Pada EQuran.id basmalah tidak ditempel di depan ayat pertama surat lain.
    if (s.nomor !== 1 && first.startsWith(fatihah1)) {
      throw new Error(`Surat ${s.nomor} ayat 1 tampaknya diawali basmalah; periksa aturan BR-06`);
    }
  }

  const index = {
    source: 'equran.id',
    sourceUrl: EQURAN,
    qari: QARI,
    qariName: QARI_NAME,
    audioSource: 'everyayah.com',
    audioSourceUrl: AUDIO_BASE,
    fontName: 'QPC V2 Font',
    fontSource: 'quran.foundation',
    fontSourceUrl: FONT_BASE,
    glyphSource: 'api.quran.com',
    metaSource: 'alquran.cloud',
    generatedAt: new Date().toISOString(),
    totalAyahs: order.length,
    surahs: surahs.map((s) => ({
      n: s.nomor,
      name: s.namaLatin,
      arti: s.arti,
      count: s.jumlahAyat,
      place: s.tempatTurun,
    })),
    rubs: rubs.map((r) => ({ rub: r.rub, juz: r.juz, start: r.start, end: r.end, count: r.count })),
    duplicateAyahs,
    duplicateGroups,
    basmalahAyahs,
  };
  return { surahs, index };
}

async function main() {
  const { surahs, index } = await fetchMeta();

  await rm(SURAH_DIR, { recursive: true, force: true });
  await mkdir(SURAH_DIR, { recursive: true });

  for (const s of surahs) {
    const file = join(SURAH_DIR, `${pad3(s.nomor)}.json`);
    await writeFile(file, JSON.stringify(s), 'utf8');
  }
  // Bundel Juz 30 agar permainan pertama cukup memuat satu berkas, bukan 39 berkas terpisah.
  const juz30Surahs = surahs.filter((s) => s.nomor >= JUZ30_FIRST && s.nomor <= JUZ30_LAST);
  if (juz30Surahs.length !== JUZ30_LAST - JUZ30_FIRST + 1) {
    throw new Error('Data Juz 30 tidak lengkap untuk bundel');
  }
  await writeFile(JUZ30_BUNDLE_FILE, JSON.stringify({ surahs: juz30Surahs }), 'utf8');
  await mkdir(join(ROOT, 'src', 'data'), { recursive: true });
  await writeFile(join(ROOT, 'src', 'data', 'quran-index.json'), JSON.stringify(index), 'utf8');
  await writeQpcV2FontCss();
  await rm(join(DATA_DIR, 'index.json'), { force: true });

  console.log('Selesai:');
  console.log(`  surat      : ${surahs.length} (bundel Juz 30: surat ${JUZ30_FIRST}-${JUZ30_LAST})`);
  console.log(`  total ayat : ${index.totalAyahs}`);
  console.log(`  qari       : ${index.qariName} (${index.audioSource})`);
  console.log(`  font       : ${index.fontName} (${QPC_PAGES} halaman)`);
  console.log(`  rub'       : ${index.rubs.length}`);
  console.log(`  ayat kembar: ${index.duplicateAyahs.length} ayat dalam ${index.duplicateGroups.length} kelompok`);
  console.log(`  basmalah   : ${JSON.stringify(index.basmalahAyahs)}`);
}

main().catch((err) => {
  console.error('GAGAL:', err);
  process.exitCode = 1;
});
