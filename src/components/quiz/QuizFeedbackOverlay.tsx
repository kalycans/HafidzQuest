interface QuizFeedbackOverlayProps {
  visible: boolean;
  isCorrect: boolean;
}

/**
 * Overlay feedback 2D/3D besar di tengah layar (~1/2 lebar layar HP)
 * saat jawaban disubmit. Menggunakan pointer-events-none agar tidak menghalangi
 * tombol Lanjut dan otomatis memudar dalam ~1.2 detik.
 */
export function QuizFeedbackOverlay({ visible, isCorrect }: QuizFeedbackOverlayProps) {
  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-page-margin"
    >
      <div className="animate-hq-overlay flex flex-col items-center gap-gutter-md">
        {isCorrect ? (
          <div className="relative flex w-[min(50vw,220px)] flex-col items-center">
            <svg
              viewBox="0 0 160 160"
              className="h-auto w-full drop-shadow-[0_12px_16px_rgba(0,0,0,0.28)]"
            >
              {/* Lapisan 3D bawah */}
              <circle cx="80" cy="88" r="66" fill="#15803D" stroke="#1F1F29" strokeWidth="6" />
              {/* Permukaan utama hijau */}
              <circle cx="80" cy="76" r="66" fill="#16A34A" stroke="#1F1F29" strokeWidth="6" />
              {/* Kilau atas 2D/3D */}
              <path
                d="M 42 46 A 50 50 0 0 1 118 46"
                fill="none"
                stroke="#86EFAC"
                strokeWidth="6"
                strokeLinecap="round"
              />
              {/* Ikon ceklist tebal */}
              <path
                d="M 48 78 L 70 100 L 114 54"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="15"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="ink-border ink-stack-shadow-sm -mt-3 rounded-full bg-emerald-600 px-gutter-lg py-gutter-xs font-display text-headline-md text-white">
              MasyaAllah!
            </span>
          </div>
        ) : (
          <div className="relative flex w-[min(50vw,220px)] flex-col items-center">
            <svg
              viewBox="0 0 160 160"
              className="h-auto w-full drop-shadow-[0_12px_16px_rgba(0,0,0,0.28)]"
            >
              {/* Lapisan 3D bawah */}
              <circle cx="80" cy="88" r="66" fill="#991B1B" stroke="#1F1F29" strokeWidth="6" />
              {/* Permukaan utama merah */}
              <circle cx="80" cy="76" r="66" fill="#DC2626" stroke="#1F1F29" strokeWidth="6" />
              {/* Kilau atas 2D/3D */}
              <path
                d="M 42 46 A 50 50 0 0 1 118 46"
                fill="none"
                stroke="#FCA5A5"
                strokeWidth="6"
                strokeLinecap="round"
              />
              {/* Ikon silang tebal */}
              <path
                d="M 54 50 L 106 102 M 106 50 L 54 102"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="15"
                strokeLinecap="round"
              />
            </svg>
            <span className="ink-border ink-stack-shadow-sm -mt-3 rounded-full bg-rose-600 px-gutter-lg py-gutter-xs font-display text-headline-md text-white">
              Oh no...
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
