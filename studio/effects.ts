import { createRng } from './easing';
import type { StudioCanvasContext } from './types';

/** Draws a deterministic twinkling starfield. */
export function drawStarfield(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  time: number,
  count = 90,
  seed = 101,
  color = '#E2E8F0'
): void {
  const rng = createRng(seed);
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 0.8 + rng() * 1.9;
    const phase = rng() * Math.PI * 2;
    const speed = 1.2 + rng() * 2.2;
    const drift = (time * 8 * (0.3 + rng() * 0.7)) % width;
    const px = (x + drift) % width;
    ctx.globalAlpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(time * speed + phase));
    ctx.beginPath();
    ctx.arc(px, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Soft floating bokeh orbs for atmospheric depth. */
export function drawBokeh(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  time: number,
  colors: string[],
  count = 16,
  seed = 202
): void {
  const rng = createRng(seed);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const baseX = rng() * width;
    const baseY = rng() * height;
    const r = Math.min(width, height) * (0.04 + rng() * 0.08);
    const speed = 0.25 + rng() * 0.45;
    const phase = rng() * Math.PI * 2;
    const x = baseX + Math.sin(time * speed + phase) * 38;
    const y = baseY + Math.cos(time * speed * 0.8 + phase) * 28;
    const color = colors[i % colors.length];
    ctx.globalAlpha = 0.09 + 0.08 * Math.sin(time * 0.9 + phase);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Deterministic confetti burst for launches or celebrations. */
export function drawConfetti(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  progress: number,
  colors: string[],
  count = 55,
  seed = 303
): void {
  const rng = createRng(seed);
  ctx.save();
  const originX = width * 0.5;
  const originY = height * 0.42;
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * 0.85 + rng() * Math.PI * 0.7;
    const speed = Math.min(width, height) * (0.28 + rng() * 0.55);
    const spin = (rng() - 0.5) * 14;
    const size = 5 + rng() * 7;
    const t = Math.max(0, progress);
    const x = originX + Math.cos(angle) * speed * t;
    const y = originY + Math.sin(angle) * speed * t + 0.5 * height * 0.9 * t * t;
    const alpha = Math.max(0, 1 - t * 0.95);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin * t);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-size / 2, -size * 0.3, size, size * 0.6);
    ctx.restore();
  }
  ctx.restore();
}

/** Perspective studio grid floor for sleek product/tech environments. */
export function drawPerspectiveGrid(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  time: number,
  horizonY: number,
  strokeColor = 'rgba(148,163,184,0.18)',
  columns = 14
): void {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1;
  const vanishX = width / 2;

  for (let i = -columns; i <= columns; i++) {
    const bottomX = vanishX + i * (width / (columns * 0.9));
    ctx.beginPath();
    ctx.moveTo(vanishX, horizonY);
    ctx.lineTo(bottomX, height + 20);
    ctx.stroke();
  }

  const rows = 9;
  const scroll = (time * 0.55) % 1;
  for (let i = 0; i < rows; i++) {
    const t = (i + scroll) / rows;
    const y = horizonY + Math.pow(t, 2.2) * (height - horizonY);
    ctx.globalAlpha = Math.min(1, t * 1.4);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Soft drifting radial rings / radar ripples. */
export function drawPulseRings(
  ctx: StudioCanvasContext,
  x: number,
  y: number,
  time: number,
  maxRadius: number,
  color: string,
  count = 3
): void {
  ctx.save();
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const phase = (time * 0.45 + i / count) % 1;
    const r = phase * maxRadius;
    ctx.globalAlpha = (1 - phase) * 0.42;
    ctx.lineWidth = 2.5 * (1 - phase * 0.5);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws crisp rounded rectangle safely in both browser and @napi-rs/canvas. */
export function roundedRectPath(
  ctx: StudioCanvasContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
