import { useEffect, useRef, useState } from 'react';
import { Check, Info, X } from 'lucide-react';
import type {
  AppSettings,
  PhotoSettings,
  SceneConfig,
  StickerLayer,
  Tab,
  TextLayer,
  VisualSettings,
} from './types';
import { STYLE_BY_ID } from './data/styles';
import { useAudioEngine } from './audio/useAudioEngine';
import { useVisualizer } from './visualizer/useVisualizer';
import { TopBar } from './components/TopBar';
import { PreviewStage } from './components/PreviewStage';
import { TransportBar } from './components/TransportBar';
import { BottomNav } from './components/BottomNav';
import { SettingsModal } from './components/SettingsModal';
import { PremiumModal } from './components/PremiumModal';
import { ExportModal } from './components/ExportModal';
import { MusicPanel } from './components/panels/MusicPanel';
import { PhotoPanel } from './components/panels/PhotoPanel';
import { StylePanel } from './components/panels/StylePanel';
import { CustomizePanel } from './components/panels/CustomizePanel';
import { InsertPanel } from './components/panels/InsertPanel';
import { exportOfflineMp4, supportsOfflineExport } from './export/offlineRender';

const STORAGE_KEY = 'mvs:project:v1';
const DEFAULT_STYLE_ID = 'neon-cyberpunk';

const DEFAULT_VISUAL: VisualSettings = {
  primary: '#8b5cf6',
  secondary: '#22d3ee',
  accent: '#f472b6',
  spectrumSize: 1,
  speed: 1,
  glow: 0.9,
  sensitivity: 1,
  particles: 1,
  intensity: 1,
  offsetX: 0,
  offsetY: 0,
};

const DEFAULT_PHOTO: PhotoSettings = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  opacity: 0.85,
  visible: true,
};

function defaultAppSettings(): AppSettings {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const cores =
    typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;
  const memory =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
      : 8;
  const lowMemory = cores <= 4 || memory <= 2;
  const maxDpr = lowMemory ? 1 : dpr >= 1.75 ? 2 : dpr >= 1.25 ? 1.5 : 1;
  const reduceMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { maxDpr, reduceMotion, flashOnBeat: false, lowMemory };
}

interface SavedProject {
  styleId: string;
  visual: VisualSettings;
  settings: AppSettings;
  textLayers: TextLayer[];
}

function loadSavedProject(): SavedProject {
  const fallback: SavedProject = {
    styleId: DEFAULT_STYLE_ID,
    visual: { ...DEFAULT_VISUAL },
    settings: defaultAppSettings(),
    textLayers: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedProject>;
    const styleId =
      parsed.styleId && STYLE_BY_ID[parsed.styleId] ? parsed.styleId : fallback.styleId;
    return {
      styleId,
      visual: { ...DEFAULT_VISUAL, ...(parsed.visual ?? {}) },
      settings: { ...fallback.settings, ...(parsed.settings ?? {}) },
      textLayers: Array.isArray(parsed.textLayers)
        ? parsed.textLayers.filter((layer) => layer && typeof layer.text === 'string')
        : [],
    };
  } catch {
    return fallback;
  }
}

