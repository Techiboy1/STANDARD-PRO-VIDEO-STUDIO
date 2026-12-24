import { clamp } from './easing';
import { drawSubtitles } from './text';
import { renderTransition } from './transitions';
import type {
  LoadedProject,
  SceneDefinition,
  StudioCanvasContext,
  TimelineSceneSpan,
} from './types';

/** Computes start/end timestamps for every scene on the timeline. */
export function buildTimelineSpans(scenes: SceneDefinition[]): TimelineSceneSpan[] {
  let cursor = 0;
  return scenes.map((scene, index) => {
    const start = cursor;
    const end = cursor + Math.max(0.1, scene.duration);
    cursor = end;
    return { index, scene, start, end };
  });
}

/**
 * Deterministic master frame renderer.
 * Called identically by the browser preview canvas and the headless FFmpeg MP4 exporter.
 */
export function renderProjectFrame(
  ctx: StudioCanvasContext,
  project: LoadedProject,
  timeSeconds: number,
  options?: {
    overrideWidth?: number;
    overrideHeight?: number;
    assets?: Record<string, unknown>;
  }
): void {
  const { config, scenes, subtitles } = project;
  const targetW = options?.overrideWidth ?? config.width;
  const targetH = options?.overrideHeight ?? config.height;
  const width = config.width;
  const height = config.height;
  const time = clamp(timeSeconds, 0, config.durationSeconds);
  const frameIndex = Math.round(time * config.fps);

  ctx.save();
  // Reset transform & scale cleanly if previewing at smaller resolution
  if (targetW !== width || targetH !== height) {
    ctx.scale(targetW / width, targetH / height);
  }

  // Background fill
  ctx.fillStyle = config.backgroundColor;
  ctx.fillRect(0, 0, width, height);

  const spans = buildTimelineSpans(scenes);
  if (spans.length === 0) {
    ctx.fillStyle = config.palette.text;
    ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No scenes defined in scenes.ts', width / 2, height / 2);
    ctx.restore();
    return;
  }

  // Locate active span
  let activeIdx = spans.length - 1;
  for (let i = 0; i < spans.length; i++) {
    if (time < spans[i].end) {
      activeIdx = i;
      break;
    }
  }

  const current = spans[activeIdx];
  const prev = activeIdx > 0 ? spans[activeIdx - 1] : null;
  const localTime = Math.max(0, time - current.start);
  const transDur = Math.min(
    current.scene.transitionDuration ?? 0.55,
    current.scene.duration * 0.45
  );
  const transType = current.scene.transitionIn ?? 'crossfade';

  const drawSpan = (span: TimelineSceneSpan, tLocal: number) => {
    const safeLocal = clamp(tLocal, 0, span.scene.duration);
    const prog = clamp(safeLocal / Math.max(0.001, span.scene.duration));
    ctx.save();
    span.scene.render({
      ctx,
      width,
      height,
      time,
      sceneTime: safeLocal,
      progress: prog,
      sceneDuration: span.scene.duration,
      config,
      frameIndex,
      assets: options?.assets,
    });
    ctx.restore();
  };

  if (prev && localTime < transDur && transType !== 'cut') {
    const tProgress = clamp(localTime / Math.max(0.001, transDur));
    renderTransition(
      ctx,
      width,
      height,
      transType,
      tProgress,
      () => drawSpan(prev, prev.scene.duration),
      () => drawSpan(current, localTime)
    );
  } else {
    drawSpan(current, localTime);
  }

  // Render synchronized subtitles/captions on top of scenes
  drawSubtitles(ctx, width, height, time, subtitles, config.subtitles);

  ctx.restore();
}
