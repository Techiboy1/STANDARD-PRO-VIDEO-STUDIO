import type { StudioCanvasContext } from './types';

/** Draws a smooth angled multi-stop studio backdrop gradient. */
export function drawAmbientBackdrop(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  colors: [string, string, ...string[]],
  angleDeg = 135
): void {
  const rad = (angleDeg * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const reach = Math.hypot(width, height) / 2;
  const grad = ctx.createLinearGradient(
    cx - Math.cos(rad) * reach,
    cy - Math.sin(rad) * reach,
    cx + Math.cos(rad) * reach,
    cy + Math.sin(rad) * reach
  );
  colors.forEach((c, i) => {
    grad.addColorStop(i / Math.max(1, colors.length - 1), c);
  });
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

/** Soft radial spotlight or atmospheric glow orb. */
export function drawSpotlight(
  ctx: StudioCanvasContext,
  x: number,
  y: number,
  radius: number,
  color: string,
  intensity = 0.35
): void {
  ctx.save();
  ctx.globalAlpha *= intensity;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Volumetric diagonal sunbeams / stage light rays. */
export function drawLightBeams(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  time: number,
  color = '#ffffff',
  opacity = 0.06,
  count = 4
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const base = (i + 0.5) / count;
    const sway = Math.sin(time * 0.45 + i * 1.9) * 0.04;
    const xTop = width * (base - 0.12 + sway);
    const beamWidth = width * (0.09 + (i % 2) * 0.05);
    const grad = ctx.createLinearGradient(xTop, 0, xTop + width * 0.25, height);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = opacity * (0.7 + 0.3 * Math.sin(time * 0.8 + i));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xTop, 0);
    ctx.lineTo(xTop + beamWidth, 0);
    ctx.lineTo(xTop + beamWidth + width * 0.24, height);
    ctx.lineTo(xTop + width * 0.14, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Subtle cinematic vignette around viewport edges. */
export function drawVignette(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  strength = 0.42
): void {
  ctx.save();
  const radius = Math.hypot(width, height) * 0.62;
  const grad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    radius * 0.42,
    width / 2,
    height / 2,
    radius
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** Horizon ground glow for studio stage / sci-fi floor environments. */
export function drawHorizonGlow(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  horizonY: number,
  color: string,
  intensity = 0.3
): void {
  ctx.save();
  ctx.globalAlpha *= intensity;
  const grad = ctx.createLinearGradient(0, horizonY - height * 0.18, 0, horizonY + height * 0.12);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizonY - height * 0.18, width, height * 0.3);
  ctx.restore();
}