const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  music: { title: 'Music', subtitle: 'Import audio and build your session.' },
  photo: { title: 'Photo', subtitle: 'Cinematic backdrops and filters.' },
  style: { title: 'Style', subtitle: 'Eight art-directed visual templates.' },
  customize: { title: 'Customize', subtitle: 'Dial in colors, motion and placement.' },
  insert: { title: 'Insert', subtitle: 'Titles, logos and stickers on the canvas.' },
};

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `layer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('The video could not be prepared for saving.'));
        return;
      }
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('File read failed.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Web: trigger a normal download. Android (Capacitor): write the file in
 * memory-friendly chunks to the cache directory, then open the system share
 * sheet so the user can save it to their gallery or send it.
 */
async function saveBlob(blob: Blob, filename: string): Promise<'web' | 'native'> {
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) {
    downloadBlob(blob, filename);
    return 'web';
  }

  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const path = filename.replace(/[\\/:*?"<>|]+/g, '-');

  try {
    await Filesystem.deleteFile({ path, directory: Directory.Cache });
  } catch {
    /* previous export may not exist */
  }

  const chunkSize = 3 * 1024 * 1024;
  for (let offset = 0; offset < blob.size; offset += chunkSize) {
    const chunk = blob.slice(offset, offset + chunkSize);
    const data = await blobToBase64(chunk);
    if (offset === 0) {
      await Filesystem.writeFile({
        path,
        data,
        directory: Directory.Cache,
        recursive: true,
      });
    } else {
      await Filesystem.appendFile({ path, data, directory: Directory.Cache });
    }
  }

  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  await Share.share({
    title: filename,
    url: uri,
    dialogTitle: 'Save or share your video',
  });
  return 'native';
}

export default function App() {
  const saved = useRef<SavedProject | null>(null);
  if (!saved.current) saved.current = loadSavedProject();
  const initial = saved.current;

  const [tab, setTab] = useState<Tab>('music');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [styleId, setStyleId] = useState(initial.styleId);
  const [visual, setVisual] = useState<VisualSettings>(initial.visual);
  const [photoSettings, setPhotoSettings] = useState<PhotoSettings>(DEFAULT_PHOTO);
  const [photo, setPhoto] = useState<{ url: string; img: HTMLImageElement } | null>(null);
  const [textLayers, setTextLayers] = useState<TextLayer[]>(initial.textLayers);
  const [stickers, setStickers] = useState<StickerLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);
  const [modal, setModal] = useState<'settings' | 'premium' | 'export' | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [exportStage, setExportStage] = useState('');
  const [exportMode, setExportMode] = useState<'offline' | 'preview' | null>(null);
  const [exportFps, setExportFps] = useState<30 | 60>(30);
  const [exportHeight, setExportHeight] = useState<720 | 1080>(
    initial.settings.lowMemory ? 720 : 1080,
  );
  const [toast, setToast] = useState('');
  const offlineSupported = supportsOfflineExport();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordTimeoutRef = useRef<number | null>(null);
  const recordIntervalRef = useRef<number | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const previewCancelRef = useRef(false);

  const audio = useAudioEngine(audioRef);

  const sceneRef = useRef<SceneConfig>({
    analyser: null,
    renderer: STYLE_BY_ID[styleId]?.renderer ?? 'radial',
    visual,
    photo: photo?.img ?? null,
    photoSettings,
    textLayers,
    stickers,
    appSettings: settings,
    playing: audio.playing,
    exporting: exportMode === 'preview',
  });

  sceneRef.current = {
    analyser: audio.analyserRef.current,
    renderer: STYLE_BY_ID[styleId]?.renderer ?? 'radial',
    visual,
    photo: photo?.img ?? null,
    photoSettings,
    textLayers,
    stickers,
    appSettings: settings,
    playing: audio.playing,
    exporting: exportMode === 'preview',
  };

  useVisualizer(canvasRef, sceneRef);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ styleId, visual, settings, textLayers }),
        );
      } catch {
        /* storage may be unavailable */
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [styleId, visual, settings, textLayers]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (editing || modal) return;
      if (event.code === 'Space') {
        event.preventDefault();
        void audio.toggle();
      } else if (event.key === 'ArrowRight') {
        audio.skip(5);
      } else if (event.key === 'ArrowLeft') {
        audio.skip(-5);
      } else if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        selectedLayerId
      ) {
        event.preventDefault();
        setTextLayers((prev) => prev.filter((layer) => layer.id !== selectedLayerId));
        setStickers((prev) => {
          const target = prev.find((sticker) => sticker.id === selectedLayerId);
          if (target) URL.revokeObjectURL(target.src);
          return prev.filter((sticker) => sticker.id !== selectedLayerId);
        });
        setSelectedLayerId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [audio, modal, selectedLayerId]);

  useEffect(() => {
    return () => {
      if (recordTimeoutRef.current) window.clearTimeout(recordTimeoutRef.current);
      if (recordIntervalRef.current) window.clearInterval(recordIntervalRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  const selectTab = (next: Tab) => {
    if (next === tab && sheetOpen) {
      setSheetOpen(false);
      return;
    }
    setTab(next);
    setSheetOpen(true);
  };

  const applyStyle = (id: string) => {
    const preset = STYLE_BY_ID[id];
    if (!preset) return;
    setStyleId(id);
    setVisual((prev) => ({
      ...prev,
      primary: preset.primary,
      secondary: preset.secondary,
      accent: preset.accent,
    }));
  };

  const importPhoto = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setToast('Choose an image file: JPG, PNG or WebP.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setPhoto((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url, img };
      });
      setPhotoSettings((prev) => ({ ...prev, visible: true }));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setToast('That image could not be decoded.');
    };
    img.src = url;
  };

  const removePhoto = () => {
    setPhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const addTextLayer = (layer: Omit<TextLayer, 'id'>) => {
    const id = createId();
    setTextLayers((prev) => [...prev, { ...layer, id }]);
    setSelectedLayerId(id);
  };

  const updateTextLayer = (id: string, patch: Partial<TextLayer>) => {
    setTextLayers((prev) =>
      prev.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)),
    );
  };

  const updateSticker = (id: string, patch: Partial<StickerLayer>) => {
    setStickers((prev) =>
      prev.map((sticker) => (sticker.id === id ? { ...sticker, ...patch } : sticker)),
    );
  };

  const importStickers = (files: FileList) => {
    const images = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (!images.length) {
      setToast('Choose image files: PNG, JPG, WebP or SVG.');
      return;
    }

    images.forEach((file) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        const id = createId();
        const name = file.name.replace(/\.[^.]+$/, '') || 'Sticker';
        setStickers((prev) => [
          ...prev,
          {
            id,
            name,
            src: url,
            image,
            x: 0.5,
            y: 0.5,
            scale: 0.22,
            rotation: 0,
            opacity: 1,
          },
        ]);
        setSelectedLayerId(id);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        setToast(`"${file.name}" could not be decoded.`);
      };
      image.src = url;
    });

    setToast(
      images.length === 1
        ? 'Logo added — drag it on the preview to place it.'
        : `${images.length} sticker layers added — drag them on the preview.`,
    );
  };

  const removeSticker = (id: string) => {
    setStickers((prev) => {
      const target = prev.find((sticker) => sticker.id === id);
      if (target) URL.revokeObjectURL(target.src);
      return prev.filter((sticker) => sticker.id !== id);
    });
    setSelectedLayerId((current) => (current === id ? null : current));
  };

  const removeTextLayer = (id: string) => {
    setTextLayers((prev) => prev.filter((layer) => layer.id !== id));
    setSelectedLayerId((current) => (current === id ? null : current));
  };

  const clearStickerLayers = () => {
    setStickers((prev) => {
      prev.forEach((sticker) => URL.revokeObjectURL(sticker.src));
      return [];
    });
    setSelectedLayerId(null);
  };

  const toggleFullscreen = async () => {
    const element = stageRef.current;
    if (!element) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (element.requestFullscreen) {
        await element.requestFullscreen();
      } else {
        setToast('Full screen is not supported in this browser.');
      }
    } catch {
      setToast('Full screen was blocked by the browser.');
    }
  };

  const exportPreview = async () => {
    if (recording) return;
    const canvas = canvasRef.current;
    if (!audio.currentTrack) {
      setToast('Import a track before exporting.');
      return;
    }
    if (!canvas || typeof canvas.captureStream !== 'function' || !window.MediaRecorder) {
      setToast('Video recording is not supported in this browser.');
      return;
    }

    const extensionRef = { value: 'webm' };
    previewCancelRef.current = false;

    try {
      setExportMode('preview');
      setExportStage('Recording preview');
      audio.seek(0);
      await audio.play();
      setRecording(true);
      setRecordingProgress(0);
      await new Promise<void>((resolve) => {
        const startedAt = performance.now();
        const check = () => {
          if (
            (canvas.width === 960 && canvas.height === 540) ||
            performance.now() - startedAt > 900
          ) {
            resolve();
            return;
          }
          requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      });
      await new Promise((resolve) => window.setTimeout(resolve, 80));

      const stream = canvas.captureStream(30);
      const graph = audio.graphRef.current;
      if (graph) {
        const audioTrack = graph.streamDest.stream.getAudioTracks()[0];
        if (audioTrack) stream.addTrack(audioTrack);
      }

      const candidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4;codecs=avc1.640028,mp4a.40.2',
        'video/mp4',
      ];
      const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) {
        stream.getVideoTracks().forEach((track) => track.stop());
        setRecording(false);
        setToast('No supported recording format was found.');
        return;
      }
      extensionRef.value = mimeType.includes('mp4') ? 'mp4' : 'webm';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 12_000_000,
      });
      const chunks: Blob[] = [];
      const started = Date.now();
      const clipSeconds = Math.min(
        15,
        Math.max(2, Math.floor(audio.duration || 15)),
      );

      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        if (recordTimeoutRef.current) window.clearTimeout(recordTimeoutRef.current);
        if (recordIntervalRef.current) window.clearInterval(recordIntervalRef.current);
        recordTimeoutRef.current = null;
        recordIntervalRef.current = null;
        setRecording(false);
        setRecordingProgress(0);
        setExportMode(null);
        setExportStage('');
        stream.getVideoTracks().forEach((track) => track.stop());
        setToast('Recording failed. Try a lower render quality.');
      };
      recorder.onstop = () => {
        if (recordTimeoutRef.current) window.clearTimeout(recordTimeoutRef.current);
        if (recordIntervalRef.current) window.clearInterval(recordIntervalRef.current);
        recordTimeoutRef.current = null;
        recordIntervalRef.current = null;
        setRecording(false);
        setRecordingProgress(0);
        setExportMode(null);
        setExportStage('');
        stream.getVideoTracks().forEach((track) => track.stop());
        if (previewCancelRef.current) {
          previewCancelRef.current = false;
          setToast('Export cancelled.');
          return;
        }
        if (!chunks.length) {
          setToast('The export produced no frames.');
          return;
        }
        const blob = new Blob(chunks, { type: mimeType });
        void saveBlob(blob, `Music-Visualizer-${Date.now()}.${extensionRef.value}`)
          .then(() => {
            setModal(null);
            setToast(
              extensionRef.value === 'mp4'
                ? 'MP4 video preview exported.'
                : 'Video preview exported (WebM).',
            );
          })
          .catch(() => setToast('The preview file could not be saved.'));
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setRecordingProgress(0);

      recordIntervalRef.current = window.setInterval(() => {
        setRecordingProgress(
          Math.min(0.99, (Date.now() - started) / (clipSeconds * 1000)),
        );
      }, 120);

      recordTimeoutRef.current = window.setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, Math.max(1000, clipSeconds * 1000 - 250));
    } catch {
      setRecording(false);
      setRecordingProgress(0);
      setExportMode(null);
      setExportStage('');
      setToast('Export could not start. Press play, then try again.');
    }
  };

  const exportOffline = async () => {
    if (recording) return;
    const track = audio.currentTrack;
    if (!track) {
      setToast('Import a track before exporting.');
      return;
    }
    if (!supportsOfflineExport()) {
      setToast('Offline MP4 rendering needs Chrome or Edge on desktop.');
      return;
    }

    const controller = new AbortController();
    exportAbortRef.current = controller;
    audio.pause();
    setRecording(true);
    setRecordingProgress(0);
    setExportMode('offline');
    setExportStage('Preparing audio');

    try {
      const response = await fetch(track.url);
      if (!response.ok) throw new Error('The audio file could not be read.');
      const audioBlob = await response.blob();

      const result = await exportOfflineMp4({
        audioBlob,
        scene: {
          renderer: STYLE_BY_ID[styleId]?.renderer ?? 'radial',
          visual,
          photo: photo?.img ?? null,
          photoSettings,
          textLayers,
          stickers,
          appSettings: settings,
        },
        fps: exportFps,
        width: exportHeight === 720 ? 1280 : 1920,
        height: exportHeight,
        volume: audio.volume,
        muted: audio.muted,
        signal: controller.signal,
        onProgress: (progress, label) => {
          setRecordingProgress(progress);
          setExportStage(label);
        },
      });

      const base =
        track.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-') ||
        'Music-Visualizer';
      const delivered = await saveBlob(
        result.blob,
        `${base}-${exportHeight}p-${result.fps}fps.mp4`,
      );
      setModal(null);
      setToast(
        delivered === 'native'
          ? `MP4 ready — ${exportHeight}p · ${result.fps} FPS. Choose where to save it.`
          : `MP4 exported — ${exportHeight}p · ${result.fps} FPS.`,
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setToast('Export cancelled.');
      } else {
        setToast(
          error instanceof Error ? error.message : 'The MP4 export failed.',
        );
      }
    } finally {
      exportAbortRef.current = null;
      setRecording(false);
      setRecordingProgress(0);
      setExportMode(null);
      setExportStage('');
    }
  };

  const cancelExport = () => {
    if (exportMode === 'offline') {
      exportAbortRef.current?.abort();
      return;
    }
    if (exportMode === 'preview') {
      previewCancelRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    }
  };

  const resetProject = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    audio.clearTracks();
    removePhoto();
    setStyleId(DEFAULT_STYLE_ID);
    setVisual({ ...DEFAULT_VISUAL });
    setPhotoSettings({ ...DEFAULT_PHOTO });
    setTextLayers([]);
    clearStickerLayers();
    setSettings(defaultAppSettings());
    setTab('music');
    setSheetOpen(false);
    setToast('Project reset.');
  };

  const meta = TAB_META[tab];

  const panelContent = (() => {
    switch (tab) {
      case 'music':
        return (
          <MusicPanel
            tracks={audio.tracks}
            currentId={audio.currentTrack?.id ?? null}
            playing={audio.playing}
            error={audio.error}
            onImport={(files) => void audio.addFiles(files)}
            onSelect={(index, autoplay) => audio.selectTrack(index, autoplay)}
            onToggle={() => void audio.toggle()}
            onRemove={audio.removeTrack}
            onClear={audio.clearTracks}
            onDismissError={() => audio.setError('')}
          />
        );
      case 'photo':
        return (
          <PhotoPanel
            photoUrl={photo?.url ?? null}
            photoSettings={photoSettings}
            onImport={importPhoto}
            onRemove={removePhoto}
            onChange={setPhotoSettings}
          />
        );
      case 'style':
        return <StylePanel activeId={styleId} onSelect={applyStyle} />;
      case 'customize':
        return (
          <CustomizePanel
            visual={visual}
            onChange={setVisual}
            onReset={() => setVisual({ ...DEFAULT_VISUAL })}
          />
        );
      case 'insert':
        return (
          <InsertPanel
            layers={textLayers}
            stickers={stickers}
            selectedId={selectedLayerId}
            onSelect={setSelectedLayerId}
            onAdd={addTextLayer}
            onUpdateText={updateTextLayer}
            onUpdateSticker={updateSticker}
            onRemoveText={removeTextLayer}
            onRemoveSticker={removeSticker}
            onImportStickers={importStickers}
            onClear={() => {
              setTextLayers([]);
              clearStickerLayers();
            }}
          />
        );
      default:
        return null;
    }
  })();

  return (
    <div className="app">
      <div className="ambient" aria-hidden="true">
        <span className="ambient-orb orb-a" />
        <span className="ambient-orb orb-b" />
        <span className="ambient-orb orb-c" />
      </div>

      <TopBar
        onSettings={() => setModal('settings')}
        onPremium={() => setModal('premium')}
        onExport={() => setModal('export')}
        recording={recording}
        progress={recordingProgress}
        canExport={Boolean(audio.currentTrack)}
      />

      <main className="workspace">
        <section className="stage-column">
          <PreviewStage
            canvasRef={canvasRef}
            stageRef={stageRef}
            trackName={audio.currentTrack?.name ?? null}
            playing={audio.playing}
            hasTrack={Boolean(audio.currentTrack)}
            isFullscreen={isFullscreen}
            textLayers={textLayers}
            stickers={stickers}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            onMoveTextLayer={(id, x, y) => updateTextLayer(id, { x, y })}
            onMoveStickerLayer={(id, x, y) => updateSticker(id, { x, y })}
            onAddMusic={() => selectTab('music')}
            onTogglePlay={() => void audio.toggle()}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
          <TransportBar
            playing={audio.playing}
            currentTime={audio.currentTime}
            duration={audio.duration}
            volume={audio.volume}
            muted={audio.muted}
            isFullscreen={isFullscreen}
            hasTrack={Boolean(audio.currentTrack)}
            onToggle={() => void audio.toggle()}
            onPrevious={audio.previous}
            onNext={audio.next}
            onSeek={audio.seek}
            onVolume={(value) => {
              audio.setVolume(value);
              if (value > 0 && audio.muted) audio.setMuted(false);
            }}
            onToggleMute={() => audio.setMuted(!audio.muted)}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
        </section>

        <div
          className={`sheet-backdrop ${sheetOpen ? 'open' : ''}`}
          onClick={() => setSheetOpen(false)}
          aria-hidden="true"
        />

        <aside className={`panel glass ${sheetOpen ? 'open' : ''}`} aria-label={meta.title}>
          <div className="panel-head">
            <div>
              <h2>{meta.title}</h2>
              <p>{meta.subtitle}</p>
            </div>
            <button
              type="button"
              className="icon-btn ghost sheet-close"
              onClick={() => setSheetOpen(false)}
              aria-label="Close panel"
            >
              <X size={18} />
            </button>
          </div>
          <div className="panel-scroll">{panelContent}</div>
        </aside>
      </main>

      <BottomNav active={tab} onSelect={selectTab} />

      <audio ref={audioRef} preload="metadata" />

      {toast ? (
        <div className="toast" role="status">
          {toast.includes('exported') || toast.includes('reset') ? (
            <Check size={15} />
          ) : (
            <Info size={15} />
          )}
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} aria-label="Dismiss">
            <X size={13} />
          </button>
        </div>
      ) : null}

      {modal === 'settings' ? (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onResetProject={resetProject}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'premium' ? <PremiumModal onClose={() => setModal(null)} /> : null}

      {modal === 'export' ? (
        <ExportModal
          supported={offlineSupported}
          fps={exportFps}
          resolution={exportHeight}
          lowMemory={settings.lowMemory}
          duration={audio.duration}
          busy={recording}
          progress={recordingProgress}
          stage={exportStage}
          onFpsChange={setExportFps}
          onResolutionChange={(value) => setExportHeight(value)}
          onStartOffline={() => void exportOffline()}
          onStartPreview={() => void exportPreview()}
          onCancel={cancelExport}
          onClose={() => setModal(null)}
        />
      ) : null}
    </div>
  );
}
