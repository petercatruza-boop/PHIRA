import { useState } from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import type { AppSettings } from '../types';
import { Modal } from './Modal';
import { Toggle } from './ui';

interface SettingsModalProps {
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
  onResetProject: () => void;
  onClose: () => void;
}

const QUALITY_OPTIONS = [
  { value: 1, label: 'Performance', hint: 'Smooth on low-memory phones' },
  { value: 1.5, label: 'Balanced', hint: 'Sharp and efficient' },
  { value: 2, label: 'Ultra', hint: 'Retina / desktop displays' },
];

export function SettingsModal({
  settings,
  onChange,
  onResetProject,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <Modal
      title="Settings"
      subtitle="Performance and playback preferences."
      onClose={onClose}
    >
      <section className="modal-section">
        <h3>Render quality</h3>
        <div className="segmented">
          {QUALITY_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={settings.maxDpr === option.value ? 'is-active' : ''}
              disabled={settings.lowMemory}
              onClick={() => onChange({ ...settings, maxDpr: option.value })}
            >
              <b>{option.label}</b>
              <small>{option.hint}</small>
            </button>
          ))}
        </div>
        <Toggle
          label="Low-memory mode"
          hint="Caps canvas rendering at 1× and thins particles. Recommended on phones and tablets."
          checked={settings.lowMemory}
          onChange={(lowMemory) => onChange({ ...settings, lowMemory })}
        />
      </section>

      <section className="modal-section">
        <h3>Motion</h3>
        <Toggle
          label="Reduce motion"
          hint="Calms background drift and lowers particle counts."
          checked={settings.reduceMotion}
          onChange={(checked) => onChange({ ...settings, reduceMotion: checked })}
        />
        <Toggle
          label="Beat flash"
          hint="Short light pulse on detected kicks."
          checked={settings.flashOnBeat}
          onChange={(checked) => onChange({ ...settings, flashOnBeat: checked })}
        />
      </section>

      <section className="modal-section">
        <h3>Project</h3>
        <p className="modal-note">
          <ShieldCheck size={15} />
          Everything runs locally in your browser. Audio and photos never leave
          your device.
        </p>
        <button
          type="button"
          className={`btn-danger ${confirmReset ? 'is-confirmed' : ''}`}
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true);
              return;
            }
            onResetProject();
            setConfirmReset(false);
            onClose();
          }}
        >
          <RotateCcw size={15} />
          {confirmReset ? 'Press again to erase the project' : 'Reset project'}
        </button>
      </section>
    </Modal>
  );
}
