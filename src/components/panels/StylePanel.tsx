import { Check, Sparkles } from 'lucide-react';
import { STYLE_PRESETS } from '../../data/styles';
import { Section } from '../ui';

interface StylePanelProps {
  activeId: string;
  onSelect: (styleId: string) => void;
}

export function StylePanel({ activeId, onSelect }: StylePanelProps) {
  return (
    <>
      <Section title="Style library">
        <p className="panel-hint">
          Every template sets its own palette, renderer and motion character.
          Tap one to apply it instantly.
        </p>
        <div className="style-grid">
          {STYLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`style-card ${activeId === preset.id ? 'is-active' : ''}`}
              onClick={() => onSelect(preset.id)}
              aria-pressed={activeId === preset.id}
            >
              <span className="style-art" style={{ background: preset.art }}>
                <span className="style-orb" />
                {activeId === preset.id ? (
                  <span className="style-check">
                    <Check size={12} />
                  </span>
                ) : null}
              </span>
              <span className="style-name">{preset.name}</span>
              <span className="style-mood">{preset.mood}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="How styles work">
        <p className="panel-hint">
          Styles are editable presets. Change colors, size and motion in
          Customize without losing the selected renderer.
        </p>
        <div className="style-tip">
          <Sparkles size={15} />
          <span>
            Best export results: Neon Cyberpunk for club tracks, Minimalist
            Spectrum for vocals, Cinematic Atmosphere for storytelling.
          </span>
        </div>
      </Section>
    </>
  );
}
