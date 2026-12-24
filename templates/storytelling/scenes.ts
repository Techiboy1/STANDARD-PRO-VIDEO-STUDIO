import {
  applyCamera,
  drawAmbientBackdrop,
  drawHorizonGlow,
  drawKineticTitle,
  drawLightBeams,
  drawSpotlight,
  drawStarfield,
  drawStylizedCharacter,
  drawVignette,
  panZoomCamera,
  type SceneDefinition,
} from '../../studio';

export const scenes: SceneDefinition[] = [
  {
    id: 'night-stage',
    title: 'Chapter 1: Hello',
    duration: 4.0,
    transitionIn: 'cut',
    render: ({ ctx, width, height, sceneTime, progress, config }) => {
      ctx.save();
      applyCamera(ctx, width, height, sceneTime, panZoomCamera(progress, { zoom: 1.0 }, { zoom: 1.06 }));
      drawAmbientBackdrop(ctx, width, height, ['#0A0F1A', '#131D31', '#0B111E'], 155);
      drawStarfield(ctx, width, height, sceneTime, 85, 22);
      drawLightBeams(ctx, width, height, sceneTime, '#93C5FD', 0.07, 3);
      drawHorizonGlow(ctx, width, height, height * 0.72, config.palette.primary, 0.25);

      drawStylizedCharacter(ctx, {
        x: width * 0.5,
        y: height * 0.55,
        scale: 1.35,
        time: sceneTime,
        shirtColor: config.palette.primary,
        mood: 'wave',
      });
      ctx.restore();
      drawVignette(ctx, width, height, 0.42);
    },
  },
  {
    id: 'resolution',
    title: 'Chapter 2: New Horizon',
    duration: 4.0,
    transitionIn: 'crossfade',
    transitionDuration: 0.6,
    render: ({ ctx, width, height, sceneTime, progress, config }) => {
      ctx.save();
      applyCamera(ctx, width, height, sceneTime, panZoomCamera(progress, { zoom: 1.06 }, { zoom: 1.0 }));
      drawAmbientBackdrop(ctx, width, height, ['#0D1626', '#1A2B45', '#0B0E14'], 140);
      drawSpotlight(ctx, width * 0.5, height * 0.4, height * 0.62, config.palette.accent, 0.2);
      drawKineticTitle(ctx, 'The Journey Continues', width / 2, height * 0.36, Math.min(1, sceneTime / 0.7), {
        fontSize: Math.round(height * 0.082),
        maxWidth: width * 0.8,
      });
      ctx.restore();
      drawVignette(ctx, width, height, 0.38);
    },
  },
];

export default scenes;
