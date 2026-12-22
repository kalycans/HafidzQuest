import { useCallback, useEffect, useRef, useState } from 'react';

export interface AudioSource {
  /** Kunci unik untuk menandai audio yang sedang diputar. */
  key: string;
  /** Satu atau beberapa URL audio (mis. dua ayat terakhir surat). */
  urls: string[];
}

/**
 * Pemutar audio satu kanal: memutar audio baru menghentikan audio sebelumnya.
 * Beberapa URL diputar berurutan (mis. dua ayat pada soal Sambung Surat).
 * Tidak pernah memutar otomatis (FR-28, AC-09, AC-17).
 */
export function useAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeKeyRef = useRef<string | null>(null);
  const queueRef = useRef<string[]>([]);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;

    const fail = () => {
      queueRef.current = [];
      activeKeyRef.current = null;
      setPlayingKey(null);
      setError('Audio gagal diputar. Periksa koneksi lalu coba lagi.');
    };

    const start = (url: string) => {
      audio.src = url;
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(fail);
      }
    };

    const onEnded = () => {
      const next = queueRef.current.shift();
      if (next && activeKeyRef.current) {
        start(next);
        return;
      }
      activeKeyRef.current = null;
      setPlayingKey(null);
    };

    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', fail);
    return () => {
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', fail);
      queueRef.current = [];
      activeKeyRef.current = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    queueRef.current = [];
    activeKeyRef.current = null;
    setPlayingKey(null);
    if (!audio) return;
    audio.pause();
  }, []);

  const play = useCallback((source: AudioSource) => {
    const audio = audioRef.current;
    if (!audio) return;
    const urls = source.urls.filter((url) => typeof url === 'string' && url.length > 0);
    if (urls.length === 0) return;
    setError(null);

    audio.pause();
    activeKeyRef.current = source.key;
    queueRef.current = urls.slice(1);
    setPlayingKey(source.key);
    audio.src = urls[0];
    audio.currentTime = 0;
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch((err: unknown) => {
        queueRef.current = [];
        activeKeyRef.current = null;
        setPlayingKey(null);
        const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
        if (name !== 'NotAllowedError') {
          setError('Audio gagal diputar. Periksa koneksi lalu coba lagi.');
        }
      });
    }
  }, []);

  const toggle = useCallback(
    (source: AudioSource) => {
      if (activeKeyRef.current === source.key) {
        stop();
        return;
      }
      play(source);
    },
    [play, stop],
  );

  const clearError = useCallback(() => setError(null), []);

  return { playingKey, error, play, toggle, stop, clearError };
}
