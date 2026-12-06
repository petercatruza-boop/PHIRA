import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type {
  AppSettings,
  PhotoSettings,
  RendererId,
  SceneConfig,
  StickerLayer,
  TextLayer,
  VisualSettings,
} from '../types';
import { computeBands, drawScene, type FrameAnalysis } from '../visualizer/render';

export interface OfflineSceneSource {
  renderer: RendererId;
  visual: VisualSettings;
  photo: HTMLImageElement | null;
  photoSettings: PhotoSettings;
  textLayers: TextLayer[];
  stickers: StickerLayer[];
  appSettings: AppSettings;
}

export interface OfflineExportOptions {
  audioBlob: Blob;
  scene: OfflineSceneSource;
  fps: 30 | 60;
  width?: number;
  height?: number;
  volume: number;
  muted: boolean;
  onProgress?: (progress: number, label: string) => void;
  signal?: AbortSignal;
}

export interface OfflineExportResult {
  blob: Blob;
  duration: number;
  fps: number;
  width: number;
  height: number;
}

const FFT_SIZE = 2048;
const BIN_COUNT = FFT_SIZE / 2;
const SMOOTHING = 0.82;
const MIN_DB = -100;
const MAX_DB = -30;

export function supportsOfflineExport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.VideoEncoder !== 'undefined' &&
    typeof window.AudioEncoder !== 'undefined' &&
    typeof window.VideoFrame !== 'undefined' &&
    typeof window.AudioData !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined'
  );
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('The export was cancelled.', 'AbortError');
  }
}

/* ------------------------------------------------------------------ */
/* Offline audio analysis (recreates the AnalyserNode byte spectrum).  */
/* ------------------------------------------------------------------ */

function blackmanWindow(size: number): Float32Array {
  const window = new Float32Array(size);
  for (let i = 0; i < size; i += 1) {
    const x = (2 * Math.PI * i) / (size - 1);
    window[i] = 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x);
  }
  return window;
}

function fft(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const reTmp = re[i];
      re[i] = re[j];
      re[j] = reTmp;
      const imTmp = im[i];
      im[i] = im[j];
      im[j] = imTmp;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wRe = Math.cos(angle);
    const wIm = Math.sin(angle);
    const half = len >> 1;
    for (let start = 0; start < n; start += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < half; k += 1) {
        const aRe = re[start + k];
        const aIm = im[start + k];
        const bRe = re[start + k + half] * curRe - im[start + k + half] * curIm;
        const bIm = re[start + k + half] * curIm + im[start + k + half] * curRe;
        re[start + k] = aRe + bRe;
        im[start + k] = aIm + bIm;
        re[start + k + half] = aRe - bRe;
        im[start + k + half] = aIm - bIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
}

function createAnalyzer(
  buffer: AudioBuffer,
  fps: number,
  sensitivity: number,
  speed: number,
) {
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const mono = new Float32Array(length);
  const channelCount = Math.min(2, buffer.numberOfChannels);
  const channels: Float32Array[] = [];
  for (let c = 0; c < channelCount; c += 1) {
    channels.push(buffer.getChannelData(c));
  }
  for (let i = 0; i < length; i += 1) {
    let sum = 0;
    for (let c = 0; c < channelCount; c += 1) sum += channels[c][i];
    // Analysis stays independent of playback volume/mute, matching the live
    // preview where the analyser sits before the output gain stage.
    mono[i] = sum / channelCount;
  }

  const window = blackmanWindow(FFT_SIZE);
  const re = new Float32Array(FFT_SIZE);
  const im = new Float32Array(FFT_SIZE);
  const smoothed = new Float64Array(BIN_COUNT);
  const bins = new Uint8Array(BIN_COUNT);
  const timeData = new Uint8Array(BIN_COUNT);
  const dt = 1000 / fps;

  let smoothBass = 0;
  let beat = 0;
  let lastBeat = -1e9;

  return (frameIndex: number): FrameAnalysis => {
    const time = (frameIndex / fps) * speed;
    const end = Math.floor((frameIndex / fps) * sampleRate);
    const start = end - FFT_SIZE;

    re.fill(0);
    im.fill(0);
    for (let i = 0; i < FFT_SIZE; i += 1) {
      const index = start + i;
      if (index >= 0 && index < length) {
        re[i] = mono[index] * window[i];
      }
    }
    fft(re, im);

    for (let i = 0; i < BIN_COUNT; i += 1) {
      const magnitude = Math.hypot(re[i], im[i]) / FFT_SIZE;
      smoothed[i] = smoothed[i] * SMOOTHING + magnitude * (1 - SMOOTHING);
      const db = 20 * Math.log10(smoothed[i] + 1e-12);
      bins[i] = Math.max(
        0,
        Math.min(255, Math.round((255 * (db - MIN_DB)) / (MAX_DB - MIN_DB))),
      );
    }

    for (let i = 0; i < BIN_COUNT; i += 1) {
      const index = start + i;
      const sample = index >= 0 && index < length ? mono[index] : 0;
      timeData[i] = Math.max(0, Math.min(255, Math.round(128 + sample * 127)));
    }

    const bands = computeBands(bins, sensitivity);
    const previousBass = smoothBass;
    smoothBass += (bands.bass - smoothBass) * 0.18;
    const now = frameIndex * dt;

    if (bands.bass > 0.2 && bands.bass > previousBass * 1.28 && now - lastBeat > 150) {
      beat = 1;
      lastBeat = now;
    }
    beat = Math.max(0, beat - dt / 320);

    return {
      bins,
      timeData,
      ...bands,
      beat,
      time,
    };
  };
}

/* ------------------------------------------------------------------ */
/* Codec selection                                                     */
/* ------------------------------------------------------------------ */

interface VideoChoice {
  codec: string;
  config: VideoEncoderConfig;
}

async function chooseVideoConfig(
  width: number,
  height: number,
  fps: number,
): Promise<VideoChoice> {
  // Scale the bitrate with resolution so 720p exports stay phone friendly.
  const base = fps > 30 ? 16_000_000 : 10_000_000;
  const pixelRatio = (width * height) / (1920 * 1080);
  const bitrate = Math.round(base * Math.min(1, Math.pow(pixelRatio, 0.85)));
  const codecs =
    fps > 30
      ? ['avc1.64002a', 'avc1.640032', 'avc1.4d002a', 'avc1.42002a']
      : ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.420028'];

  for (const codec of codecs) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      latencyMode: 'quality',
      avc: { format: 'avc' },
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return { codec, config };
    } catch {
      /* try the next level */
    }
  }

  throw new Error(
    `This browser cannot encode H.264 ${height}p video. Try Chrome or Edge on desktop.`,
  );
}

