import { CheckCircle2, XCircle } from 'lucide-react';
import { AyahText } from '../../../components/AyahText';
import type { Option } from '../../../types/quiz';

interface AnswerOptionRowProps {
  option: Option;
  /** Huruf pilihan: A, B, C, D. */
  letter: string;
  answered: boolean;
  isCorrectOption: boolean;
  isSelected: boolean;
  playing: boolean;
  /** Setelah menjawab, tombol audio pilihan lain tampil putih agar fokus ke jawaban. */
  mutedAudio: boolean;
  onPlay: () => void;
  onChoose: () => void;
}

function OptionText({ option }: { option: Option }) {
  if (option.kind === 'ayah') {
    return (
      <AyahText
        as="span"
        arab={option.text}
        glyph={option.glyph}
        className="ayah flex-1 text-right"
      />
    );
  }
  return <span className="flex-1 text-right font-title text-title-md text-on-surface">{option.text}</span>;
}

interface AudioButtonProps {
  letter: string;
  playing: boolean;
  muted: boolean;
  onPlay: () => void;
}

function OptionAudioButton({ letter, playing, muted, onPlay }: AudioButtonProps) {
  const bg = playing ? 'bg-highlight' : muted ? 'bg-surface' : 'bg-yellow-surface';
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={playing ? `Hentikan audio pilihan ${letter}` : `Putar audio pilihan ${letter}`}
      aria-pressed={playing}
      className={`press ink-border relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${bg}`}
    >
      <span className="material-symbols-outlined text-[22px] leading-none text-on-surface" aria-hidden="true">
        {playing ? 'stop' : 'volume_up'}
      </span>
    </button>
  );
}

/**
 * Satu baris pilihan jawaban. Sebelum menjawab, tombol audio (bila ada) terpisah
 * dari tombol memilih; teks ayat RTL dan huruf pilihan ada di kanan.
 * Setelah menjawab, ikon ceklist hijau / silang merah besar (48px) tampil di slot
 * badge status kanan tanpa menumpuk di atas tombol audio atau teks Arab.
 */
export function AnswerOptionRow({
  option,
  letter,
  answered,
  isCorrectOption,
  isSelected,
  playing,
  mutedAudio,
  onPlay,
  onChoose,
}: AnswerOptionRowProps) {
  const isWrongSelected = answered && isSelected && !isCorrectOption;
  const hasAudio = Boolean(option.audio);

  const rowTone = !answered
    ? 'ink-border bg-surface'
    : isCorrectOption
      ? 'border-2 border-emerald-600 bg-emerald-50 ink-stack-shadow-sm'
      : isWrongSelected
        ? 'border-2 border-rose-600 bg-rose-50'
        : 'ink-border bg-surface opacity-75';

  const badgeTone = 'bg-mint-surface text-on-mint-surface';

  const statusText = !answered
    ? ''
    : isCorrectOption
      ? 'Jawaban benar'
      : isWrongSelected
        ? 'Pilihanmu belum tepat'
        : 'Bukan jawaban';

  if (!answered) {
    return (
      <div className={`flex min-h-14 w-full items-center gap-gutter-sm rounded-card p-1.5 ${rowTone}`}>
        {hasAudio ? (
          <OptionAudioButton letter={letter} playing={playing} muted={false} onPlay={onPlay} />
        ) : (
          <span
            className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-yellow-surface"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[22px] leading-none text-on-surface">menu_book</span>
          </span>
        )}
        <button
          type="button"
          onClick={onChoose}
          className="press flex min-h-12 flex-1 items-center justify-between gap-gutter-md rounded-field px-2 py-2 text-left hover:bg-mint-surface"
        >
          <OptionText option={option} />
          <span
            className={`ink-border inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-label text-label-lg ${badgeTone}`}
            aria-hidden="true"
          >
            {letter}
          </span>
          <span className="sr-only">Pilih jawaban {letter}</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`flex min-h-14 w-full items-center gap-gutter-sm rounded-card p-1.5 ${rowTone}`}>
      {/* Tombol audio tetap bersih tanpa ikon bertumpuk di atasnya */}
      {hasAudio ? (
        <OptionAudioButton letter={letter} playing={playing} muted={mutedAudio} onPlay={onPlay} />
      ) : (
        <span
          className="ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-yellow-surface"
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[22px] leading-none text-on-surface">menu_book</span>
        </span>
      )}

      <div className="flex min-h-12 flex-1 items-center justify-between gap-gutter-md px-2 py-2">
        <OptionText option={option} />

        {/* Slot badge status khusus di sisi kanan agar tidak menutupi teks Arab atau tombol audio */}
        {isCorrectOption ? (
          <span
            className="animate-hq-pop inline-flex h-12 w-12 shrink-0 items-center justify-center"
            aria-hidden="true"
          >
            <CheckCircle2 className="h-12 w-12 text-emerald-600" strokeWidth={2.5} />
          </span>
        ) : isWrongSelected ? (
          <span
            className="animate-hq-shake inline-flex h-12 w-12 shrink-0 items-center justify-center"
            aria-hidden="true"
          >
            <XCircle className="h-12 w-12 text-rose-600" strokeWidth={2.5} />
          </span>
        ) : (
          <span
            className="ink-border inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface font-label text-label-lg text-on-surface-variant"
            aria-hidden="true"
          >
            {letter}
          </span>
        )}
      </div>
      <span className="sr-only">{statusText}</span>
    </div>
  );
}
