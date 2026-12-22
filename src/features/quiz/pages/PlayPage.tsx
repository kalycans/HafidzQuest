import { useParams } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { AyahText } from '../../../components/AyahText';
import { BackHeader } from '../../../components/BackHeader';
import { Button } from '../../../components/Button';
import { LoadingState, ErrorState } from '../../../components/States';
import { useAudioPlayer } from '../../../components/useAudioPlayer';
import { modeInstruction, modeLabel } from '../../../lib/quizLabels';
import { AnswerOptionRow } from '../components/AnswerOptionRow';
import { ProgressHeader } from '../components/ProgressHeader';
import { usePlaySession } from '../hooks/usePlaySession';
import {
  currentAnswer,
  currentQuestion,
  isCurrentAnswered,
  isLastQuestion,
} from '../logic/session';
import { questionLabelAfterAnswer, questionLabelBeforeAnswer } from '../logic/bank';

const LETTERS = ['A', 'B', 'C', 'D'] as const;
const PROMPT_AUDIO_KEY = 'audio:prompt';

function optionAudioKey(optionKey: string): string {
  return `audio:opt:${optionKey}`;
}

/** H-06 Permainan: soal, pilihan jawaban, audio, umpan balik, dan tombol lanjut. */
export function PlayPage() {
  const { sessionId = '' } = useParams();
  const play = usePlaySession(sessionId);

  if (play.loading) {
    return (
      <PageShell>
        <div className="flex flex-1 flex-col justify-center px-page-margin py-gutter-xl">
          <LoadingState label="Menyiapkan soal..." />
        </div>
      </PageShell>
    );
  }

  if (play.error || !play.session) {
    return (
      <PageShell>
        <PageBody>
          <BackHeader
            to="/beranda"
            eyebrow="HafidzQuest"
            title="Permainan"
            backLabel="Kembali ke beranda"
          />
          <ErrorState
            title={play.error?.title}
            message={play.error?.message ?? 'Sesi tidak dapat dimuat.'}
            onRetry={play.retry}
            backTo="/beranda"
            backLabel="Kembali ke beranda"
          />
        </PageBody>
      </PageShell>
    );
  }

  return (
    <PlayScreen
      key={play.session.id}
      session={play.session}
      advancing={play.advancing}
      actionError={play.actionError}
      onChoose={play.chooseOption}
      onNext={() => void play.goNext()}
    />
  );
}

interface PlayScreenProps {
  session: NonNullable<ReturnType<typeof usePlaySession>['session']>;
  advancing: boolean;
  actionError: string | null;
  onChoose: (optionKey: string) => void;
  onNext: () => void;
}

