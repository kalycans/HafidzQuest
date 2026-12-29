import { Fragment } from 'react';
import type { GlyphRun } from '../types/quran';

interface AyahTextProps {
  /** Teks Arab asli dari API (untuk pembaca layar dan cadangan bila glyph belum ada). */
  arab: string;
  /** Kode glyph QPC V2 beserta halaman mushafnya. */
  glyph?: GlyphRun[];
  className?: string;
  as?: 'p' | 'span';
}

/**
 * Menampilkan ayat dengan QPC V2 Font sesuai halaman mushaf. Bila data glyph
 * belum tersedia (mis. sesi lama tersimpan), teks Arab asli tetap ditampilkan.
 */
export function AyahText({ arab, glyph, className, as = 'p' }: AyahTextProps) {
  const Tag = as;
  const hasGlyph = Array.isArray(glyph) && glyph.length > 0;
  // Pastikan tanda akhir ayat (۝) tampil polos tanpa angka ayat bila ada di teks Unicode.
  const plainArab = arab.replace(/(\u06DD)[\u0660-\u0669\u06F0-\u06F90-9]+/g, '$1');
  return (
    <Tag dir="rtl" lang="ar" className={className}>
      {hasGlyph ? (
        <>
          <span className="sr-only">{plainArab}</span>
          <span aria-hidden="true">
            {glyph.map((run, index) => (
              <Fragment key={`${run.p}:${index}`}>
                {index > 0 ? ' ' : null}
                <span style={{ fontFamily: `"QPC V2 p${run.p}", var(--font-ayah)` }}>
                  {run.t}
                </span>
              </Fragment>
            ))}
          </span>
        </>
      ) : (
        plainArab
      )}
    </Tag>
  );
}
