// Ilustrasi garis tinta dengan warna datar dari token desain.
// Semua dekoratif: aria-hidden, tanpa gradien dan tanpa bayangan blur.

interface MarkProps {
  size?: number;
  className?: string;
}

/** Tanda lentera kecil untuk merek HafidzQuest. */
export function BrandMark({ size = 26, className = '' }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <circle cx="14" cy="4" r="2" stroke="#1F1F29" strokeWidth="1.6" />
      <path d="M8 8.5h12l-1.6-2.2H9.6L8 8.5Z" fill="#1F1F29" />
      <path
        d="M9.4 8.5h9.2l2.1 11.5H7.3L9.4 8.5Z"
        fill="#FFF0C5"
        stroke="#1F1F29"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14 11.2l1.2 2.4 2.7.4-2 1.9.5 2.7L14 17.3l-2.4 1.3.5-2.7-2-1.9 2.7-.4L14 11.2Z"
        fill="#FFD93D"
        stroke="#1F1F29"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M8 23h12v2H8z" fill="#1F1F29" />
    </svg>
  );
}

/** Lentera menyala untuk layar hasil. */
export function LitLantern({ size = 46, className = '' }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className={className}>
      <path d="M18 2v3M7.5 5.5l2 2M28.5 5.5l-2 2" stroke="#1F1F29" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="18" cy="7" r="2.2" stroke="#1F1F29" strokeWidth="1.8" />
      <path d="M10.5 12h15l-2-3h-11l-2 3Z" fill="#1F1F29" />
      <path
        d="M12 12h12l2.6 14.5H9.4L12 12Z"
        fill="#FFD93D"
        stroke="#1F1F29"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M18 16l1.5 3 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5L18 16Z"
        fill="#FFF0C5"
        stroke="#1F1F29"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M10 29.5h16V33H10z" fill="#1F1F29" />
    </svg>
  );
}

/** Jalur petualangan: tiga titik warna dan lentera di ujung. */
export function QuestPathIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      width="200"
      height="124"
      viewBox="0 0 200 124"
      fill="none"
      aria-hidden="true"
      className={`max-w-full ${className}`}
    >
      <path
        d="M24 96c26 4 30-30 54-34 22-4 28 24 48 18 18-5 16-38 50-46"
        stroke="#1F1F29"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="1 9"
      />
      {/* Titik 1: teal */}
      <circle cx="30" cy="94" r="16" fill="#4DB3AC" stroke="#1F1F29" strokeWidth="2.2" />
      <path d="M23 94.5l5 5 9-11" stroke="#1F1F29" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      {/* Titik 2: koral */}
      <circle cx="84" cy="64" r="16" fill="#F4918F" stroke="#1F1F29" strokeWidth="2.2" />
      <path d="M78 58l12 12M90 58L78 70" stroke="#1F1F29" strokeWidth="2.6" strokeLinecap="round" />
      {/* Titik 3: kuning */}
      <circle cx="132" cy="78" r="16" fill="#FFD93D" stroke="#1F1F29" strokeWidth="2.2" />
      <path
        d="M132 68l2.8 6 6.6.8-4.9 4.6 1.3 6.4-5.8-3.2-5.8 3.2 1.3-6.4-4.9-4.6 6.6-.8L132 68Z"
        fill="#FFF0C5"
        stroke="#1F1F29"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Lentera tujuan */}
      <circle cx="170" cy="36" r="19" fill="#FFF0C5" stroke="#1F1F29" strokeWidth="2.2" />
      <path d="M170 22v3" stroke="#1F1F29" strokeWidth="2" strokeLinecap="round" />
      <path d="M163.5 29h13l-1.6-2.5h-9.8L163.5 29Z" fill="#1F1F29" />
      <path
        d="M164.5 29h11l2 10h-15l2-10Z"
        fill="#FFD93D"
        stroke="#1F1F29"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M163 42.5h14V46h-14z" fill="#1F1F29" />
      {/* Percikan kecil */}
      <path d="M52 26v8M48 30h8" stroke="#1F1F29" strokeWidth="2" strokeLinecap="round" />
      <path d="M176 84v6M173 87h6" stroke="#1F1F29" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Awan terputus untuk keadaan offline. */
export function CloudOffIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      width="128"
      height="92"
      viewBox="0 0 128 92"
      fill="none"
      aria-hidden="true"
      className={`max-w-full ${className}`}
    >
      <path
        d="M36 68h56c10.5 0 18-7.2 18-16.5C110 42.2 103 35 93.5 34.2 90 22.6 80 15 67.5 15c-12 0-21.5 7.4-25 17.7C32 32 24 39.4 24 49c0 11 5.4 19 12 19Z"
        fill="#FFF0C5"
        stroke="#1F1F29"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="64" cy="48" r="12" fill="#FDE7E7" stroke="#1F1F29" strokeWidth="2.2" />
      <path d="M59 43l10 10M69 43L59 53" stroke="#1F1F29" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 80h32M82 80h32" stroke="#1F1F29" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="2 8" />
    </svg>
  );
}

/** Pita sudut untuk kartu mode: pengait dua titik kuning. */
export function RingConnector({ tone = 'highlight' }: { tone?: 'highlight' | 'primary' }) {
  const dot = tone === 'highlight' ? 'bg-highlight' : 'bg-primary';
  return (
    <div className="z-10 -my-1 flex items-center justify-center gap-10" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col items-center">
          <span className={`ink-border h-3.5 w-3.5 rounded-full ${dot}`} />
          <span className="h-4 w-1 bg-outline" />
          <span className={`ink-border h-3.5 w-3.5 rounded-full ${dot}`} />
        </div>
      ))}
    </div>
  );
}
