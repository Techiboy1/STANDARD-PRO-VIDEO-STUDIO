import {
  applyCamera,
  drawAmbientBackdrop,
  drawAnimatedBars,
  drawKineticTitle,
  drawSpotlight,
  drawVignette,
  ease,
  panZoomCamera,
  type SceneDefinition,
} from '../../studio';

export const scenes: SceneDefinition[] = [
  {
    id: 'intro',
    title: 'Intro Title',
    duration: 4.0,
    transitionIn: 'cut',
    render: ({ ctx, width, height, sceneTime, progress, config }) => {
      ctx.save();
      applyCamera(ctx, width, height, sceneTime, panZoomCamera(progress, { zoom: 1 }, { zoom: 1.05 }));
      drawAmbientBackdrop(ctx, width, height, ['#0B0E14', '#162033'], 135);
      drawSpotlight(ctx, width / 2, height * 0.45, height * 0.6, config.palette.primary, 0.25);
      drawKineticTitle(ctx, config.title, width / 2, height * 0.36, Math.min(1, sceneTime / 0.7), {
        fontSize: Math.round(height * 0.09),
        maxWidth: width * 0.8,
        color: config.palette.text,
      });
      ctx.restore();
      drawVignette(ctx, width, height, 0.38);
    },
  },
  {
    id: 'visual-data',
    title: 'Key Data Point',
    duration: 4.0,
    transitionIn: 'crossfade',
    transitionDuration: 0.5,
    render: ({ ctx, width, height, sceneTime, config }) => {
      drawAmbientBackdrop(ctx, width, height, ['#0D1320', '#182436'], 140);
      drawKineticTitle(ctx, 'Key Progress', width * 0.5, height * 0.16, Math.min(1, sceneTime / 0.6), {
        fontSize: Math.round(height * 0.068),
        maxWidth: width * 0.8,
      });
      drawAnimatedBars(
        ctx,
        width * 0.2,
        height * 0.34,
        width * 0.6,
        height * 0.38,
        [25, 48, 70, 92],
        ['Q1', 'Q2', 'Q3', 'Q4'],
        ease.outCubic(Math.min(1, sceneTime / 1.4)),
        config.palette.accent
      );
      drawVignette(ctx, width, height, 0.35);
    },
  },
];

export default scenes;
