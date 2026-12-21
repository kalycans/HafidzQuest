const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Menghasilkan UUID v4 standar untuk ID profil, sesi, jawaban, dan antrean. */
export function makeUuid(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID().toLowerCase();
  }
  const bytes = new Uint8Array(16);
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** ID unik berawalan untuk kebutuhan tampilan/internal bila diperlukan. */
export function makeId(prefix: string): string {
  return `${prefix}_${makeUuid()}`;
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

function hash32(seed: number, input: string): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Mengubah string apa pun menjadi UUID v4 deterministik yang sah di PostgreSQL. */
export function deterministicUuid(seedText: string): string {
  const a = hash32(0x811c9dc5, `a:${seedText}`).toString(16).padStart(8, '0');
  const b = hash32(0x9e3779b9, `b:${seedText}`).toString(16).padStart(8, '0');
  const c = hash32(0x85ebca6b, `c:${seedText}`).toString(16).padStart(8, '0');
  const d = hash32(0xc2b2ae35, `d:${seedText}`).toString(16).padStart(8, '0');
  const hex = `${a}${b}${c}${d}`;
  const versionChar = '4';
  const variantNibble = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${versionChar}${hex.slice(13, 16)}-${variantNibble}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Memastikan ID profil/sesi kompatibel dengan kolom `uuid` PostgreSQL.
 * Mendukung ID lama berawalan `profil_` / `sesi_` agar data lokal sebelum Tahap 5 tetap sinkron.
 */
export function ensureUuid(rawId: string): string {
  const trimmed = rawId.trim();
  if (isUuid(trimmed)) return trimmed.toLowerCase();
  const idx = trimmed.indexOf('_');
  if (idx !== -1) {
    const rest = trimmed.slice(idx + 1);
    if (isUuid(rest)) return rest.toLowerCase();
  }
  return deterministicUuid(trimmed);
}
