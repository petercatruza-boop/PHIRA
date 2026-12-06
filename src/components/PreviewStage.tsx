import { Music2, Maximize2, Minimize2, Play, Pause } from 'lucide-react';
import type { RefObject } from 'react';
import type { StickerLayer, TextLayer } from '../types';
import { LayerOverlay } from './LayerOverlay';

interface PreviewStageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  trackName: string | null;
  playing: boolean;
  hasTrack: boolean;
  isFullscreen: boolean;
  textLayers: TextLayer[];
  stickers: StickerLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onMoveTextLayer: (id: string, x: number, y: number) => void;
  onMoveStickerLayer: (id: string, x: number, y: number) => void;
  onAddMusic: () => void;
  onTogglePlay: () => void;
  onToggleFullscreen: () => void;
}

export function PreviewStage({
  canvasRef,
  stageRef,
  trackName,
  playing,
  hasTrack,
  isFullscreen,
  textLayers,
  stickers,
  selectedLayerId,
  onSelectLayer,
  onMoveTextLayer,
  onMoveStickerLayer,
  onAddMusic,
  onTogglePlay,
  onToggleFullscreen,
}: PreviewStageProps) {
  return (
    <div className="stage-shell" ref={stageRef}>
      <canvas ref={canvasRef} className="stage-canvas" />

      <LayerOverlay
        stageRef={stageRef}
        textLayers={textLayers}
        stickers={stickers}
        selectedId={selectedLayerId}
        disabled={isFullscreen}
        onSelect={onSelectLayer}
        onMoveText={onMoveTextLayer}
        onMoveSticker={onMoveStickerLayer}
      />

      <div className="stage-top">
        <span className="stage-chip live">
          <i />
          LIVE PREVIEW
        </span>
        <span className="stage-chip">16:9 · 1080p</span>
      </div>

      {isFullscreen ? (
        <button
          type="button"
          className="stage-fs-exit"
          onClick={onToggleFullscreen}
          aria-label="Exit full screen"
        >
          <Minimize2 size={18} />
        </button>
      ) : null}

      {!hasTrack ? (
        <div className="stage-empty">
          <div className="stage-empty-icon">
            <Music2 size={22} />
          </div>
          <b>Your stage is ready</b>
          <p>Import a track to bring it to life with real audio-reactive visuals.</p>
          <button type="button" className="btn-primary" onClick={onAddMusic}>
            Add music
          </button>
        </div>
      ) : (
        <div className="stage-track">
          <Music2 size={15} />
          <span>{trackName}</span>
          {playing ? (
            <i className="mini-eq" aria-hidden="true">
              <s />
              <s />
              <s />
              <s />
            </i>
          ) : null}
        </div>
      )}

      {isFullscreen ? (
        <button
          type="button"
          className="stage-fs-play"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? <Pause size={22} /> : <Play size={22} />}
        </button>
      ) : null}

      {!isFullscreen ? (
        <button
          type="button"
          className="stage-fs"
          onClick={onToggleFullscreen}
          aria-label="Full screen preview"
        >
          <Maximize2 size={16} />
        </button>
      ) : null}
    </div>
  );
}
