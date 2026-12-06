import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import type { Track } from '../types';

export interface AudioGraph {
  ctx: AudioContext;
  analyser: AnalyserNode;
  source: MediaElementAudioSourceNode;
  streamDest: MediaStreamAudioDestinationNode;
}

function makeId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `track-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    let settled = false;
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      resolve(Number.isFinite(value) ? value : 0);
    };
    audio.addEventListener(
      'loadedmetadata',
      () => finish(audio.duration),
      { once: true },
    );
    audio.addEventListener('error', () => finish(0), { once: true });
    audio.src = url;
    window.setTimeout(() => finish(audio.duration), 5000);
  });
}

export function useAudioEngine(
  audioRef: RefObject<HTMLAudioElement | null>,
) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState('');

  const graphRef = useRef<AudioGraph | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const tracksRef = useRef<Track[]>([]);
  const indexRef = useRef(-1);

  tracksRef.current = tracks;
  indexRef.current = currentIndex;

  const ensureGraph = useCallback((): AudioGraph | null => {
    const audio = audioRef.current;
    if (!audio) return null;
    if (graphRef.current) return graphRef.current;

    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) {
      setError('Web Audio is not supported in this browser.');
      return null;
    }

    const ctx = new AudioCtor();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.82;

    const source = ctx.createMediaElementSource(audio);
    const streamDest = ctx.createMediaStreamDestination();

    source.connect(analyser);
    analyser.connect(ctx.destination);
    analyser.connect(streamDest);

    const graph: AudioGraph = { ctx, analyser, source, streamDest };
    graphRef.current = graph;
    analyserRef.current = analyser;
    return graph;
  }, [audioRef]);

  const startTrack = useCallback(
    async (track: Track, index: number, autoplay: boolean) => {
      const audio = audioRef.current;
      if (!audio) return;

      audio.src = track.url;
      audio.load();
      setCurrentIndex(index);
      indexRef.current = index;
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setError('');

      if (!autoplay) {
        audio.pause();
        return;
      }

      try {
        const graph = ensureGraph();
        if (graph && graph.ctx.state === 'suspended') {
          await graph.ctx.resume();
        }
        await audio.play();
      } catch {
        setError('Playback was blocked by the browser. Press play once more.');
      }
    },
    [audioRef, ensureGraph],
  );

  const startTrackRef = useRef(startTrack);
  startTrackRef.current = startTrack;

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (indexRef.current < 0) {
      const first = tracksRef.current[0];
      if (!first) {
        setError('Import a track first to start playback.');
        return;
      }
      await startTrack(first, 0, true);
      return;
    }

    if (audio.paused) {
      try {
        const graph = ensureGraph();
        if (graph && graph.ctx.state === 'suspended') {
          await graph.ctx.resume();
        }
        await audio.play();
      } catch {
        setError('Playback was blocked by the browser. Press play once more.');
      }
    } else {
      audio.pause();
    }
  }, [audioRef, ensureGraph, startTrack]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, [audioRef]);

  const play = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (indexRef.current < 0) {
      await toggle();
      return;
    }
    try {
      const graph = ensureGraph();
      if (graph && graph.ctx.state === 'suspended') await graph.ctx.resume();
      await audio.play();
    } catch {
      setError('Playback was blocked by the browser.');
    }
  }, [audioRef, ensureGraph, toggle]);

  const seek = useCallback(
    (time: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const max = Number.isFinite(audio.duration) ? audio.duration : duration;
      const next = Math.min(Math.max(0, time), max || 0);
      try {
        audio.currentTime = next;
      } catch {
        /* metadata may not be ready yet */
      }
      setCurrentTime(next);
    },
    [audioRef, duration],
  );

  const skip = useCallback(
    (delta: number) => {
      seek(currentTime + delta);
    },
    [currentTime, seek],
  );

  const selectTrack = useCallback(
    (index: number, autoplay = false) => {
      const track = tracksRef.current[index];
      if (!track) return;
      void startTrack(track, index, autoplay);
    },
    [startTrack],
  );

  const step = useCallback(
    (direction: 1 | -1, autoplay = true) => {
      const list = tracksRef.current;
      if (!list.length) return;
      const index = indexRef.current;
      const nextIndex =
        index < 0 ? 0 : (index + direction + list.length) % list.length;
      void startTrack(list[nextIndex], nextIndex, autoplay);
    },
    [startTrack],
  );

  const previous = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      seek(0);
      return;
    }
    step(-1);
  }, [audioRef, seek, step]);

  const next = useCallback(() => step(1), [step]);

  const addFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      const audioFiles = files.filter(
        (file) =>
          file.type.startsWith('audio/') ||
          /\.(mp3|wav|ogg|oga|m4a|aac|flac|webm)$/i.test(file.name),
      );
      if (!audioFiles.length) {
        setError('Choose an audio file: MP3, WAV, OGG, M4A or FLAC.');
        return;
      }

      const created = await Promise.all(
        audioFiles.map(async (file) => {
          const url = URL.createObjectURL(file);
          const length = await readDuration(url);
          return {
            id: makeId(),
            name: file.name,
            url,
            duration: length,
          } satisfies Track;
        }),
      );

      const wasEmpty = tracksRef.current.length === 0;
      setTracks((prev) => [...prev, ...created]);
      setError('');

      if (wasEmpty) {
        await startTrack(created[0], 0, false);
      }
    },
    [startTrack],
  );

  const removeTrack = useCallback(
    (id: string) => {
      const list = tracksRef.current;
      const index = list.findIndex((track) => track.id === id);
      if (index < 0) return;

      URL.revokeObjectURL(list[index].url);
      const nextList = list.filter((track) => track.id !== id);
      setTracks(nextList);

      if (index === indexRef.current) {
        const audio = audioRef.current;
        if (nextList.length) {
          const nextIndex = Math.min(index, nextList.length - 1);
          void startTrack(nextList[nextIndex], nextIndex, false);
        } else if (audio) {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
          setCurrentIndex(-1);
          indexRef.current = -1;
          setCurrentTime(0);
          setDuration(0);
        }
      } else if (index < indexRef.current) {
        const nextIndex = indexRef.current - 1;
        setCurrentIndex(nextIndex);
        indexRef.current = nextIndex;
      }
    },
    [audioRef, startTrack],
  );

  const clearTracks = useCallback(() => {
    tracksRef.current.forEach((track) => URL.revokeObjectURL(track.url));
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setTracks([]);
    setCurrentIndex(-1);
    indexRef.current = -1;
    setCurrentTime(0);
    setDuration(0);
  }, [audioRef]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      const length = Number.isFinite(audio.duration) ? audio.duration : 0;
      setDuration(length);
      const index = indexRef.current;
      if (index >= 0) {
        setTracks((prev) =>
          prev.map((track, i) =>
            i === index && Math.abs(track.duration - length) > 0.05
              ? { ...track, duration: length }
              : track,
          ),
        );
      }
    };
    const onEnded = () => {
      setPlaying(false);
      const list = tracksRef.current;
      if (list.length > 1) {
        const index = (indexRef.current + 1) % list.length;
        void startTrackRef.current(list[index], index, true);
      }
    };
    const onError = () => {
      setError('This audio file could not be decoded. Try MP3, WAV or M4A.');
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [audioRef]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [audioRef, volume, muted]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 90) {
        last = now;
        const audio = audioRef.current;
        if (audio) setCurrentTime(audio.currentTime);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [audioRef, playing]);

  const currentTrack = tracks[currentIndex] ?? null;

  return {
    tracks,
    currentTrack,
    currentIndex,
    playing,
    currentTime,
    duration,
    volume,
    muted,
    error,
    analyserRef,
    graphRef,
    addFiles,
    removeTrack,
    clearTracks,
    selectTrack,
    toggle,
    play,
    pause,
    seek,
    skip,
    previous,
    next,
    setVolume,
    setMuted,
    setError,
  };
}