async function chooseAudioConfig(
  sampleRate: number,
  numberOfChannels: number,
): Promise<AudioEncoderConfig> {
  const candidates: AudioEncoderConfig[] = [
    {
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels,
      bitrate: 192_000,
    },
    {
      codec: 'opus',
      sampleRate,
      numberOfChannels,
      bitrate: 160_000,
    },
  ];

  for (const config of candidates) {
    try {
      const support = await AudioEncoder.isConfigSupported(config);
      if (support.supported) return config;
    } catch {
      /* try opus next */
    }
  }

  throw new Error('This browser cannot encode the audio track for an MP4 export.');
}

/* ------------------------------------------------------------------ */
/* Render pipeline                                                     */
/* ------------------------------------------------------------------ */

export async function exportOfflineMp4(
  options: OfflineExportOptions,
): Promise<OfflineExportResult> {
  if (!supportsOfflineExport()) {
    throw new Error('Offline MP4 rendering is not supported in this browser.');
  }

  const fps = options.fps;
  const width = options.width ?? 1920;
  const height = options.height ?? 1080;
  const { scene, signal, onProgress } = options;

  onProgress?.(0.01, 'Decoding audio');
  const arrayBuffer = await options.audioBlob.arrayBuffer();
  throwIfAborted(signal);

  const audioContext = new AudioContext();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
  } finally {
    void audioContext.close().catch(() => undefined);
  }

  const duration = audioBuffer.duration;
  if (!duration || !Number.isFinite(duration)) {
    throw new Error('The selected track could not be decoded for export.');
  }

  const gain = options.muted ? 0 : Math.max(0, Math.min(1, options.volume));
  const totalFrames = Math.max(1, Math.round(duration * fps));

  const [videoChoice, audioConfig] = await Promise.all([
    chooseVideoConfig(width, height, fps),
    chooseAudioConfig(
      audioBuffer.sampleRate,
      Math.max(1, Math.min(2, audioBuffer.numberOfChannels)),
    ),
  ]);
  throwIfAborted(signal);

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
      frameRate: fps,
    },
    audio: {
      codec: audioConfig.codec === 'opus' ? 'opus' : 'aac',
      numberOfChannels: audioConfig.numberOfChannels,
      sampleRate: audioConfig.sampleRate,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'strict',
  });

  let encoderError: Error | null = null;
  const captureError = (error: unknown) => {
    encoderError = error instanceof Error ? error : new Error(String(error));
  };
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: captureError,
  });
  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: captureError,
  });

  try {
    videoEncoder.configure(videoChoice.config);
    audioEncoder.configure(audioConfig);

    /* ---------- Audio ---------- */
    onProgress?.(0.04, 'Encoding audio');
    const sampleRate = audioBuffer.sampleRate;
    const channels = Math.max(1, Math.min(2, audioBuffer.numberOfChannels));
    const channelData: Float32Array[] = [];
    for (let c = 0; c < audioBuffer.numberOfChannels; c += 1) {
      channelData.push(audioBuffer.getChannelData(c));
    }
    const sampleCount = audioBuffer.length;
    const chunkFrames = 1024;
    let encodedChunks = 0;

    for (let offset = 0; offset < sampleCount; offset += chunkFrames) {
      throwIfAborted(signal);
      const count = Math.min(chunkFrames, sampleCount - offset);
      const planar = new Float32Array(count * channels);
      for (let c = 0; c < channels; c += 1) {
        const source = channelData[Math.min(c, channelData.length - 1)];
        const base = c * count;
        for (let i = 0; i < count; i += 1) {
          planar[base + i] = source[offset + i] * gain;
        }
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: count,
        numberOfChannels: channels,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();
      encodedChunks += 1;
      if (encoderError) throw encoderError;

      if (encodedChunks % 64 === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 0));
        onProgress?.(
          0.04 + Math.min(0.06, (offset / sampleCount) * 0.06),
          'Encoding audio',
        );
      }
    }
    await audioEncoder.flush();
    throwIfAborted(signal);
    if (encoderError) throw encoderError;

    /* ---------- Video ---------- */
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('The 2D canvas could not be created for export.');
    const drawContext = ctx as unknown as CanvasRenderingContext2D;

    const analyze = createAnalyzer(
      audioBuffer,
      fps,
      scene.visual.sensitivity,
      scene.visual.speed,
    );

    const fullScene: SceneConfig = {
      analyser: null,
      renderer: scene.renderer,
      visual: scene.visual,
      photo: scene.photo,
      photoSettings: scene.photoSettings,
      textLayers: scene.textLayers,
      stickers: scene.stickers,
      appSettings: scene.appSettings,
      playing: true,
      exporting: false,
    };

    const frameDuration = Math.round(1_000_000 / fps);
    const keyInterval = Math.max(1, Math.round(fps * 2));

    // Make sure custom title fonts are ready before the first frame is drawn,
    // otherwise exports can silently fall back to a different typeface.
    if (typeof document !== 'undefined' && document.fonts) {
      const families = new Set(scene.textLayers.map((layer) => layer.font));
      await Promise.all(
        Array.from(families, (family) =>
          document.fonts.load(`600 24px ${family}`).catch(() => undefined),
        ),
      );
      await document.fonts.ready;
      throwIfAborted(signal);
    }

    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
      throwIfAborted(signal);
      const analysis = analyze(frameIndex);
      drawScene(drawContext, width, height, fullScene, analysis);

      const videoFrame = new VideoFrame(canvas, {
        timestamp: Math.round((frameIndex * 1_000_000) / fps),
        duration: frameDuration,
      });
      videoEncoder.encode(videoFrame, {
        keyFrame: frameIndex % keyInterval === 0,
      });
      videoFrame.close();
      if (encoderError) throw encoderError;

      while (videoEncoder.encodeQueueSize > 10) {
        throwIfAborted(signal);
        await new Promise((resolve) => window.setTimeout(resolve, 4));
      }

      if (frameIndex % 6 === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 0));
        onProgress?.(
          0.1 + (frameIndex / totalFrames) * 0.86,
          `Rendering frame ${frameIndex + 1} of ${totalFrames}`,
        );
      }
    }

    onProgress?.(0.97, 'Finalizing video');
    await videoEncoder.flush();
    throwIfAborted(signal);
    if (encoderError) throw encoderError;
    muxer.finalize();

    onProgress?.(1, 'Export complete');
    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      duration,
      fps,
      width,
      height,
    };
  } finally {
    // Release encoder resources on success, cancellation and failure alike.
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      /* ignore */
    }
    try {
      if (audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      /* ignore */
    }
  }
}
