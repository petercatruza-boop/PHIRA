import { ImagePlus, Trash2 } from 'lucide-react';
import type { PhotoSettings } from '../../types';
import { Section, Slider, Toggle } from '../ui';

const PRESETS: {
  id: string;
  name: string;
  values: Partial<PhotoSettings>;
}[] = [
  { id: 'original', name: 'Original', values: { brightness: 100, contrast: 100, saturation: 100, blur: 0 } },
  { id: 'cinematic', name: 'Cinematic', values: { brightness: 92, contrast: 118, saturation: 86, blur: 1 } },
  { id: 'noir', name: 'Noir', values: { brightness: 90, contrast: 135, saturation: 0, blur: 1 } },
  { id: 'warm', name: 'Warm', values: { brightness: 108, contrast: 104, saturation: 125, blur: 0 } },
  { id: 'vivid', name: 'Vivid', values: { brightness: 104, contrast: 122, saturation: 165, blur: 0 } },
  { id: 'dreamy', name: 'Dreamy', values: { brightness: 106, contrast: 92, saturation: 120, blur: 6 } },
];

interface PhotoPanelProps {
  photoUrl: string | null;
  photoSettings: PhotoSettings;
  onImport: (files: FileList) => void;
  onRemove: () => void;
  onChange: (settings: PhotoSettings) => void;
}

export function PhotoPanel({
  photoUrl,
  photoSettings,
  onImport,
  onRemove,
  onChange,
}: PhotoPanelProps) {
  return (
    <>
      <Section
        title="Background photo"
        action={
          photoUrl ? (
            <button
              type="button"
              className="icon-btn tiny"
              onClick={onRemove}
              aria-label="Remove background photo"
            >
              <Trash2 size={14} />
            </button>
          ) : null
        }
      >
        {photoUrl ? (
          <div className="photo-preview">
            <img src={photoUrl} alt="Current background" />
            <label className="photo-replace">
              Replace
              <input
                type="file"
                accept="image/*"
                onChange={(event) => {
                  if (event.target.files?.length) onImport(event.target.files);
                  event.target.value = '';
                }}
              />
            </label>
          </div>
        ) : (
          <label className="dropzone">
            <ImagePlus size={18} />
            <span>
              <b>Add a photo</b>
              <small>JPG, PNG, WebP · used as the scene backdrop</small>
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                if (event.target.files?.length) onImport(event.target.files);
                event.target.value = '';
              }}
            />
          </label>
        )}

        <Toggle
          label="Show photo in scene"
          hint="Blend the photo behind the reactive visuals."
          checked={photoSettings.visible}
          onChange={(visible) => onChange({ ...photoSettings, visible })}
        />
      </Section>

      <Section title="Cinematic filters">
        <div className="chip-grid">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="chip"
              onClick={() => onChange({ ...photoSettings, ...preset.values })}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Image adjustments">
        <Slider
          label="Brightness"
          min={30}
          max={160}
          step={1}
          value={photoSettings.brightness}
          onChange={(brightness) => onChange({ ...photoSettings, brightness })}
          format={(value) => `${Math.round(value)}%`}
        />
        <Slider
          label="Contrast"
          min={30}
          max={190}
          step={1}
          value={photoSettings.contrast}
          onChange={(contrast) => onChange({ ...photoSettings, contrast })}
          format={(value) => `${Math.round(value)}%`}
        />
        <Slider
          label="Saturation"
          min={0}
          max={220}
          step={1}
          value={photoSettings.saturation}
          onChange={(saturation) => onChange({ ...photoSettings, saturation })}
          format={(value) => `${Math.round(value)}%`}
        />
        <Slider
          label="Blur"
          min={0}
          max={24}
          step={0.5}
          value={photoSettings.blur}
          onChange={(blur) => onChange({ ...photoSettings, blur })}
          format={(value) => `${value.toFixed(1)} px`}
        />
        <Slider
          label="Blend strength"
          min={0.1}
          max={1}
          step={0.01}
          value={photoSettings.opacity}
          onChange={(opacity) => onChange({ ...photoSettings, opacity })}
          format={(value) => `${Math.round(value * 100)}%`}
        />
      </Section>
    </>
  );
}
