import { useCallback, useEffect, useRef, useState } from 'react';

export interface AudioSource {
  /** Kunci unik untuk menandai audio yang sedang diputar. */
  key: string;
  /** Satu atau beberapa URL audio (mis. dua ayat terakhir surat). */
  urls: string[];
}

const AUDIO_CACHE_NAME = 'hafidzquest-audio-v1';

/**
 * Pemutar audio satu kanal dengan preload & Cache API fallback:
 * - Memutar audio baru menghentikan audio sebelumnya.
 * - `preload(urls)` mengunduh & menyiapkan audio soal N+1 di latar belakang.
 * - Saat offline/jaringan lambat, langsung mengambil dari Cache API bila tersedia.
 */
export function useAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeKeyRef = useRef<string | null>(null);
  const queueRef = useRef<string[]>([]);
  const preloadedUrlsRef = useRef<Map<string, string>>(new Map());
  const preloadingSetRef = useRef<Set<string>>(new Set());
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const fail = () => {
      queueRef.current = [];
      activeKeyRef.current = null;
      setPlayingKey(null);
      setError('Audio gagal diputar. Periksa koneksi lalu coba lagi.');
    };

    const resolveSrc = (url: string) => preloadedUrlsRef.current.get(url) ?? url;

    const start = (url: string) => {
      audio.src = resolveSrc(url);
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch((err: unknown) => {
          const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
          if (name === 'NotAllowedError') {
            queueRef.current = [];
            activeKeyRef.current = null;
            setPlayingKey(null);
            return;
          }
          fail();
        });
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
    const objectUrlsMap = preloadedUrlsRef.current;

    return () => {
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', fail);
      queueRef.current = [];
      activeKeyRef.current = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
      for (const objUrl of objectUrlsMap.values()) {
        URL.revokeObjectURL(objUrl);
      }
      objectUrlsMap.clear();
    };
  }, []);

  const preload = useCallback((urls: string[]) => {
    const cleanUrls = urls.filter((u) => typeof u === 'string' && u.length > 0);
    for (const url of cleanUrls) {
      if (preloadedUrlsRef.current.has(url) || preloadingSetRef.current.has(url)) continue;
      preloadingSetRef.current.add(url);

      void (async () => {
        try {
          if (typeof caches !== 'undefined') {
            const cache = await caches.open(AUDIO_CACHE_NAME);
            const cached = await cache.match(url);
            if (cached) {
              const blob = await cached.blob();
              preloadedUrlsRef.current.set(url, URL.createObjectURL(blob));
              return;
            }
            if (typeof navigator === 'undefined' || navigator.onLine) {
              const controller = new AbortController();
              const timer = window.setTimeout(() => controller.abort(), 4000);
              try {
                const res = await fetch(url, { mode: 'cors', signal: controller.signal });
                if (res.ok) {
                  await cache.put(url, res.clone());
                  const blob = await res.blob();
                  preloadedUrlsRef.current.set(url, URL.createObjectURL(blob));
                  return;
                }
              } finally {
                window.clearTimeout(timer);
              }
            }
          }
          // Fallback: minta browser buffer via <audio preload="auto">
          if (typeof navigator === 'undefined' || navigator.onLine) {
            const probe = new Audio();
            probe.preload = 'auto';
            probe.src = url;
            probe.load();
          }
        } catch {
          // Preload bersifat best-effort; abaikan kegagalan jaringan
        } finally {
          preloadingSetRef.current.delete(url);
        }
      })();
    }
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

    const firstUrl = urls[0];
    const resolved = preloadedUrlsRef.current.get(firstUrl) ?? firstUrl;
    audio.src = resolved;
    audio.currentTime = 0;

    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(async (err: unknown) => {
        const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
        if (name === 'NotAllowedError') {
          queueRef.current = [];
          activeKeyRef.current = null;
          setPlayingKey(null);
          return;
        }
        // Fallback cepat ke Cache API bila koneksi lambat/offline
        if (typeof caches !== 'undefined') {
          try {
            const cache = await caches.open(AUDIO_CACHE_NAME);
            const cached = await cache.match(firstUrl);
            if (cached && activeKeyRef.current === source.key) {
              const objUrl = URL.createObjectURL(await cached.blob());
              preloadedUrlsRef.current.set(firstUrl, objUrl);
              audio.src = objUrl;
              await audio.play();
              return;
            }
          } catch {
            // Lanjut ke error state jika cache juga gagal
          }
        }
        queueRef.current = [];
        activeKeyRef.current = null;
        setPlayingKey(null);
        setError('Audio gagal diputar. Periksa koneksi lalu coba lagi.');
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

  return { playingKey, error, play, preload, toggle, stop, clearError };
}
