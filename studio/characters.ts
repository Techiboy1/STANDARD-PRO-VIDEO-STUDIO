import {facePerformanceAt} from './creative-performance';
import { roundedRectPath } from './effects';
import {characterMouth,drawTalkingMouth,type MouthPose} from './lip-sync';
import type { StudioCanvasContext } from './types';

export interface CharacterOptions {
  x: number;
  y: number;
  scale?: number;
  time: number;
  shirtColor?: string;
  accentColor?: string;
  skinColor?: string;
  hairColor?: string;
  mood?: 'happy' | 'focused' | 'wave';
  facing?: 1 | -1;
  /** Match subtitle speaker exactly when multiple characters speak. */
  speaker?:string;
  mouth?:MouthPose;
}

/** Reusable stylized animated human character for explainers & storytelling. */
export function drawStylizedCharacter(ctx: StudioCanvasContext, opts: CharacterOptions): void {
  const {
    x,
    y,
    scale = 1,
    time,
    shirtColor = '#3B82F6',
    accentColor = '#93C5FD',
    skinColor = '#F1C6A8',
    hairColor = '#1E293B',
    mood = 'happy',
    facing = 1,
  } = opts;

  const breathe = Math.sin(time * 2.8) * 3.5;
  const bob = Math.sin(time * 1.4) * 2;
  const face=facePerformanceAt(time,Math.round(x),mood==='focused'?'neutral':'happy'),blink=Math.max(.06,1-face.blink);

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale * facing, scale);

  // Soft floor contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 128, 56, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(-18, 52);
  ctx.lineTo(-22, 114);
  ctx.moveTo(18, 52);
  ctx.lineTo(22, 114);
  ctx.stroke();

  // Shoes
  ctx.fillStyle = '#0F172A';
  roundedRectPath(ctx, -38, 108, 34, 18, 8);
  ctx.fill();
  roundedRectPath(ctx, 8, 108, 34, 18, 8);
  ctx.fill();

  // Torso
  ctx.fillStyle = shirtColor;
  roundedRectPath(ctx, -40, -28 + breathe * 0.4, 80, 92, 24);
  ctx.fill();

  // Shirt accent collar / stripe
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.25;
  roundedRectPath(ctx, -40, 12 + breathe * 0.4, 80, 16, 4);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Back arm
  ctx.save();
  ctx.translate(-36, -12 + breathe * 0.4);
  ctx.rotate(-0.2 + Math.sin(time * 2.1) * 0.06);
  ctx.strokeStyle = shirtColor;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, 48);
  ctx.stroke();
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(-14, 52, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Front arm (waves cleanly outward when mood === 'wave')
  ctx.save();
  ctx.translate(36, -10 + breathe * 0.4);
  if (mood === 'wave') {
    const waveRot = -0.65 + Math.sin(time * 7.5) * 0.28;
    ctx.rotate(waveRot);
    ctx.strokeStyle = shirtColor;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(36, -28);
    ctx.stroke();
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(40, -31, 9.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.rotate(0.2 + Math.sin(time * 2.2) * 0.06);
    ctx.strokeStyle = shirtColor;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14, 48);
    ctx.stroke();
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(14, 52, 9.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Neck
  ctx.fillStyle = skinColor;
  roundedRectPath(ctx, -11, -46 + breathe * 0.5, 22, 24, 6);
  ctx.fill();

  // Head
  const headY = -78 + breathe * 0.6;
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(0, headY, 36, 0, Math.PI * 2);
  ctx.fill();

  // Hair cap
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  ctx.arc(0, headY - 6, 37, Math.PI * 0.95, Math.PI * 2.08);
  ctx.quadraticCurveTo(22, headY - 22, -34, headY - 2);
  ctx.closePath();
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(-11+face.gazeX*3, headY + 2+face.gazeY*2, 4, 4.5 * blink, 0, 0, Math.PI * 2);
  ctx.ellipse(15+face.gazeX*3, headY + 2+face.gazeY*2, 4, 4.5 * blink, 0, 0, Math.PI * 2);
  ctx.fill();

  // Actual speech pose (closed/idle expression between syllables).
  const mouth=opts.mouth??characterMouth(ctx,opts.speaker);
  if(mouth.open>.03){drawTalkingMouth(ctx,2,headY+18,22,18,mouth);ctx.restore();return;}
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (mood === 'focused') {
    ctx.moveTo(-4, headY + 18);
    ctx.lineTo(10, headY + 18);
  } else {
    ctx.arc(2, headY + 12, 9, 0.2, Math.PI - 0.2);
  }
  ctx.stroke();

  ctx.restore();
}

export interface StudioCardOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  metric?: string;
  accentColor?: string;
  surfaceColor?: string;
  borderColor?: string;
  textColor?: string;
  mutedColor?: string;
  radius?: number;
  alpha?: number;
}

/** Reusable floating UI/infographic card object for video scenes. */
export function drawStudioCard(ctx: StudioCanvasContext, opts: StudioCardOptions): void {
  const {
    x,
    y,
    width,
    height,
    title,
    subtitle,
    metric,
    accentColor = '#3B82F6',
    surfaceColor = 'rgba(18, 23, 33, 0.92)',
    borderColor = 'rgba(148, 163, 184, 0.22)',
    textColor = '#F1F5F9',
    mutedColor = '#94A3B8',
    radius = 18,
    alpha = 1,
  } = opts;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Card body
  roundedRectPath(ctx, x, y, width, height, radius);
  ctx.fillStyle = surfaceColor;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Subtle top accent line inside card
  ctx.save();
  roundedRectPath(ctx, x + 1, y + 1, width - 2, 4, 2);
  ctx.fillStyle = accentColor;
  ctx.globalAlpha *= 0.85;
  ctx.fill();
  ctx.restore();

  // Title
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `600 ${Math.round(height * 0.19)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(title, x + 22, y + 22, width - 44);

  if (subtitle) {
    ctx.fillStyle = mutedColor;
    ctx.font = `400 ${Math.round(height * 0.125)}px "DM Sans", sans-serif`;
    ctx.fillText(subtitle, x + 22, y + 22 + height * 0.26, width - 44);
  }

  if (metric) {
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(height * 0.26)}px "JetBrains Mono", monospace`;
    ctx.fillText(metric, x + 22, y + height - height * 0.34, width - 44);
  }

  ctx.restore();
}