function PlayScreen({ session, advancing, actionError, onChoose, onNext }: PlayScreenProps) {
  const audio = useAudioPlayer();
  const question = currentQuestion(session);

  if (!question) {
    return (
      <PageShell>
        <PageBody>
          <BackHeader to="/beranda" eyebrow="HafidzQuest" title="Permainan" backLabel="Kembali ke beranda" />
          <ErrorState
            message="Soal pada sesi ini tidak ditemukan. Mulai permainan baru dari beranda."
            backTo="/beranda"
            backLabel="Kembali ke beranda"
          />
        </PageBody>
      </PageShell>
    );
  }

  const answer = currentAnswer(session);
  const answered = isCurrentAnswered(session);
  const isCorrect = answer?.isCorrect === true;
  const total = session.questions.length;
  const currentNo = session.currentIndex + 1;
  const last = isLastQuestion(session);

  const labelBefore = questionLabelBeforeAnswer(question);
  const labelShown = answered ? questionLabelAfterAnswer(question) : labelBefore;
  const promptUrls = question.prompt.map((p) => p.audio);
  const promptPlaying = audio.playingKey === PROMPT_AUDIO_KEY;
  const afterCorrect = question.afterCorrect;

  return (
    <PageShell>
      <div className="flex flex-1 flex-col gap-gutter-lg px-page-margin py-gutter-xl min-[400px]:gap-gutter-xl">
        <ProgressHeader
          backTo="/beranda"
          backLabel="Keluar dari permainan dan kembali ke beranda"
          eyebrow={modeLabel(session.mode)}
          current={currentNo}
          total={total}
        />

        {/* Kartu soal bertumpuk dengan lapisan kuning */}
        <section aria-label="Pertanyaan">
          <div className="relative w-full">
            <div
              className="ink-border absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-card bg-highlight"
              aria-hidden="true"
            />
            <article className="ink-border relative flex flex-col items-center gap-gutter-lg rounded-card bg-surface p-gutter-lg text-center min-[400px]:p-gutter-xl">
              <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                <span className="ink-border rounded-full bg-yellow-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-yellow-surface">
                  Soal {currentNo}
                </span>
                {labelShown ? (
                  <span className="ink-border rounded-full bg-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-surface">
                    {labelShown}
                  </span>
                ) : question.isChallenge ? (
                  <span className="ink-border inline-flex items-center gap-1 rounded-full bg-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-surface-variant">
                    <span className="material-symbols-outlined text-[16px] leading-none" aria-hidden="true">
                      visibility_off
                    </span>
                    Label disembunyikan
                  </span>
                ) : null}
              </div>

              <div className="ink-border flex w-full flex-col items-center justify-center gap-gutter-md rounded-card bg-mint-surface p-gutter-lg">
                {question.prompt.map((ayah, index) => (
                  <AyahText
                    key={`${ayah.s}:${ayah.a}:${index}`}
                    arab={ayah.arab}
                    glyph={ayah.glyph}
                    className="ayah ayah-lg w-full text-center"
                  />
                ))}
              </div>

              {answered && isCorrect && afterCorrect ? (
                <div className="ink-border flex w-full items-center justify-center gap-gutter-sm rounded-card bg-yellow-surface px-gutter-md py-gutter-sm text-on-yellow-surface">
                  <span className="material-symbols-outlined text-[22px] leading-none" aria-hidden="true">
                    menu_book
                  </span>
                  <span className="font-label text-label-lg">
                    Surat ini terdiri dari {afterCorrect.ayahCount} ayat
                  </span>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => audio.toggle({ key: PROMPT_AUDIO_KEY, urls: promptUrls })}
                aria-pressed={promptPlaying}
                className="press ink-border ink-stack-shadow inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-highlight px-6 py-3 font-label text-label-lg text-on-highlight"
              >
                <span className="material-symbols-outlined text-[22px] leading-none" aria-hidden="true">
                  {promptPlaying ? 'stop' : 'volume_up'}
                </span>
                <span>{promptPlaying ? 'Hentikan audio' : 'Putar audio'}</span>
              </button>
            </article>
          </div>
        </section>

        {/* Pilihan jawaban satu kolom; huruf di kanan mengikuti arah baca Arab */}
        <main className="flex flex-col gap-gutter-md">
          <h2 className="font-label text-label-md text-on-surface-variant">{modeInstruction(session.mode)}</h2>
          <div className="flex flex-col gap-gutter-md" role="group" aria-label="Pilihan jawaban">
            {question.options.map((option, index) => {
              const letter = LETTERS[index] ?? '?';
              const key = optionAudioKey(option.key);
              return (
                <AnswerOptionRow
                  key={option.key}
                  option={option}
                  letter={letter}
                  answered={answered}
                  isCorrectOption={option.key === question.correctKey}
                  isSelected={answer?.selectedKey === option.key}
                  playing={audio.playingKey === key}
                  mutedAudio={answered && option.key !== question.correctKey && option.key !== answer?.selectedKey}
                  onPlay={() => {
                    if (option.audio) audio.toggle({ key, urls: [option.audio] });
                  }}
                  onChoose={() => onChoose(option.key)}
                />
              );
            })}
          </div>
          {audio.error ? (
            <p role="alert" className="ink-border rounded-card bg-pink-surface px-gutter-md py-gutter-sm font-body text-body-md text-error">
              {audio.error}
            </p>
          ) : null}
        </main>

        {/* Umpan balik setelah menjawab + tombol lanjut */}
        {answered ? (
          <footer className="mt-auto flex flex-col gap-gutter-sm pb-gutter-sm pt-gutter-xs">
            {actionError ? (
              <p role="alert" className="ink-border rounded-card bg-pink-surface px-gutter-md py-gutter-sm text-center font-body text-body-md text-error">
                {actionError}
              </p>
            ) : null}
            <div
              role="status"
              aria-live="polite"
              className={`ink-border flex items-center justify-center gap-gutter-sm rounded-full px-gutter-lg py-gutter-sm ${
                isCorrect ? 'bg-mint-surface text-on-mint-surface' : 'bg-pink-surface text-on-pink-surface'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[24px] leading-none ${isCorrect ? 'text-success' : 'text-error'}`}
                aria-hidden="true"
              >
                {isCorrect ? 'check_circle' : 'cancel'}
              </span>
              <span className="font-title text-title-md">
                {isCorrect ? 'MasyaAllah, tepat sekali!' : 'Belum tepat, yuk coba lagi'}
              </span>
            </div>
            <Button onClick={onNext} disabled={advancing} icon={last ? 'flag' : 'arrow_forward'}>
              {advancing ? 'Menyimpan...' : last ? 'Lihat hasil' : 'Lanjut'}
            </Button>
          </footer>
        ) : actionError ? (
          <p role="alert" className="ink-border rounded-card bg-pink-surface px-gutter-md py-gutter-sm text-center font-body text-body-md text-error">
            {actionError}
          </p>
        ) : null}
      </div>
    </PageShell>
  );
}
