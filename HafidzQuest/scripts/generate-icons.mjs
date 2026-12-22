// Membuat ikon PWA (192, 512, maskable 512, apple-touch 180) tanpa dependensi luar.
// Jalankan: node scripts/generate-icons.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const SS = 2; // supersampling

const COLORS = {
  ink: [0x1f, 0x1f, 0x29],
  teal: [0x4d, 0xb3, 0xac],
  yellow: [0xff, 0xd9, 0x3d],
  mint: [0xe3, 0xf4, 0xf2],
  white: [0xff, 0xff, 0xff],
  coral: [0xf4, 0x91, 0x8f],
};

function inRoundRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function inCircle(x, y, cx, cy, r) {
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function inPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inCapsule(x, y, x0, y0, x1, y1, r) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
  return (x - (x0 + t * dx)) ** 2 + (y - (y0 + t * dy)) ** 2 <= r * r;
}

// Lampu lentera dalam koordinat 100x100, dipusatkan lalu diskalakan.
function lantern(x, y, scale) {
  const u = 50 + (x - 50) / scale;
  const v = 50 + (y - 50) / scale;
  const ink = COLORS.ink;
  const body = [
    [35, 30],
    [65, 30],
    [61.5, 69],
    [57.5, 76.5],
    [42.5, 76.5],
    [38.5, 69],
  ];
  const capOuter = [37, 21.5, 63, 29.5, 2.6];
  const capInner = [39.2, 23.6, 60.8, 27.4, 1];
  // Gagang atas
  if (inCapsule(u, v, 50, 15, 50, 22.5, 1.7)) return ink;
  // Tutup lentera (teal dengan garis tinta)
  if (inRoundRect(u, v, ...capOuter)) {
    return inRoundRect(u, v, ...capInner) ? COLORS.teal : ink;
  }
  // Badan lentera (kuning dengan garis tinta)
  if (inPolygon(u, v, body)) {
    const inner = [
      [37.4, 32.2],
      [62.6, 32.2],
      [59.3, 68],
      [55.8, 74.2],
      [44.2, 74.2],
      [40.7, 68],
    ];
    return inPolygon(u, v, inner) ? COLORS.yellow : ink;
  }
  // Nyala di tengah
  if (inCircle(u, v, 50, 51, 12.4)) {
    return inCircle(u, v, 50, 51, 9.6) ? COLORS.white : ink;
  }
  // Sinar samping
  if (inCapsule(u, v, 19, 50, 26, 50, 1.7)) return ink;
  if (inCapsule(u, v, 74, 50, 81, 50, 1.7)) return ink;
  if (inCapsule(u, v, 23, 35, 28, 39, 1.7)) return ink;
  if (inCapsule(u, v, 72, 39, 77, 35, 1.7)) return ink;
  // Garis bawah
  if (inCapsule(u, v, 41, 83, 59, 83, 1.8)) return ink;
  return null;
}

function sample(x, y, variant) {
  if (variant === 'maskable') {
    // Latar penuh kuning, lampu di zona aman (80% tengah).
    return lantern(x, y, 0.68) ?? COLORS.teal;
  }
  // Ikon "any" dan apple: bidang mint bergaris tinta, atau penuh untuk apple.
  if (variant === 'apple') {
    return lantern(x, y, 0.86) ?? COLORS.mint;
  }
  // any: sudut transparan di luar bidang membulat
  const outer = inRoundRect(x, y, 3, 3, 97, 97, 24);
  if (!outer) return null;
  const inner = inRoundRect(x, y, 7, 7, 93, 93, 20);
  if (!inner) return COLORS.ink;
  return lantern(x, y, 0.84) ?? COLORS.mint;
}

function render(size, variant) {
  const big = size * SS;
  const acc = new Float64Array(size * size * 4);
  for (let py = 0; py < big; py++) {
    for (let px = 0; px < big; px++) {
      const x = ((px + 0.5) / big) * 100;
      const y = ((py + 0.5) / big) * 100;
      const c = sample(x, y, variant);
      const oy = Math.floor(py / SS);
      const ox = Math.floor(px / SS);
      const i = (oy * size + ox) * 4;
      if (c) {
        acc[i] += c[0];
        acc[i + 1] += c[1];
        acc[i + 2] += c[2];
        acc[i + 3] += 255;
      }
    }
  }
  const n = SS * SS;
  const rgba = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const a = acc[i * 4 + 3] / n;
    // warna sudah dalam kanal premultiplied oleh sampel transparan
    rgba[i * 4] = Math.round(acc[i * 4] / n);
    rgba[i * 4 + 1] = Math.round(acc[i * 4 + 1] / n);
    rgba[i * 4 + 2] = Math.round(acc[i * 4 + 2] / n);
    rgba[i * 4 + 3] = Math.round(a > 0 ? Math.max(a, 255 * (acc[i * 4 + 3] / (255 * n))) : 0);
  }
  return rgba;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const targets = [
  { file: 'icon-192.png', size: 192, variant: 'any' },
  { file: 'icon-512.png', size: 512, variant: 'any' },
  { file: 'icon-maskable-512.png', size: 512, variant: 'maskable' },
  { file: 'apple-touch-icon.png', size: 180, variant: 'apple' },
];

await mkdir(OUT, { recursive: true });
for (const t of targets) {
  const png = encodePng(t.size, render(t.size, t.variant));
  await writeFile(join(OUT, t.file), png);
  console.log(`${t.file}: ${png.length} B`);
}
