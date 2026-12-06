import type {
  AppSettings,
  PhotoSettings,
  SceneConfig,
  StickerLayer,
  TextLayer,
  VisualSettings,
} from '../types';

export interface FrameAnalysis {
  bins: Uint8Array;
  timeData: Uint8Array;
  bass: number;
  lowMid: number;
  mid: number;
  high: number;
  energy: number;
  beat: number;
  time: number;
}

const FALLBACK_PRIMARY = '#8b5cf6';
const FALLBACK_SECONDARY = '#22d3ee';
const FALLBACK_ACCENT = '#f472b6';

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

function hexToRgb(hex: string): [number, number, number] {
  const fallback: [number, number, number] = [139, 92, 246];
  if (!hex) return fallback;
  let value = hex.replace('#', '').trim();
  if (value.length === 3) {
    value = value
      .split('')
      .map((char) => char + char)
      .join('');
  }
  if (!/^[0-9a-f]{6}$/i.test(value)) return fallback;
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function mix(a: string, b: string, amount: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const t = clamp(amount, 0, 1);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)}, ${Math.round(
    g1 + (g2 - g1) * t,
  )}, ${Math.round(b1 + (b2 - b1) * t)})`;
}

function average(bins: Uint8Array, from: number, to: number): number {
  if (!bins.length) return 0;
  const start = Math.max(0, Math.min(bins.length - 1, Math.floor(from)));
  const end = Math.max(start + 1, Math.min(bins.length, Math.floor(to)));
  let total = 0;
  for (let i = start; i < end; i += 1) total += bins[i];
  return total / (end - start) / 255;
}

function binAt(bins: Uint8Array, position: number): number {
  if (!bins.length) return 0;
  const usable = Math.max(1, Math.floor(bins.length * 0.72));
  const index = Math.min(
    bins.length - 1,
    Math.floor(Math.pow(clamp(position), 1.9) * usable),
  );
  return bins[index] / 255;
}

function circleGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha = 0.7,
) {
  if (radius <= 0) return;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, rgba(color, alpha));
  gradient.addColorStop(0.45, rgba(color, alpha * 0.28));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  visual: VisualSettings,
  frame: FrameAnalysis,
  reduceMotion: boolean,
) {
  ctx.fillStyle = '#05040c';
  ctx.fillRect(0, 0, w, h);

  const t = frame.time;
  const drift = reduceMotion ? 0 : 1;
  const x1 = w * (0.5 + Math.sin(t * 0.11) * 0.16 * drift);
  const y1 = h * (0.36 + Math.cos(t * 0.09) * 0.08 * drift);
  const gradient = ctx.createRadialGradient(
    x1,
    y1,
    h * 0.02,
    x1,
    y1,
    Math.max(w, h) * 0.9,
  );
  gradient.addColorStop(0, rgba(visual.primary, 0.24));
  gradient.addColorStop(0.42, rgba(visual.secondary, 0.08));
  gradient.addColorStop(1, 'rgba(4, 3, 11, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bob = reduceMotion ? 0 : 1;
  circleGlow(
    ctx,
    w * (0.22 + Math.sin(t * 0.13) * 0.04 * bob),
    h * (0.72 + Math.cos(t * 0.1) * 0.03 * bob),
    Math.max(w, h) * (0.32 + frame.energy * 0.1),
    visual.accent,
    0.16,
  );
  circleGlow(
    ctx,
    w * 0.82,
    h * 0.18,
    Math.max(w, h) * 0.28,
    visual.secondary,
    0.12,
  );
  ctx.restore();
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: SceneConfig,
) {
  const { photo, photoSettings } = scene;
  if (!photo || !photoSettings.visible) return;

  const filter = [
    `brightness(${photoSettings.brightness}%)`,
    `contrast(${photoSettings.contrast}%)`,
    `saturate(${photoSettings.saturation}%)`,
    `blur(${photoSettings.blur}px)`,
  ].join(' ');

  const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
  const iw = photo.naturalWidth * scale;
  const ih = photo.naturalHeight * scale;

  ctx.save();
  ctx.globalAlpha = clamp(photoSettings.opacity, 0, 1);
  ctx.filter = filter;
  ctx.drawImage(photo, (w - iw) / 2, (h - ih) / 2, iw, ih);
  ctx.restore();

  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(4, 4, 12, 0.25)');
  shade.addColorStop(0.55, 'rgba(4, 4, 12, 0.42)');
  shade.addColorStop(1, 'rgba(4, 4, 12, 0.8)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cx: number,
  cy: number,
) {
  const count = 72;
  const margin = w * 0.07;
  const usableWidth = w - margin * 2;
  const barWidth = usableWidth / count;
  const gap = Math.min(4, barWidth * 0.32);
  const maxHeight = h * 0.34 * visual.spectrumSize;

  const gradient = ctx.createLinearGradient(0, cy - maxHeight, 0, cy + maxHeight);
  gradient.addColorStop(0, visual.accent);
  gradient.addColorStop(0.5, visual.primary);
  gradient.addColorStop(1, visual.secondary);

  const baseHeight = h * 0.012;

  for (let i = 0; i < count; i += 1) {
    const value = binAt(frame.bins, i / count) * visual.intensity;
    const peak = Math.max(
      baseHeight,
      value * maxHeight * (1 + frame.bass * 0.32) + frame.energy * h * 0.02,
    );
    const x = margin + i * barWidth;
    const y = cy - peak / 2;
    const radius = Math.max(2, Math.min(6, (barWidth - gap) / 2));

    ctx.fillStyle = gradient;
    ctx.globalAlpha = 0.38 + value * 0.62;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(1, barWidth - gap), peak, radius);
    ctx.fill();

    if (visual.glow > 0.05) {
      // Layered bloom instead of shadowBlur — far cheaper at 1080p.
      const bloom = 2 + 7 * visual.glow;
      ctx.beginPath();
      ctx.roundRect(
        x - bloom,
        y - bloom,
        Math.max(1, barWidth - gap) + bloom * 2,
        peak + bloom * 2,
        radius + bloom,
      );
      ctx.fillStyle = rgba(visual.primary, 0.08 + value * 0.1);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Floor reflection line
  const floor = ctx.createLinearGradient(margin, 0, w - margin, 0);
  floor.addColorStop(0, rgba(visual.secondary, 0));
  floor.addColorStop(0.5, rgba(visual.accent, 0.5 + frame.energy * 0.3));
  floor.addColorStop(1, rgba(visual.primary, 0));
  ctx.fillStyle = floor;
  ctx.fillRect(margin, cy + maxHeight * 0.72, usableWidth, 1.5);
}

function drawRadial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cx: number,
  cy: number,
) {
  const minSide = Math.min(w, h);
  const baseRadius = minSide * 0.2 * visual.spectrumSize;
  const count = 128;
  const rotation = frame.time * 0.16;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + rotation;
    const mirrored = Math.abs((i / count) * 2 - 1);
    const value = binAt(frame.bins, mirrored) * visual.intensity;
    const length =
      minSide * 0.012 +
      value * minSide * 0.19 * visual.spectrumSize +
      frame.bass * minSide * 0.035;
    const inner = baseRadius + frame.beat * minSide * 0.008;
    const outer = inner + length;
    const color = i % 2 === 0 ? visual.secondary : visual.accent;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    if (visual.glow > 0.05) {
      ctx.strokeStyle = rgba(color, 0.09 + value * 0.1);
      ctx.lineWidth = 1.5 + value * 3 + 5.5 * visual.glow;
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(color, 0.45 + value * 0.55);
    ctx.lineWidth = 1.5 + value * 3;
    ctx.stroke();
  }

  circleGlow(
    ctx,
    cx,
    cy,
    baseRadius * 1.65,
    visual.primary,
    0.32 + frame.bass * 0.3,
  );
  circleGlow(
    ctx,
    cx,
    cy,
    baseRadius * 0.72,
    visual.accent,
    0.22 + frame.beat * 0.28,
  );

  ctx.beginPath();
  ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
  if (visual.glow > 0.05) {
    ctx.strokeStyle = rgba(visual.primary, 0.13);
    ctx.lineWidth = 2 + frame.bass * 5 + 8 * visual.glow;
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(visual.primary, 0.85);
  ctx.lineWidth = 2 + frame.bass * 5;
  ctx.stroke();

  ctx.strokeStyle = rgba(visual.secondary, 0.28);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, baseRadius * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function hash(n: number): number {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function drawOrbit(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cx: number,
  cy: number,
  reduceMotion: boolean,
  lowMemory = false,
) {
  const minSide = Math.min(w, h);
  const density = (reduceMotion ? 0.55 : 1) * (lowMemory ? 0.55 : 1);
  const count = Math.round((70 + visual.particles * 70) * density);
  const rotation = frame.time * 0.18;
  const starCount = lowMemory ? 42 : 80;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < starCount; i += 1) {
    const starX = hash(i + 1) * w;
    const starY = hash(i + 41) * h;
    const alpha = 0.12 + hash(i + 91) * 0.35;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.arc(starX, starY, 0.6 + hash(i + 7) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  circleGlow(ctx, cx, cy, minSide * (0.32 + frame.bass * 0.2), visual.primary, 0.3);
  circleGlow(ctx, cx, cy, minSide * 0.16, visual.accent, 0.35 + frame.beat * 0.3);

  for (let i = 0; i < count; i += 1) {
    const ratio = i / count;
    const angle =
      i * 2.399 + rotation * (1 + (i % 4) * 0.22) + frame.time * 0.02;
    const value = binAt(frame.bins, (i * 37) % 101 / 100) * visual.intensity;
    const radius =
      Math.sqrt(ratio) * minSide * 0.5 * visual.spectrumSize +
      value * minSide * 0.09 +
      frame.beat * minSide * 0.01;
    const squash = 0.68 + Math.sin(frame.time * 0.2) * 0.02;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius * squash;
    const size = 0.9 + (i % 4) * 0.5 + value * 3 + frame.energy * 1.2;
    const color =
      i % 5 === 0 ? visual.accent : i % 2 === 0 ? visual.secondary : visual.primary;

    if (visual.glow > 0.05) {
      ctx.fillStyle = rgba(color, 0.09 + value * 0.08);
      ctx.beginPath();
      ctx.arc(x, y, size + 3 + 4 * visual.glow, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = rgba(color, 0.35 + value * 0.6);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbit rings
  for (let ring = 1; ring <= 3; ring += 1) {
    ctx.strokeStyle = rgba(visual.secondary, 0.07 + ring * 0.015);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      minSide * 0.14 * ring * visual.spectrumSize,
      minSide * 0.14 * ring * visual.spectrumSize * 0.68,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawRings(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cx: number,
  cy: number,
) {
  const minSide = Math.min(w, h);
  const ringCount = 7;
  const points = 96;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';

  for (let ring = 0; ring < ringCount; ring += 1) {
    const base =
      (minSide * 0.06 + ring * minSide * 0.052) * visual.spectrumSize +
      frame.bass * minSide * 0.035;
    const color = [visual.primary, visual.secondary, visual.accent][ring % 3];
    const rotation = frame.time * (0.12 + ring * 0.02) * (ring % 2 ? -1 : 1);

    ctx.beginPath();
    for (let p = 0; p <= points; p += 1) {
      const angle = (p / points) * Math.PI * 2 + rotation;
      const value =
        binAt(frame.bins, (p / points + ring * 0.07) % 1) * visual.intensity;
      const radius = base + value * minSide * 0.045 - frame.energy * minSide * 0.01;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (p === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const alpha = Math.max(0.08, 0.5 - ring * 0.045);
    const lineWidth = Math.max(1, 3.4 - ring * 0.32);
    if (visual.glow > 0.05) {
      ctx.strokeStyle = rgba(color, alpha * 0.18);
      ctx.lineWidth = lineWidth + 8 * visual.glow;
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(color, alpha);
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  circleGlow(ctx, cx, cy, minSide * 0.2, visual.primary, 0.25 + frame.beat * 0.25);
  ctx.restore();
}

function drawWaves(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cy: number,
) {
  const lineCount = 6;
  const step = Math.max(3, Math.floor(w / 220));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let line = 0; line < lineCount; line += 1) {
    const offset = (line - (lineCount - 1) / 2) * h * 0.035 * visual.spectrumSize;
    const color =
      line % 3 === 0 ? visual.accent : line % 2 === 0 ? visual.secondary : visual.primary;
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    gradient.addColorStop(0, rgba(color, 0));
    gradient.addColorStop(0.25, rgba(color, 0.65));
    gradient.addColorStop(0.75, rgba(color, 0.65));
    gradient.addColorStop(1, rgba(color, 0));

    ctx.beginPath();
    for (let x = 0; x <= w; x += step) {
      const position = x / w;
      const value = binAt(frame.bins, position) * visual.intensity;
      const wave =
        Math.sin(x * (0.012 + line * 0.0012) + frame.time * (1.4 + line * 0.2)) *
          (h * 0.018 + frame.mid * h * 0.055) +
        Math.sin(x * 0.03 - frame.time * 0.8) * h * 0.008;
      const y = cy + offset + wave + (value - 0.4) * h * 0.075;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    const lineWidth = 1.2 + frame.mid * 2.2;
    if (visual.glow > 0.05) {
      ctx.strokeStyle = rgba(color, 0.12);
      ctx.lineWidth = lineWidth + 7 * visual.glow;
      ctx.stroke();
    }
    ctx.strokeStyle = gradient;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  circleGlow(
    ctx,
    w / 2,
    cy,
    Math.min(w, h) * (0.24 + frame.energy * 0.18),
    visual.primary,
    0.12,
  );
  ctx.restore();
}

function drawTunnel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cx: number,
  cy: number,
) {
  const minSide = Math.min(w, h);
  const rings = 22;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  circleGlow(ctx, cx, cy, minSide * 0.3, visual.primary, 0.3);

  for (let i = 0; i < rings; i += 1) {
    const progress = (i / rings + frame.time * 0.11 * visual.speed) % 1;
    const depth = 1 - progress;
    const radius =
      minSide * 0.06 + progress * progress * minSide * 0.52 * visual.spectrumSize;
    const color =
      i % 3 === 0 ? visual.accent : i % 2 === 0 ? visual.secondary : visual.primary;
    const alpha = depth * 0.7;

    ctx.strokeStyle = rgba(color, alpha);
    const lineWidth = 0.6 + depth * 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    if (visual.glow > 0.05) {
      ctx.strokeStyle = rgba(color, alpha * 0.16);
      ctx.lineWidth = lineWidth + 9 * visual.glow * depth;
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(color, alpha);
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  // Reactive spikes around the tunnel mouth
  const spikes = 64;
  const inner = minSide * 0.1;
  for (let i = 0; i < spikes; i += 1) {
    const angle = (i / spikes) * Math.PI * 2 - frame.time * 0.2;
    const value = binAt(frame.bins, i / spikes) * visual.intensity;
    const length = minSide * 0.02 + value * minSide * 0.16;
    const color = i % 2 === 0 ? visual.secondary : visual.accent;
    ctx.strokeStyle = rgba(color, 0.35 + value * 0.65);
    ctx.lineWidth = 1.4 + value * 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(
      cx + Math.cos(angle) * (inner + length),
      cy + Math.sin(angle) * (inner + length),
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawMinimal(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cy: number,
) {
  const count = 56;
  const margin = w * 0.14;
  const width = w - margin * 2;
  const barWidth = width / count;
  const maxHeight = h * 0.16 * visual.spectrumSize;
  const baseline = cy + h * 0.13;

  ctx.save();
  const gradient = ctx.createLinearGradient(0, baseline - maxHeight, 0, baseline);
  gradient.addColorStop(0, visual.accent);
  gradient.addColorStop(1, visual.secondary);

  for (let i = 0; i < count; i += 1) {
    const value = binAt(frame.bins, i / count) * visual.intensity;
    const height = Math.max(2, value * maxHeight);
    ctx.fillStyle = gradient;
    ctx.globalAlpha = 0.35 + value * 0.65;
    ctx.beginPath();
    ctx.roundRect(
      margin + i * barWidth,
      baseline - height,
      Math.max(1, barWidth * 0.42),
      height,
      2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba(visual.secondary, 0.18);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(margin, baseline + 1);
  ctx.lineTo(w - margin, baseline + 1);
  ctx.stroke();

  ctx.fillStyle = rgba(visual.secondary, 0.45);
  ctx.font = `500 ${Math.max(9, h * 0.018)}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MUSIC VISUALIZER STUDIO', w / 2, baseline + h * 0.06);
  ctx.restore();
}

