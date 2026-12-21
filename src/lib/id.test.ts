import { describe, expect, it } from 'vitest';
import { deterministicUuid, ensureUuid, isUuid, makeId, makeUuid } from './id';

describe('id helpers (UUID kompatibel PostgreSQL)', () => {
  it('makeUuid menghasilkan UUID v4 yang valid dan unik', () => {
    const a = makeUuid();
    const b = makeUuid();
    expect(isUuid(a)).toBe(true);
    expect(isUuid(b)).toBe(true);
    expect(a).not.toBe(b);
  });

  it('makeId membuat ID berawalan dengan bagian UUID yang valid', () => {
    const id = makeId('profil');
    expect(id.startsWith('profil_')).toBe(true);
    expect(isUuid(id.slice('profil_'.length))).toBe(true);
  });

  it('deterministicUuid konsisten dan selalu berbentuk UUID v4 RFC 4122', () => {
    const first = deterministicUuid('sesi-lama-42');
    const second = deterministicUuid('sesi-lama-42');
    const other = deterministicUuid('sesi-lama-43');

    expect(isUuid(first)).toBe(true);
    expect(first).toBe(second);
    expect(first).not.toBe(other);
    expect(first[14]).toBe('4');
    expect(['8', '9', 'a', 'b']).toContain(first[19]);
  });

  it('ensureUuid menormalkan UUID, melepas awalan lama, atau mengonversi ID lama', () => {
    const rawUuid = 'A1B2C3D4-E5F6-4789-8ABC-DEF012345678';
    expect(ensureUuid(rawUuid)).toBe(rawUuid.toLowerCase());
    expect(ensureUuid(`profil_${rawUuid}`)).toBe(rawUuid.toLowerCase());

    const legacy = ensureUuid('sesi_lama_1700000000');
    expect(isUuid(legacy)).toBe(true);
    expect(ensureUuid('sesi_lama_1700000000')).toBe(legacy);
  });
});