/** Animated studio bar chart object for data/explainer scenes. */
export function drawAnimatedBars(
  ctx: StudioCanvasContext,
  x: number,
  y: number,
  width: number,
  height: number,
  values: number[],
  labels: string[],
  revealProgress: number,
  accentColor = '#3B82F6',
  textColor = '#CBD5E1'
): void {
  const count = values.length;
  const maxVal = Math.max(1, ...values);
  const gap = width * 0.055;
  const barW = (width - gap * (count - 1)) / count;

  ctx.save();
  // Baseline
  ctx.strokeStyle = 'rgba(148,163,184,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + height);
  ctx.lineTo(x + width, y + height);
  ctx.stroke();

  values.forEach((v, i) => {
    const localP = Math.max(0, Math.min(1, revealProgress * 1.4 - i * 0.12));
    const barH = (v / maxVal) * (height - 34) * localP;
    const bx = x + i * (barW + gap);
    const by = y + height - barH;

    roundedRectPath(ctx, bx, by, barW, Math.max(4, barH), 8);
    ctx.fillStyle = i === count - 1 ? accentColor : 'rgba(148,163,184,0.35)';
    ctx.fill();

    if (labels[i]) {
      ctx.fillStyle = textColor;
      ctx.font = `500 ${Math.max(12, Math.round(height * 0.085))}px "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(labels[i], bx + barW / 2, y + height + 10);
    }
  });
  ctx.restore();
}

