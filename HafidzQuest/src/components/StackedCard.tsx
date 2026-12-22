import type { ElementType, ReactNode } from 'react';

export type StackOffset = 'highlight' | 'primary' | 'accent' | 'mint' | 'yellow' | 'pink';

const OFFSET_BG: Record<StackOffset, string> = {
  highlight: 'bg-highlight',
  primary: 'bg-primary',
  accent: 'bg-accent',
  mint: 'bg-mint-surface',
  yellow: 'bg-yellow-surface',
  pink: 'bg-pink-surface',
};

interface StackedCardProps {
  children: ReactNode;
  /** Warna lapisan belakang yang bergeser. */
  offset?: StackOffset;
  /** Kelas untuk lapisan depan (latar, padding, susunan). */
  className?: string;
  /** Elemen lapisan depan; default div. */
  as?: ElementType;
  /** Geser lapisan belakang; default 6 px ke kanan-bawah. */
  offsetClassName?: string;
  ariaLabel?: string;
}

/**
 * Kartu bertumpuk: lapisan belakang bergeser 6-8 px dengan garis tinta.
 * Lapisan belakang selalu aria-hidden agar tidak dibacakan pembaca layar.
 */
export function StackedCard({
  children,
  offset = 'highlight',
  className = '',
  as: Tag = 'div',
  offsetClassName = 'translate-x-1.5 translate-y-1.5',
  ariaLabel,
}: StackedCardProps) {
  return (
    <div className="relative w-full">
      <div
        className={`absolute inset-0 rounded-card ink-border ${OFFSET_BG[offset]} ${offsetClassName}`}
        aria-hidden="true"
      />
      <Tag aria-label={ariaLabel} className={`relative rounded-card ink-border ${className}`}>
        {children}
      </Tag>
    </div>
  );
}
