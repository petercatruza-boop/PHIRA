import { useState, type FormEvent } from 'react';
import { GripVertical, ImagePlus, Plus, Trash2, Type } from 'lucide-react';
import type { StickerLayer, TextLayer } from '../../types';
import { ColorField, Section, Slider, Toggle } from '../ui';

const FONTS = [
  { label: 'Space Grotesk', value: '"Space Grotesk", sans-serif' },
  { label: 'DM Sans', value: '"DM Sans", sans-serif' },
  { label: 'Serif', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Mono', value: '"Courier New", monospace' },
];

interface InsertPanelProps {
  layers: TextLayer[];
  stickers: StickerLayer[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onAdd: (layer: Omit<TextLayer, 'id'>) => void;
  onUpdateText: (id: string, patch: Partial<TextLayer>) => void;
  onUpdateSticker: (id: string, patch: Partial<StickerLayer>) => void;
  onRemoveText: (id: string) => void;
  onRemoveSticker: (id: string) => void;
  onImportStickers: (files: FileList) => void;
  onClear: () => void;
}

export function InsertPanel({
  layers,
  stickers,
  selectedId,
  onSelect,
  onAdd,
  onUpdateText,
  onUpdateSticker,
  onRemoveText,
  onRemoveSticker,
  onImportStickers,
  onClear,
}: InsertPanelProps) {
  const [text, setText] = useState('');
  const [font, setFont] = useState(FONTS[0].value);
  const [color, setColor] = useState('#ffffff');
  const [size, setSize] = useState(54);
  const [x, setX] = useState(0.5);
  const [y, setY] = useState(0.74);
  const [glow, setGlow] = useState(true);
  const [shadow, setShadow] = useState(true);

  const selectedText = layers.find((layer) => layer.id === selectedId) ?? null;
  const selectedSticker = stickers.find((sticker) => sticker.id === selectedId) ?? null;
  const totalLayers = layers.length + stickers.length;

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    onAdd({ text: text.trim(), font, color, size, x, y, glow, shadow });
    setText('');
  };

  return (
    <>
      <Section title="Add text">
        <form className="insert-form" onSubmit={add}>
          <label className="field">
            <span>Text</span>
            <input
              type="text"
              value={text}
              maxLength={90}
              placeholder="ARTIST NAME"
              onChange={(event) => setText(event.target.value)}
            />
          </label>

          <label className="field">
            <span>Font</span>
            <select value={font} onChange={(event) => setFont(event.target.value)}>
              {FONTS.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <ColorField label="Text color" value={color} onChange={setColor} />

          <Slider
            label="Size"
            min={16}
            max={140}
            step={1}
            value={size}
            onChange={setSize}
            format={(value) => `${Math.round(value)} px`}
          />
          <Slider
            label="Horizontal position"
            min={0.05}
            max={0.95}
            value={x}
            onChange={setX}
            format={(value) => `${Math.round(value * 100)}%`}
          />
          <Slider
            label="Vertical position"
            min={0.05}
            max={0.95}
            value={y}
            onChange={setY}
            format={(value) => `${Math.round(value * 100)}%`}
          />

          <Toggle label="Neon glow" checked={glow} onChange={setGlow} />
          <Toggle label="Drop shadow" checked={shadow} onChange={setShadow} />

          <button type="submit" className="btn-primary full" disabled={!text.trim()}>
            <Plus size={16} /> Add to scene
          </button>
        </form>
      </Section>

      <Section title="Logos & stickers">
        <label className="dropzone">
          <ImagePlus size={18} />
          <span>
            <b>Upload logo or sticker</b>
            <small>PNG, JPG, WebP, SVG · transparent PNG works best</small>
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              if (event.target.files?.length) onImportStickers(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
        <p className="panel-hint layer-hint">
          <GripVertical size={14} /> Drag any layer directly on the preview to place it.
        </p>
      </Section>

      <Section
        title={`Layers (${totalLayers})`}
        action={
          totalLayers ? (
            <button type="button" className="link-btn danger" onClick={onClear}>
              Clear
            </button>
          ) : null
        }
      >
        {totalLayers ? (
          <ul className="layer-list">
            {stickers.map((sticker) => (
              <li
                key={sticker.id}
                className={selectedId === sticker.id ? 'active' : ''}
                onClick={() => onSelect(sticker.id)}
              >
                <img className="layer-thumb" src={sticker.src} alt="" />
                <div>
                  <b>{sticker.name}</b>
                  <small>
                    Sticker · {Math.round(sticker.scale * 100)}% height ·{' '}
                    {sticker.rotation}°
                  </small>
                </div>
                <button
                  type="button"
                  className="icon-btn tiny"
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemoveSticker(sticker.id);
                  }}
                  aria-label={`Remove ${sticker.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
            {layers.map((layer) => (
              <li
                key={layer.id}
                className={selectedId === layer.id ? 'active' : ''}
                onClick={() => onSelect(layer.id)}
              >
                <span className="layer-dot" style={{ background: layer.color }} />
                <div>
                  <b>{layer.text}</b>
                  <small>
                    Text · {Math.round(layer.size)} px · {layer.glow ? 'neon' : 'flat'}
                  </small>
                </div>
                <button
                  type="button"
                  className="icon-btn tiny"
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemoveText(layer.id);
                  }}
                  aria-label={`Remove ${layer.text}`}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="panel-hint">
            <Type size={14} /> Titles, logos and stickers you add appear on the live
            canvas and in exports.
          </p>
        )}
      </Section>

      {selectedSticker ? (
        <Section title="Selected sticker">
          <Slider
            label="Size"
            min={0.04}
            max={0.8}
            step={0.01}
            value={selectedSticker.scale}
            onChange={(scale) => onUpdateSticker(selectedSticker.id, { scale })}
            format={(value) => `${Math.round(value * 100)}% height`}
          />
          <Slider
            label="Rotation"
            min={-180}
            max={180}
            step={1}
            value={selectedSticker.rotation}
            onChange={(rotation) => onUpdateSticker(selectedSticker.id, { rotation })}
            format={(value) => `${Math.round(value)}°`}
          />
          <Slider
            label="Opacity"
            min={0.1}
            max={1}
            step={0.01}
            value={selectedSticker.opacity}
            onChange={(opacity) => onUpdateSticker(selectedSticker.id, { opacity })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
          <Slider
            label="Horizontal position"
            min={0.05}
            max={0.95}
            value={selectedSticker.x}
            onChange={(nextX) => onUpdateSticker(selectedSticker.id, { x: nextX })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
          <Slider
            label="Vertical position"
            min={0.05}
            max={0.95}
            value={selectedSticker.y}
            onChange={(nextY) => onUpdateSticker(selectedSticker.id, { y: nextY })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
        </Section>
      ) : null}

      {selectedText ? (
        <Section title="Selected text">
          <Slider
            label="Size"
            min={16}
            max={140}
            step={1}
            value={selectedText.size}
            onChange={(nextSize) => onUpdateText(selectedText.id, { size: nextSize })}
            format={(value) => `${Math.round(value)} px`}
          />
          <ColorField
            label="Text color"
            value={selectedText.color}
            onChange={(nextColor) => onUpdateText(selectedText.id, { color: nextColor })}
          />
          <Toggle
            label="Neon glow"
            checked={selectedText.glow}
            onChange={(nextGlow) => onUpdateText(selectedText.id, { glow: nextGlow })}
          />
          <Toggle
            label="Drop shadow"
            checked={selectedText.shadow}
            onChange={(nextShadow) => onUpdateText(selectedText.id, { shadow: nextShadow })}
          />
          <Slider
            label="Horizontal position"
            min={0.05}
            max={0.95}
            value={selectedText.x}
            onChange={(nextX) => onUpdateText(selectedText.id, { x: nextX })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
          <Slider
            label="Vertical position"
            min={0.05}
            max={0.95}
            value={selectedText.y}
            onChange={(nextY) => onUpdateText(selectedText.id, { y: nextY })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
        </Section>
      ) : null}
    </>
  );
}
