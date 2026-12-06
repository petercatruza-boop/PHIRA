import { Crown, Download, Settings } from 'lucide-react';

interface TopBarProps {
  onSettings: () => void;
  onPremium: () => void;
  onExport: () => void;
  recording: boolean;
  progress: number;
  canExport: boolean;
}

export function TopBar({
  onSettings,
  onPremium,
  onExport,
  recording,
  progress,
  canExport,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="logo-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="brand-text">
          <b>Music Visualizer</b>
          <small>STUDIO</small>
        </div>
      </div>

      <div className="top-actions">
        <span className="hd-badge">VIDEO EXPORT</span>
        <button
          type="button"
          className="icon-btn"
          onClick={onSettings}
          aria-label="Settings"
          title="Settings"
        >
          <Settings size={18} />
        </button>
        <button type="button" className="btn-premium" onClick={onPremium}>
          <Crown size={16} />
          <span className="btn-label">Premium</span>
        </button>
        <button
          type="button"
          className="btn-export"
          onClick={onExport}
          disabled={recording || !canExport}
          title={canExport ? 'Export a video' : 'Import a track to export'}
        >
          <Download size={16} />
          <span className="btn-label">
            {recording ? `Rendering ${Math.round(progress * 100)}%` : 'Export'}
          </span>
          {recording ? (
            <i className="export-progress" style={{ width: `${progress * 100}%` }} />
          ) : null}
        </button>
      </div>
    </header>
  );
}
