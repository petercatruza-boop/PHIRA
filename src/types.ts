export type Tab = 'music' | 'photo' | 'style' | 'customize' | 'insert';

export type RendererId =
  | 'radial'
  | 'bars'
  | 'orbit'
  | 'rings'
  | 'waves'
  | 'tunnel'
  | 'minimal'
  | 'cinema';

export interface StylePreset {
  id: string;
  name: string;
  mood: string;
  renderer: RendererId;
  primary: string;
  secondary: string;
  accent: string;
  art: string;
}

export interface VisualSettings {
  primary: string;
  secondary: string;
  accent: string;
  spectrumSize: number;
  speed: number;
  glow: number;
  sensitivity: number;
  particles: number;
  intensity: number;
  offsetX: number;
  offsetY: number;
}

export interface PhotoSettings {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  opacity: number;
  visible: boolean;
}

export interface TextLayer {
  id: string;
  text: string;
  font: string;
  color: string;
  size: number;
  x: number;
  y: number;
  glow: boolean;
  shadow: boolean;
}

export interface StickerLayer {
  id: string;
  name: string;
  src: string;
  image: HTMLImageElement;
  x: number;
  y: number;
  /** Height as a fraction of the canvas height. */
  scale: number;
  /** Rotation in degrees. */
  rotation: number;
  opacity: number;
}

export interface AppSettings {
  maxDpr: number;
  reduceMotion: boolean;
  flashOnBeat: boolean;
  lowMemory: boolean;
}

export interface Track {
  id: string;
  name: string;
  url: string;
  duration: number;
}

export interface SceneConfig {
  analyser: AnalyserNode | null;
  renderer: RendererId;
  visual: VisualSettings;
  photo: HTMLImageElement | null;
  photoSettings: PhotoSettings;
  textLayers: TextLayer[];
  stickers: StickerLayer[];
  appSettings: AppSettings;
  playing: boolean;
  exporting: boolean;
}
