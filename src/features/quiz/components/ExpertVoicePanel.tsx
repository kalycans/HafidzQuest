import { CheckCircle2, Mic, RotateCcw, Send, Square, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AyahText } from '../../../components/AyahText';
import { Button } from '../../../components/Button';
import {
  checkVoiceRecitation,
  type VoiceCheckResult,
} from '../../../services/voiceRecitationChecker';
import type { Question, QuizMode } from '../../../types/quiz';

interface ExpertVoicePanelProps {
  sessionId: string;
  question: Question;
  mode: QuizMode;
  answered: boolean;
  isCorrect: boolean;
  onStopPromptAudio: () => void;
  onResolve: (isCorrect: boolean) => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'audio/webm';
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Panel jawaban Mode Expert (Auto-Check Suara / Hybrid) tanpa pilihan ganda:
 * - Rekam suara via MediaRecorder (audio/webm atau audio/mp4) dengan indikator durasi
 * - Kirim ke pemeriksa otomatis online, atau fallback cepat Benar/Salah saat offline/ragu
 */
export function ExpertVoicePanel({
  sessionId,
  question,
  mode,
  answered,
  isCorrect,
  onStopPromptAudio,
  onResolve,
}: ExpertVoicePanelProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [checking, setChecking] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [fallbackResult, setFallbackResult] = useState<VoiceCheckResult | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const mimeTypeRef = useRef<string>('audio/webm');
  const sendAfterStopRef = useRef<boolean>(false);

  const correctOption = question.options.find((o) => o.key === question.correctKey);
  const expectedText = correctOption?.text ?? '';

  const stopStream = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      stopStream();
    };
  }, [question.key]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const runVoiceCheck = async (blob: Blob, mimeType: string) => {
    setChecking(true);
    setFallbackResult(null);
    try {
      const firstPrompt = question.prompt[0];
      const lastPrompt = question.prompt[question.prompt.length - 1];
      const res = await checkVoiceRecitation({
        sessionId,
        questionKey: question.key,
        mode,
        surah: correctOption?.s ?? firstPrompt?.s ?? question.candidate.s,
        ayahStart: correctOption?.a ?? firstPrompt?.a ?? question.candidate.a,
        ayahEnd: correctOption?.a ?? lastPrompt?.a ?? question.candidate.a,
        expectedText,
        audioBlob: blob,
        mimeType,
      });

      if (res.status === 'auto_correct') {
        onResolve(true);
        return;
      }
      if (res.status === 'auto_wrong') {
        onResolve(false);
        return;
      }
      setFallbackResult(res);
    } finally {
      setChecking(false);
    }
  };

  const handleStartRecording = async () => {
    if (answered || recording || checking) return;
    setMicError(null);
    setFallbackResult(null);
    onStopPromptAudio();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Perangkat/browser belum mendukung rekaman suara. Gunakan tombol Benar/Salah di bawah.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedMimeType();
      mimeTypeRef.current = mimeType;
      chunksRef.current = [];
      sendAfterStopRef.current = false;

      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopStream();
        setRecording(false);
        if (sendAfterStopRef.current) {
          const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current });
          void runVoiceCheck(blob, mimeTypeRef.current);
        }
      };

      setElapsedSec(0);
      setRecording(true);
      recorder.start();
    } catch {
      stopStream();
      setMicError('Izin mikrofon ditolak atau tidak tersedia. Gunakan verifikasi manual di bawah.');
    }
  };

  const handleStopAndSend = () => {
    if (!recorderRef.current || recorderRef.current.state === 'inactive') return;
    sendAfterStopRef.current = true;
    recorderRef.current.stop();
  };

  if (answered) {
    return (
      <div
        className={`flex flex-col gap-gutter-md rounded-card border-2 p-gutter-lg ${
          isCorrect ? 'border-emerald-600 bg-emerald-50' : 'border-rose-600 bg-rose-50'
        }`}
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">
            Jawaban yang diharapkan:
          </span>
          {isCorrect ? (
            <CheckCircle2 className="h-8 w-8 text-emerald-600" aria-hidden="true" />
          ) : (
            <XCircle className="h-8 w-8 text-rose-600" aria-hidden="true" />
          )}
        </div>
        {correctOption?.kind === 'ayah' ? (
          <AyahText
            arab={correctOption.text}
            glyph={correctOption.glyph}
            className="ayah w-full text-right"
          />
        ) : (
          <p className="font-headline text-headline-md text-on-surface">
            {correctOption?.text ?? '-'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="ink-border flex flex-col items-center gap-gutter-md rounded-card bg-surface p-gutter-xl text-center">
      <div className="flex flex-col items-center gap-1">
        <span className="ink-border rounded-full bg-mint-surface px-gutter-md py-0.5 font-label text-label-md text-on-mint-surface">
          Mode Expert · Jawaban Suara
        </span>
        <p className="font-body text-body-md text-on-surface-variant">
          Bacakan jawabanmu dengan suara jelas, lalu tekan Kirim.
        </p>
      </div>

      {!recording ? (
        <button
          type="button"
          onClick={() => void handleStartRecording()}
          disabled={checking}
          className="press ink-border ink-stack-shadow flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-full bg-primary text-on-primary disabled:opacity-60"
          aria-label="Mulai rekam suara"
        >
          <Mic className="h-9 w-9" aria-hidden="true" />
          <span className="font-label text-label-md">
            {checking ? 'Memeriksa' : 'Rekam'}
          </span>
        </button>
      ) : (
        <div className="flex flex-col items-center gap-gutter-md">
          <div className="ink-border inline-flex items-center gap-2 rounded-full bg-rose-50 px-gutter-lg py-gutter-xs text-rose-700">
            <span className="h-3 w-3 animate-pulse rounded-full bg-rose-600" aria-hidden="true" />
            <span className="font-mono font-bold tabular-nums">{formatDuration(elapsedSec)}</span>
          </div>
          <Button type="button" variant="primary" icon="send" onClick={handleStopAndSend}>
            <span className="inline-flex items-center gap-2">
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Kirim / Selesai Rekam</span>
            </span>
          </Button>
        </div>
      )}

      {micError ? (
        <p className="ink-border w-full rounded-card bg-yellow-surface px-gutter-md py-gutter-sm font-body text-body-md text-on-yellow-surface">
          {micError}
        </p>
      ) : null}

      {fallbackResult ? (
        <div className="ink-border flex w-full flex-col gap-gutter-sm rounded-card bg-yellow-surface p-gutter-md">
          <p className="font-body text-body-md text-on-yellow-surface">
            {'message' in fallbackResult ? fallbackResult.message : ''}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => void handleStartRecording()}
              className="press ink-border inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-gutter-md font-label text-label-md text-on-surface"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Ulangi Rekam</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Kontrol verifikasi cepat agar anak/pembimbing tidak pernah terblokir saat offline/mikrofon mati */}
      {(micError || fallbackResult) && !recording && !checking ? (
        <div className="grid w-full grid-cols-2 gap-gutter-sm pt-1">
          <button
            type="button"
            onClick={() => onResolve(true)}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-emerald-600 bg-emerald-50 px-gutter-md font-label text-label-lg text-emerald-800"
          >
            <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <span>Tandai Benar</span>
          </button>
          <button
            type="button"
            onClick={() => onResolve(false)}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-rose-600 bg-rose-50 px-gutter-md font-label text-label-lg text-rose-800"
          >
            <XCircle className="h-5 w-5 text-rose-600" aria-hidden="true" />
            <span>Tandai Salah</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
