import { ease } from './easing';
import type { StudioCanvasContext, TransitionType } from './types';

/**
 * Renders a deterministic transition between outgoing and incoming scene callbacks.
 * `progress` ranges from 0 (fully outgoing) to 1 (fully incoming).
 */
export function renderTransition(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  type: TransitionType,
  progress: number,
  renderFrom: () => void,
  renderTo: () => void
): void {
  const p = ease.inOutCubic(progress);

  if (type === 'cut') {
    if (progress < 0.5) renderFrom();
    else renderTo();
    return;
  }

  if (type === 'crossfade') {
    ctx.save();
    ctx.globalAlpha = 1;
    renderFrom();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = p;
    renderTo();
    ctx.restore();
    return;
  }

  if (type === 'slideLeft' || type === 'slideRight' || type === 'slideUp') {
    ctx.save();
    if (type === 'slideLeft') {
      ctx.translate(-width * p, 0);
    } else if (type === 'slideRight') {
      ctx.translate(width * p, 0);
    } else {
      ctx.translate(0, -height * p);
    }
    renderFrom();
    ctx.restore();

    ctx.save();
    if (type === 'slideLeft') {
      ctx.translate(width * (1 - p), 0);
    } else if (type === 'slideRight') {
      ctx.translate(-width * (1 - p), 0);
    } else {
      ctx.translate(0, height * (1 - p));
    }
    renderTo();
    ctx.restore();
    return;
  }

  if (type === 'wipeLeft') {
    renderFrom();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width * p, height);
    ctx.clip();
    renderTo();
    ctx.restore();
    return;
  }

  if (type === 'zoomBlur') {
    const outScale = 1 + p * 0.22;
    const inScale = 0.88 + p * 0.12;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.translate(width / 2, height / 2);
    ctx.scale(outScale, outScale);
    ctx.translate(-width / 2, -height / 2);
    renderFrom();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(width / 2, height / 2);
    ctx.scale(inScale, inScale);
    ctx.translate(-width / 2, -height / 2);
    renderTo();
    ctx.restore();
    return;
  }

  if (type === 'flash') {
    if (p < 0.5) renderFrom();
    else renderTo();
    const flashAlpha = Math.sin(p * Math.PI);
    ctx.save();
    ctx.globalAlpha = flashAlpha * 0.92;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  renderTo();
}
