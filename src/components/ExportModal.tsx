import { AlertTriangle, Download, Film, Loader2, X } from 'lucide-react';
import { formatTime } from './ui';
import { Modal } from './Modal';

interface ExportModalProps {
  supported: boolean;
  fps: 30 | 60;
  resolution: 720 | 1080;
  lowMemory: boolean;
  duration: number;
  busy: boolean;
  progress: number;
  stage: string;
  onFpsChange: (fps: 30 | 60) => void;
  onResolutionChange: (resolution: 720 | 1080) => void;
  onStartOffline: () => void;
  onStartPreview: () => void;
  onCancel: () => void;
  onClose: () => void;
}

export function ExportModal({
  supported,
  fps,
  resolution,
  lowMemory,
  duration,
  busy,
  progress,
  stage,
  onFpsChange,
  onResolutionChange,
  onStartOffline,
  onStartPreview,
  onCancel,
  onClose,
}: ExportModalProps) {
  return (
    <Modal
      title="Export video"
      subtitle="Render the full track offline, or capture a quick preview."
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <section className="modal-section">
        <h3>Full video · MP4</h3>
        <div className="segmented two export-choice">
          <button
            type="button"
            className={resolution === 1080 ? 'is-active' : ''}
            disabled={busy}
            onClick={() => onResolutionChange(1080)}
          >
            <b>1080p</b>
            <small>Full HD · sharper file</small>
          </button>
          <button
            type="button"
            className={resolution === 720 ? 'is-active' : ''}
            disabled={busy}
            onClick={() => onResolutionChange(720)}
          >
            <b>720p</b>
            <small>Lighter · phone friendly</small>
          </button>
        </div>
        <div className="segmented two">
          <button
            type="button"
            className={fps === 30 ? 'is-active' : ''}
            disabled={busy}
            onClick={() => onFpsChange(30)}
          >
            <b>30 FPS</b>
            <small>Cinematic · smaller file</small>
          </button>
          <button
            type="button"
            className={fps === 60 ? 'is-active' : ''}
            disabled={busy}
            onClick={() => onFpsChange(60)}
          >
            <b>60 FPS</b>
            <small>Smooth · larger file</small>
          </button>
        </div>
        <p className="modal-note export-note">
          <Film size={15} />
          {resolution === 1080 ? '1920×1080' : '1280×720'} · H.264 + AAC · full track
          {duration ? ` (${formatTime(duration)})` : ''} · exact audio sync.
          Rendering runs faster than real time and stays on this device.
        </p>
        {lowMemory ? (
          <p className="modal-note export-note">
            <AlertTriangle size={15} />
            Low-memory mode is active. 720p at 30 FPS is recommended on this device.
          </p>
        ) : null}
        {duration > 360 ? (
          <p className="modal-note export-warning">
            <AlertTriangle size={15} />
            This track is over 6 minutes. The MP4 is assembled in memory, so export
            may need extra RAM.
          </p>
        ) : null}
        {!supported ? (
          <p className="modal-note export-warning">
            <AlertTriangle size={15} />
            Offline MP4 rendering needs WebCodecs (Chrome or Edge on desktop). The
            quick preview still works here.
          </p>
        ) : null}
        <button
          type="button"
          className="btn-primary full"
          disabled={busy || !supported}
          onClick={onStartOffline}
        >
          <Download size={16} /> Render {resolution}p MP4
        </button>
      </section>

      <section className="modal-section">
        <h3>Quick preview · WebM</h3>
        <p className="modal-note">
          <Film size={15} />
          960×540 real-time capture, up to 15 seconds. Fast and reliable, ideal for
          sharing a clip.
        </p>
        <button
          type="button"
          className="btn-ghost full"
          disabled={busy}
          onClick={onStartPreview}
        >
          Record quick preview
        </button>
      </section>

      {busy ? (
        <section className="modal-section export-progress-block">
          <h3>{stage || 'Rendering'}</h3>
          <div className="export-bar" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
            <i style={{ width: `${Math.max(2, progress * 100)}%` }} />
          </div>
          <div className="export-row">
            <span>{Math.round(progress * 100)}%</span>
            <button type="button" className="link-btn danger" onClick={onCancel}>
              <X size={13} /> Cancel
            </button>
          </div>
          {stage.toLowerCase().includes('render') ? (
            <p className="export-status">
              <Loader2 size={13} className="spin" /> Keep this tab open while the video
              is encoded.
            </p>
          ) : null}
        </section>
      ) : null}
    </Modal>
  );
}
