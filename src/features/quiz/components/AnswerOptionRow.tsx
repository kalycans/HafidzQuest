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
 * Setelah menjawab, status benar/salah ditandai ikon + warna + teks pembaca layar.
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
    ? 'bg-surface'
    : isCorrectOption
      ? 'bg-mint-surface ink-stack-shadow-sm'
      : isWrongSelected
        ? 'bg-pink-surface'
        : 'bg-surface';

  const badgeTone = !answered
    ? 'bg-mint-surface text-on-mint-surface'
    : isCorrectOption
      ? 'bg-primary text-on-primary'
      : isWrongSelected
        ? 'bg-accent text-on-accent'
        : 'bg-surface text-on-surface';

  const statusText = !answered
    ? ''
    : isCorrectOption
      ? 'Jawaban benar'
      : isWrongSelected
        ? 'Pilihanmu belum tepat'
        : 'Bukan jawaban';

  if (!answered) {
    return (
      <div className={`ink-border flex min-h-14 w-full items-center gap-gutter-sm rounded-card p-1.5 ${rowTone}`}>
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
    <div className={`ink-border flex min-h-14 w-full items-center gap-gutter-sm rounded-card p-1.5 ${rowTone}`}>
      {hasAudio ? (
        <span className="relative inline-flex shrink-0">
          <OptionAudioButton letter={letter} playing={playing} muted={mutedAudio} onPlay={onPlay} />
          {isCorrectOption || isWrongSelected ? (
            <span
              className={`ink-border absolute -right-1.5 -top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full ${
                isCorrectOption ? 'bg-primary' : 'bg-accent'
              }`}
              aria-hidden="true"
            >
              <span
                className={`material-symbols-outlined text-[16px] leading-none ${
                  isCorrectOption ? 'text-on-primary' : 'text-on-accent'
                }`}
              >
                {isCorrectOption ? 'check' : 'close'}
              </span>
            </span>
          ) : null}
        </span>
      ) : (
        <span
          className={`ink-border inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
            isCorrectOption ? 'bg-primary' : isWrongSelected ? 'bg-accent' : 'bg-yellow-surface'
          }`}
          aria-hidden="true"
        >
          <span
            className={`material-symbols-outlined text-[24px] leading-none ${
              isCorrectOption ? 'text-on-primary' : isWrongSelected ? 'text-on-accent' : 'text-on-surface'
            }`}
          >
            {isCorrectOption ? 'check' : isWrongSelected ? 'close' : 'menu_book'}
          </span>
        </span>
      )}
      <div className="flex min-h-12 flex-1 items-center justify-between gap-gutter-md px-2 py-2">
        <OptionText option={option} />
        <span
          className={`ink-border inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-label text-label-lg ${badgeTone}`}
          aria-hidden="true"
        >
          {letter}
        </span>
      </div>
      <span className="sr-only">{statusText}</span>
    </div>
  );
}
