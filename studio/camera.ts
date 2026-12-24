import { ease, lerp } from './easing';
import type { CameraTransform, StudioCanvasContext } from './types';

/**
 * Applies a camera transform centered on the canvas viewport.
 * Supports pan, zoom, rotation, and deterministic handheld shake.
 */
export function applyCamera(
  ctx: StudioCanvasContext,
  width: number,
  height: number,
  time: number,
  camera: CameraTransform
): void {
  const zoom = camera.zoom ?? 1;
  const offsetX = (camera.x ?? 0) * width;
  const offsetY = (camera.y ?? 0) * height;
  const rotation = camera.rotation ?? 0;

  let shakeX = 0;
  let shakeY = 0;
  if (camera.shake && camera.shake > 0) {
    shakeX = (Math.sin(time * 47.3) * 0.6 + Math.cos(time * 73.1) * 0.4) * camera.shake;
    shakeY = (Math.cos(time * 53.7) * 0.6 + Math.sin(time * 89.3) * 0.4) * camera.shake;
  }

  ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2 - offsetX, -height / 2 - offsetY);
}

/** Smooth Ken Burns style push-in / pan preset. */
export function panZoomCamera(
  progress: number,
  from: { x?: number; y?: number; zoom?: number },
  to: { x?: number; y?: number; zoom?: number },
  curve = ease.inOutCubic
): CameraTransform {
  const p = curve(progress);
  return {
    x: lerp(from.x ?? 0, to.x ?? 0, p),
    y: lerp(from.y ?? 0, to.y ?? 0, p),
    zoom: lerp(from.zoom ?? 1, to.zoom ?? 1.08, p),
  };
}

/** Computes a parallax shift for layered depth scenes (layer 0=far, 1=foreground). */
export function parallaxShift(
  camera: CameraTransform,
  width: number,
  height: number,
  depth: number
): { dx: number; dy: number } {
  return {
    dx: -(camera.x ?? 0) * width * depth,
    dy: -(camera.y ?? 0) * height * depth,
  };
}