function drawCinema(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FrameAnalysis,
  visual: VisualSettings,
  cy: number,
  reduceMotion: boolean,
) {
  const t = frame.time;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const orbs = [
    { x: 0.2, y: 0.36, color: visual.primary, radius: 0.34 },
    { x: 0.76, y: 0.58, color: visual.secondary, radius: 0.3 },
    { x: 0.55, y: 0.2, color: visual.accent, radius: 0.22 },
  ];
  orbs.forEach((orb, index) => {
    const drift = reduceMotion ? 0 : Math.sin(t * (0.12 + index * 0.03)) * 0.05;
    circleGlow(
      ctx,
      w * (orb.x + drift),
      h * (orb.y + Math.cos(t * 0.09 + index) * (reduceMotion ? 0 : 0.03)),
      Math.min(w, h) * (orb.radius + frame.energy * 0.07),
      orb.color,
      0.14 + frame.energy * 0.08,
    );
  });
  ctx.restore();

  // Thin cinematic spectrum across the frame
  const gradient = ctx.createLinearGradient(w * 0.1, 0, w * 0.9, 0);
  gradient.addColorStop(0, rgba(visual.primary, 0));
  gradient.addColorStop(0.3, rgba(visual.primary, 0.7));
  gradient.addColorStop(0.7, rgba(visual.secondary, 0.7));
  gradient.addColorStop(1, rgba(visual.secondary, 0));

  const samples = 140;
  ctx.beginPath();
  for (let i = 0; i <= samples; i += 1) {
    const x = w * 0.1 + (i / samples) * w * 0.8;
    const value = binAt(frame.bins, i / samples) * visual.intensity;
    const y = cy + h * 0.2 + Math.sin(i * 0.14 + t * 1.2) * h * 0.008 - value * h * 0.05;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 1.6;
  if (visual.glow > 0.05) {
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1.6 + 7 * visual.glow;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.6;
  }
  ctx.stroke();

  // Letterbox
  const bar = h * 0.045;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, w, bar);
  ctx.fillRect(0, h - bar, w, bar);
}

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const gradient = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.35,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.78,
  );
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(0.7, 'rgba(0,0,0,0.16)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

export function drawTextLayers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layers: TextLayer[],
) {
  layers.forEach((layer) => {
    if (!layer.text.trim()) return;
    const fontSize = Math.max(10, layer.size * (h / 720));
    const x = layer.x * w;
    const y = layer.y * h;
    ctx.save();
    ctx.font = `600 ${fontSize}px ${layer.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (layer.shadow) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = fontSize * 0.16;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowOffsetY = fontSize * 0.065;
      ctx.fillText(layer.text, x, y);
      ctx.restore();
    }

    if (layer.glow) {
      ctx.shadowBlur = fontSize * 0.6;
      ctx.shadowColor = layer.color;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = layer.color;
      ctx.fillText(layer.text, x, y);
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = layer.color;
    ctx.fillText(layer.text, x, y);
    ctx.restore();
  });
}

export function drawStickerLayers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stickers: StickerLayer[],
) {
  stickers.forEach((sticker) => {
    const image = sticker.image;
    if (!image || !image.complete || !image.naturalWidth) return;

    const height = Math.max(8, sticker.scale * h);
    const width = height * (image.naturalWidth / image.naturalHeight);
    const x = sticker.x * w;
    const y = sticker.y * h;

    ctx.save();
    ctx.globalAlpha = clamp(sticker.opacity, 0, 1);
    ctx.translate(x, y);
    if (sticker.rotation) ctx.rotate((sticker.rotation * Math.PI) / 180);
    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    ctx.restore();
  });
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: SceneConfig,
  frame: FrameAnalysis,
) {
  const visual = scene.visual;
  const primary = visual.primary || FALLBACK_PRIMARY;
  const secondary = visual.secondary || FALLBACK_SECONDARY;
  const accent = visual.accent || FALLBACK_ACCENT;
  const safeVisual: VisualSettings = { ...visual, primary, secondary, accent };

  drawBackdrop(ctx, w, h, safeVisual, frame, scene.appSettings.reduceMotion);
  drawPhoto(ctx, w, h, scene);

  const cx = w / 2 + safeVisual.offsetX * w * 0.32;
  const cy = h / 2 + safeVisual.offsetY * h * 0.3;

  ctx.save();
  switch (scene.renderer) {
    case 'bars':
      drawBars(ctx, w, h, frame, safeVisual, cx, cy);
      break;
    case 'orbit':
      drawOrbit(
        ctx,
        w,
        h,
        frame,
        safeVisual,
        cx,
        cy,
        scene.appSettings.reduceMotion,
        scene.appSettings.lowMemory,
      );
      break;
    case 'rings':
      drawRings(ctx, w, h, frame, safeVisual, cx, cy);
      break;
    case 'waves':
      drawWaves(ctx, w, h, frame, safeVisual, cy);
      break;
    case 'tunnel':
      drawTunnel(ctx, w, h, frame, safeVisual, cx, cy);
      break;
    case 'minimal':
      drawMinimal(ctx, w, h, frame, safeVisual, cy);
      break;
    case 'cinema':
      drawCinema(ctx, w, h, frame, safeVisual, cy, scene.appSettings.reduceMotion);
      break;
    case 'radial':
    default:
      drawRadial(ctx, w, h, frame, safeVisual, cx, cy);
      break;
  }
  ctx.restore();

  drawVignette(ctx, w, h);
  drawStickerLayers(ctx, w, h, scene.stickers);

  if (scene.appSettings.flashOnBeat && frame.beat > 0.72) {
    ctx.fillStyle = `rgba(255,255,255,${(frame.beat - 0.72) * 0.22})`;
    ctx.fillRect(0, 0, w, h);
  }

  drawTextLayers(ctx, w, h, scene.textLayers);
}

export function computeBands(
  bins: Uint8Array,
  sensitivity: number,
): Pick<FrameAnalysis, 'bass' | 'lowMid' | 'mid' | 'high' | 'energy'> {
  const gain = clamp(sensitivity, 0.2, 3);
  const bass = clamp(average(bins, 1, 11) * gain);
  const lowMid = clamp(average(bins, 11, 32) * gain);
  const mid = clamp(average(bins, 32, 90) * gain);
  const high = clamp(average(bins, 90, 260) * gain);
  const energy = clamp((bass * 0.45 + lowMid * 0.25 + mid * 0.2 + high * 0.1) * gain);
  return { bass, lowMid, mid, high, energy };
}
