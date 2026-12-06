import { RotateCcw } from 'lucide-react';
import type { VisualSettings } from '../../types';
import { ColorField, Section, Slider } from '../ui';

interface CustomizePanelProps {
  visual: VisualSettings;
  onChange: (visual: VisualSettings) => void;
  onReset: () => void;
}

export function CustomizePanel({ visual, onChange, onReset }: CustomizePanelProps) {
  const patch = (partial: Partial<VisualSettings>) =>
    onChange({ ...visual, ...partial });

  return (
    <>
      <Section
        title="Palette"
        action={
          <button type="button" className="icon-btn tiny" onClick={onReset} aria-label="Reset visuals">
            <RotateCcw size={14} />
          </button>
        }
      >
        <div className="color-row">
          <ColorField
            label="Primary"
            value={visual.primary}
            onChange={(primary) => patch({ primary })}
          />
          <ColorField
            label="Secondary"
            value={visual.secondary}
            onChange={(secondary) => patch({ secondary })}
          />
          <ColorField
            label="Accent"
            value={visual.accent}
            onChange={(accent) => patch({ accent })}
          />
        </div>
      </Section>

      <Section title="Visualizer">
        <Slider
          label="Spectrum size"
          min={0.6}
          max={1.8}
          value={visual.spectrumSize}
          onChange={(spectrumSize) => patch({ spectrumSize })}
          format={(value) => `${Math.round(value * 100)}%`}
        />
        <Slider
          label="Animation speed"
          min={0.3}
          max={2.5}
          value={visual.speed}
          onChange={(speed) => patch({ speed })}
          format={(value) => `${value.toFixed(2)}×`}
        />
        <Slider
          label="Animation intensity"
          min={0.3}
          max={1.8}
          value={visual.intensity}
          onChange={(intensity) => patch({ intensity })}
          format={(value) => `${Math.round(value * 100)}%`}
        />
        <Slider
          label="Glow intensity"
          min={0}
          max={1.6}
          value={visual.glow}
          onChange={(glow) => patch({ glow })}
          format={(value) => `${Math.round(value * 100)}%`}
        />
        <Slider
          label="Equalizer sensitivity"
          min={0.5}
          max={2}
          value={visual.sensitivity}
          onChange={(sensitivity) => patch({ sensitivity })}
          format={(value) => `${value.toFixed(2)}×`}
        />
        <Slider
          label="Particle density"
          min={0}
          max={2}
          value={visual.particles}
          onChange={(particles) => patch({ particles })}
          format={(value) => `${Math.round(value * 100)}%`}
        />
      </Section>

      <Section title="Placement">
        <Slider
          label="Horizontal position"
          min={-0.7}
          max={0.7}
          value={visual.offsetX}
          onChange={(offsetX) => patch({ offsetX })}
          format={(value) => (value === 0 ? 'Center' : `${Math.round(value * 100)}%`)}
        />
        <Slider
          label="Vertical position"
          min={-0.5}
          max={0.5}
          value={visual.offsetY}
          onChange={(offsetY) => patch({ offsetY })}
          format={(value) => (value === 0 ? 'Center' : `${Math.round(value * 100)}%`)}
        />
      </Section>
    </>
  );
}
