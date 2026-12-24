import { ease } from './easing';
import { roundedRectPath } from './effects';
import type { StudioCanvasContext, SubtitleCue, SubtitleStyle } from './types';

/** Wraps text into lines that fit within maxWidth. */
export function wrapText(
  ctx: StudioCanvasContext,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Kinetic headline with crisp fade + rise entrance. */
export function drawKineticTitle(
  ctx: StudioCanvasContext,
  text: string,
  x: number,
  y: number,
  progress: number,
  opts: {
    fontSize: number;
    maxWidth: number;
    color?: string;
    align?: 'left' | 'center' | 'right';
    weight?: number;
    fontFamily?: string;
    lineHeight?: number;
  }
): void {
  const {
    fontSize,
    maxWidth,
    color = '#F8FAFC',
    align = 'center',
    weight = 700,
    fontFamily = '"Plus Jakarta Sans", sans-serif',
    lineHeight = 1.15,
  } = opts;

  const p = ease.outCubic(progress);
  const rise = (1 - p) * 26;

  ctx.save();
  ctx.globalAlpha *= p;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${Math.round(fontSize)}px ${fontFamily}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  const lines = wrapText(ctx, text, maxWidth);
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + rise + idx * fontSize * lineHeight, maxWidth);
  });
  ctx.restore();
}

/** Renders the active subtitle/caption cue with high-contrast scrim plate. */
export function drawSubtitles(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  time: number,
  subtitles: SubtitleCue[],
  style: SubtitleStyle
): void {
  if (!style.enabled || subtitles.length === 0) return;

  const active = subtitles.find((cue) => time >= cue.start && time <= cue.end);
  if (!active) return;

  const fadeIn = Math.min(1, (time - active.start) / 0.18);
  const fadeOut = Math.min(1, (active.end - time) / 0.18);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));

  const scale = style.fontSizeScale ?? 1;
  const baseFontSize = Math.round(Math.min(width, height) * 0.032 * scale);
  const fontSize = Math.max(16, Math.min(42, baseFontSize));
  const maxWidth = width * 0.84;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `600 ${fontSize}px "DM Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = wrapText(ctx, active.text, maxWidth - 40);
  const lineH = fontSize * 1.28;
  const measuredWidths = lines.map((l) => ctx.measureText(l).width);
  const boxW = Math.min(maxWidth, Math.max(...measuredWidths, 120) + 44);
  const speakerOffset = active.speaker ? fontSize * 0.68 : 0;
  const boxH = lines.length * lineH + 22 + speakerOffset;

  const pos = active.position ?? style.position ?? 'bottom';
  let boxY = height - boxH - height * 0.05;
  if (pos === 'top') boxY = height * 0.05;
  if (pos === 'center') boxY = (height - boxH) / 2;

  const boxX = (width - boxW) / 2;

  // High-contrast backing plate
  roundedRectPath(ctx, boxX, boxY, boxW, boxH, 14);
  ctx.fillStyle = style.backgroundColor ?? 'rgba(11, 14, 20, 0.84)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.stroke();

  if (active.speaker) {
    ctx.fillStyle = style.accentColor ?? '#60A5FA';
    ctx.font = `600 ${Math.round(fontSize * 0.62)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(active.speaker, width / 2, boxY + 18);
  }

  ctx.fillStyle = style.textColor ?? '#F8FAFC';
  ctx.font = `600 ${fontSize}px "DM Sans", sans-serif`;
  const startY = boxY + 13 + speakerOffset + lineH / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * lineH);
  });

  ctx.restore();
}
