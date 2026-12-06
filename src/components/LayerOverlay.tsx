import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { StickerLayer, TextLayer } from '../types';

type LayerKind = 'text' | 'sticker';

interface DragState {
  id: string;
  kind: LayerKind;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  stageWidth: number;
  stageHeight: number;
}

interface LayerBox {
  id: string;
  kind: LayerKind;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  label: string;
}

interface LayerOverlayProps {
  stageRef: RefObject<HTMLDivElement | null>;
  textLayers: TextLayer[];
  stickers: StickerLayer[];
  selectedId: string | null;
  disabled: boolean;
  onSelect: (id: string | null) => void;
  onMoveText: (id: string, x: number, y: number) => void;
  onMoveSticker: (id: string, x: number, y: number) => void;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function LayerOverlay({
  stageRef,
  textLayers = [],
  stickers = [],
  selectedId,
  disabled,
  onSelect,
  onMoveText,
  onMoveSticker,
}: LayerOverlayProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measureRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const update = () =>
      setSize({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [stageRef]);

  if (disabled || size.width === 0 || size.height === 0) return null;

  const ctx = measureRef.current?.getContext('2d') ?? null;
  const boxes: LayerBox[] = [];

  stickers.forEach((sticker) => {
    const height = sticker.scale * size.height;
    const ratio = sticker.image.naturalWidth / (sticker.image.naturalHeight || 1);
    const width = height * ratio;
    const angle = (Math.abs(sticker.rotation) * Math.PI) / 180;
    const boxWidth = Math.abs(width * Math.cos(angle)) + Math.abs(height * Math.sin(angle));
    const boxHeight = Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle));
    boxes.push({
      id: sticker.id,
      kind: 'sticker',
      x: sticker.x,
      y: sticker.y,
      width: Math.max(18, boxWidth),
      height: Math.max(18, boxHeight),
      rotation: sticker.rotation,
      label: sticker.name,
    });
  });

  textLayers.forEach((layer) => {
    if (!layer.text.trim()) return;
    const fontSize = Math.max(10, layer.size * (size.height / 720));
    let width = layer.text.length * fontSize * 0.58;
    if (ctx) {
      ctx.font = `600 ${fontSize}px ${layer.font}`;
      width = ctx.measureText(layer.text).width;
    }
    const padding = fontSize * 0.4;
    boxes.push({
      id: layer.id,
      kind: 'text',
      x: layer.x,
      y: layer.y,
      width: Math.max(30, width + padding * 2),
      height: Math.max(24, fontSize * 1.35 + padding),
      rotation: 0,
      label: 'Text · drag to move',
    });
  });

  if (!boxes.length) return null;

  const startDrag = (event: PointerEvent<HTMLDivElement>, box: LayerBox) => {
    event.preventDefault();
    event.stopPropagation();
    onSelect(box.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      id: box.id,
      kind: box.kind,
      startX: event.clientX,
      startY: event.clientY,
      originX: box.x,
      originY: box.y,
      stageWidth: size.width,
      stageHeight: size.height,
    };
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const x = clamp01(drag.originX + (event.clientX - drag.startX) / drag.stageWidth);
    const y = clamp01(drag.originY + (event.clientY - drag.startY) / drag.stageHeight);
    if (drag.kind === 'text') onMoveText(drag.id, x, y);
    else onMoveSticker(drag.id, x, y);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className="layer-overlay">
      <canvas ref={measureRef} className="layer-measure" aria-hidden="true" />
      {boxes.map((box) => (
        <div
          key={box.id}
          className={`layer-box ${selectedId === box.id ? 'selected' : ''}`}
          style={{
            left: box.x * size.width - box.width / 2,
            top: box.y * size.height - box.height / 2,
            width: box.width,
            height: box.height,
            transform: box.rotation ? `rotate(${box.rotation}deg)` : undefined,
          }}
          onPointerDown={(event) => startDrag(event, box)}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={() => {
            dragRef.current = null;
          }}
        >
          {selectedId === box.id ? <span className="layer-box-tag">{box.label}</span> : null}
        </div>
      ))}
    </div>
  );
}
