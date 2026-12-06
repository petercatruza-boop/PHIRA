import { Music2, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import type { Track } from '../../types';
import { Section, formatTime } from '../ui';

interface MusicPanelProps {
  tracks: Track[];
  currentId: string | null;
  playing: boolean;
  error: string;
  onImport: (files: FileList) => void;
  onSelect: (index: number, autoplay: boolean) => void;
  onToggle: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onDismissError: () => void;
}

export function MusicPanel({
  tracks,
  currentId,
  playing,
  error,
  onImport,
  onSelect,
  onToggle,
  onRemove,
  onClear,
  onDismissError,
}: MusicPanelProps) {
  return (
    <>
      {error ? (
        <div className="alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onDismissError} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ) : null}

      <Section title="Audio library">
        <label className="dropzone">
          <Music2 size={18} />
          <span>
            <b>Import tracks</b>
            <small>MP3 · WAV · OGG · M4A · FLAC</small>
          </span>
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
            multiple
            onChange={(event) => {
              if (event.target.files?.length) onImport(event.target.files);
              event.target.value = '';
            }}
          />
        </label>

        {tracks.length ? (
          <ul className="track-list">
            {tracks.map((track, index) => {
              const active = track.id === currentId;
              return (
                <li key={track.id} className={active ? 'is-active' : ''}>
                  <button
                    type="button"
                    className="track-play"
                    onClick={() => (active ? onToggle() : onSelect(index, true))}
                    aria-label={`${playing && active ? 'Playing' : 'Play'} ${track.name}`}
                  >
                    {active && playing ? (
                      <Pause size={15} />
                    ) : (
                      <Play size={15} fill="currentColor" />
                    )}
                  </button>
                  <div className="track-info">
                    <b title={track.name}>{track.name}</b>
                    <small>
                      {formatTime(track.duration)}
                      {active ? ' · loaded' : ''}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="icon-btn tiny"
                    onClick={() => onRemove(track.id)}
                    aria-label={`Remove ${track.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="panel-hint">
            No tracks yet. Add audio to start the analyser and visualizer.
          </p>
        )}

        {tracks.length ? (
          <button type="button" className="btn-ghost full" onClick={onClear}>
            <Trash2 size={14} /> Clear library
          </button>
        ) : null}
      </Section>

      <Section title="Import tips">
        <ul className="tips">
          <li>
            <Plus size={13} /> Use WAV or 320 kbps MP3 for the cleanest spectrum.
          </li>
          <li>Playback can be paused at any time — the preview keeps the last frame.</li>
          <li>Next / previous in the transport cycles through your library.</li>
        </ul>
      </Section>
    </>
  );
}
