import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { formatTime } from './ui';

interface TransportBarProps {
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  isFullscreen: boolean;
  hasTrack: boolean;
  onToggle: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolume: (value: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

export function TransportBar({
  playing,
  currentTime,
  duration,
  volume,
  muted,
  isFullscreen,
  hasTrack,
  onToggle,
  onPrevious,
  onNext,
  onSeek,
  onVolume,
  onToggleMute,
  onToggleFullscreen,
}: TransportBarProps) {
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const volumeFill = muted ? 0 : volume * 100;

  return (
    <div className="transport">
      <div className="timeline">
        <span className="time">{formatTime(currentTime)}</span>
        <input
          type="range"
          className="timeline-range"
          min={0}
          max={duration || 0}
          step={0.01}
          value={Math.min(currentTime, duration || 0)}
          onChange={(event) => onSeek(Number(event.target.value))}
          style={{ '--fill': `${progress}%` } as CSSProperties}
          aria-label="Seek"
          disabled={!hasTrack}
        />
        <span className="time">{formatTime(duration)}</span>
      </div>

      <div className="transport-row">
        <div className="transport-main">
          <button
            type="button"
            className="icon-btn ghost"
            onClick={onPrevious}
            disabled={!hasTrack}
            aria-label="Previous track"
            title="Previous track"
          >
            <SkipBack size={18} />
          </button>
          <button
            type="button"
            className="play-btn"
            onClick={onToggle}
            disabled={!hasTrack}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={20} /> : <Play size={20} fill="currentColor" />}
          </button>
          <button
            type="button"
            className="icon-btn ghost"
            onClick={onNext}
            disabled={!hasTrack}
            aria-label="Next track"
            title="Next track"
          >
            <SkipForward size={18} />
          </button>
        </div>

        <div className="transport-meta">
          <span className={`status-dot ${playing ? 'on' : ''}`} />
          {playing ? 'Playing live' : hasTrack ? 'Ready' : 'No track loaded'}
        </div>

        <div className="transport-right">
          <div className="volume">
            <button
              type="button"
              className="icon-btn ghost"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(event) => onVolume(Number(event.target.value))}
              style={{ '--fill': `${volumeFill}%` } as CSSProperties}
              aria-label="Volume"
            />
          </div>
          <button
            type="button"
            className="icon-btn ghost"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
            title="Full screen preview"
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </div>
    </div>
  );
}
