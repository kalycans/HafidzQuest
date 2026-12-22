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
  return (
    <Tag dir="rtl" lang="ar" className={className}>
      {hasGlyph ? (
        <>
          <span className="sr-only">{arab}</span>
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
        arab
      )}
    </Tag>
  );
}
