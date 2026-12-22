import { CheckCircle2, HelpCircle, Volume2, VolumeX, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageBody, PageShell } from '../../../app/PageShell';
import { AyahText } from '../../../components/AyahText';
import { BackHeader } from '../../../components/BackHeader';
import { Button } from '../../../components/Button';
import { QuizFeedbackOverlay } from '../../../components/quiz/QuizFeedbackOverlay';
import { QuizRulesModal } from '../../../components/quiz/QuizRulesModal';
import { LoadingState, ErrorState } from '../../../components/States';
import { useAudioPlayer } from '../../../components/useAudioPlayer';
import { modeInstruction, modeLabel, selectionTitle } from '../../../lib/quizLabels';
import {
  isSfxMuted,
  playBellSfx,
  playCorrectSfx,
  playWrongSfx,
  setSfxMuted,
  stopAllSfx,
  unlockSfxAudio,
} from '../../../utils/quizSfx';
import { AnswerOptionRow } from '../components/AnswerOptionRow';
import { ExpertVoicePanel } from '../components/ExpertVoicePanel';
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
  const [sfxMuted, setSfxMutedState] = useState(() => isSfxMuted());
  const [idleStep, setIdleStep] = useState<0 | 1>(0);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [feedbackOverlay, setFeedbackOverlay] = useState<{ key: string; isCorrect: boolean } | null>(
    null,
  );
  const triggeredQuestionRef = useRef<string | null>(null);
  const shouldAutoPlayNextRef = useRef(false);
  const startBellPlayedRef = useRef<string | null>(null);

  const currentQuestionKey = question?.key ?? '';
  const currentPromptUrls = question ? question.prompt.map((p) => p.audio) : [];
  const isAnswered = isCurrentAnswered(session);
  const isTimedOut = currentAnswer(session)?.selectedKey === '__timeout__';

  // Bel 4 kali saat sesi baru dimulai (Mulai / Persiapan).
  useEffect(() => {
    if (
      session.currentIndex === 0 &&
      session.answers.length === 0 &&
      startBellPlayedRef.current !== session.id
    ) {
      startBellPlayedRef.current = session.id;
      playBellSfx(4);
    }
  }, [session.id, session.currentIndex, session.answers.length]);

  useEffect(() => {
    setIdleStep(0);
    setFeedbackOverlay(null);

    // Preload audio soal saat ini & soal berikutnya (N+1) di latar belakang agar instan
    const nextQuestion = session.questions[session.currentIndex + 1];
    const urlsToPreload = [
      ...currentPromptUrls,
      ...(nextQuestion ? nextQuestion.prompt.map((p) => p.audio) : []),
    ];
    audio.preload(urlsToPreload);

    if (!currentQuestionKey || !shouldAutoPlayNextRef.current) return;
    shouldAutoPlayNextRef.current = false;
    audio.play({ key: PROMPT_AUDIO_KEY, urls: currentPromptUrls });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestionKey]);

  useEffect(() => {
    if (!feedbackOverlay) return;
    const timer = window.setTimeout(() => {
      setFeedbackOverlay(null);
    }, 1_200);
    return () => window.clearTimeout(timer);
  }, [feedbackOverlay]);

  // Tahap 1 (10 detik tanpa jawaban): bacakan ulang audio soal.
  // Tahap 2 (20 detik total tanpa jawaban setelah dibaca ulang): anggap tawaqquf,
  // bunyikan Bel 2 kali (Ganti Soal), tampilkan silang merah, lalu lanjut ke soal berikutnya.
  // (Dinonaktifkan pada Mode Expert agar anak leluasa merekam suara).
  useEffect(() => {
    if (session.isExpertVoice || !currentQuestionKey || isAnswered || audio.playingKey !== null) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (idleStep === 0) {
        setIdleStep(1);
        audio.play({ key: PROMPT_AUDIO_KEY, urls: currentPromptUrls });
        return;
      }
      if (triggeredQuestionRef.current === currentQuestionKey) return;
      triggeredQuestionRef.current = currentQuestionKey;
      audio.stop();
      playBellSfx(2);
      setFeedbackOverlay({ key: currentQuestionKey, isCorrect: false });
      onChoose('__timeout__');
    }, 10_000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestionKey, isAnswered, audio.playingKey, idleStep]);

  // Setelah tawaqquf (Bel 2x + silang merah), lanjut otomatis ke soal berikutnya
  // (atau bunyikan Bel 3x jika soal terakhir selesai).
  useEffect(() => {
    if (!isTimedOut) return;
    const timer = window.setTimeout(() => {
      if (isLastQuestion(session)) {
        playBellSfx(3);
      } else {
        shouldAutoPlayNextRef.current = true;
      }
      audio.stop();
      onNext();
    }, 1_800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTimedOut, currentQuestionKey]);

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
  const afterCorrect = question.afterCorrect;

  const handleToggleSfx = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    setSfxMutedState(next);
  };

  const handleChooseOption = (optionKey: string) => {
    if (answered || triggeredQuestionRef.current === question.key) return;
    triggeredQuestionRef.current = question.key;
    audio.stop();
    const correct = optionKey === question.correctKey;
    if (correct) {
      playCorrectSfx();
    } else {
      playWrongSfx();
    }
    setFeedbackOverlay({ key: question.key, isCorrect: correct });
    onChoose(optionKey);
  };

  const handleNextQuestion = () => {
    stopAllSfx();
    unlockSfxAudio();
    setFeedbackOverlay(null);
    if (last) {
      playBellSfx(3);
    } else {
      shouldAutoPlayNextRef.current = true;
    }
    audio.stop();
    onNext();
  };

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

              <div className="ink-border flex max-h-[34dvh] w-full flex-col items-center justify-start gap-gutter-md overflow-y-auto rounded-card bg-mint-surface p-gutter-lg">
                {question.prompt.map((ayah, index) => (
                  <AyahText
                    key={`${ayah.s}:${ayah.a}:${index}`}
                    arab={ayah.arab}
                    glyph={ayah.glyph}
                    className="ayah ayah-lg w-full text-center leading-relaxed"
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
            </article>
          </div>
        </section>

        {/* Pilihan jawaban satu kolom; huruf di kanan mengikuti arah baca Arab */}
        <main className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-on-surface-variant">
              {modeInstruction(session.mode)}
            </h2>
            <div className="flex shrink-0 items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                aria-label="Lihat aturan main dan penilaian"
                className="ink-border inline-flex min-h-9 items-center justify-center rounded-full bg-surface px-2.5 py-1 font-label text-label-md text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleToggleSfx}
                aria-label={sfxMuted ? 'Nyalakan efek suara' : 'Matikan efek suara'}
                aria-pressed={!sfxMuted}
                className="ink-border inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface px-gutter-md py-1 font-label text-label-md text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface"
              >
                {sfxMuted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
                )}
                <span>{sfxMuted ? 'SFX Mati' : 'SFX Aktif'}</span>
              </button>
            </div>
          </div>
          {session.isExpertVoice ? (
            <ExpertVoicePanel
              key={question.key}
              sessionId={session.id}
              question={question}
              mode={session.mode}
              answered={answered}
              isCorrect={isCorrect}
              onStopPromptAudio={audio.stop}
              onResolve={(voiceCorrect) =>
                handleChooseOption(voiceCorrect ? question.correctKey : '__voice_wrong__')
              }
            />
          ) : (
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
                    mutedAudio={
                      answered &&
                      option.key !== question.correctKey &&
                      option.key !== answer?.selectedKey
                    }
                    onPlay={() => {
                      if (option.audio) audio.toggle({ key, urls: [option.audio] });
                    }}
                    onChoose={() => handleChooseOption(option.key)}
                  />
                );
              })}
            </div>
          )}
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
              <p role="alert" className="ink-border rounded-card bg-rose-50 px-gutter-md py-gutter-sm text-center font-body text-body-md text-rose-700">
                {actionError}
              </p>
            ) : null}
            <div
              role="status"
              aria-live="polite"
              className={`flex items-center justify-center gap-gutter-sm rounded-full border-2 px-gutter-lg py-gutter-sm ${
                isCorrect
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-rose-600 bg-rose-50 text-rose-800'
              }`}
            >
              {isCorrect ? (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <XCircle
                  className={`shrink-0 text-rose-600 ${
                    isTimedOut ? 'animate-hq-shake h-12 w-12' : 'h-6 w-6'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span className="font-title text-title-md">
                {isCorrect
                  ? 'MasyaAllah, tepat sekali!'
                  : isTimedOut
                    ? 'Tawaqquf — Ganti ke soal berikutnya...'
                    : 'Belum tepat, perhatikan jawaban yang benar'}
              </span>
            </div>
            <Button onClick={handleNextQuestion} disabled={advancing} icon={last ? 'flag' : 'arrow_forward'}>
              {advancing ? 'Menyimpan...' : last ? 'Lihat hasil' : 'Lanjut'}
            </Button>
          </footer>
        ) : actionError ? (
          <p role="alert" className="ink-border rounded-card bg-rose-50 px-gutter-md py-gutter-sm text-center font-body text-body-md text-rose-700">
            {actionError}
          </p>
        ) : null}
      </div>
      <QuizFeedbackOverlay
        key={feedbackOverlay?.key ?? 'idle'}
        visible={feedbackOverlay !== null}
        isCorrect={feedbackOverlay?.isCorrect ?? true}
      />
      <QuizRulesModal
        open={rulesOpen}
        mode={session.mode}
        rangeSummary={selectionTitle(session.selection)}
        questionCount={total}
        variant="in_game"
        onClose={() => setRulesOpen(false)}
      />
    </PageShell>
  );
}
