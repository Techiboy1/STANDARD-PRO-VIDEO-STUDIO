import {
  drawAmbientBackdrop,
  drawBokeh,
  drawKineticTitle,
  drawSpotlight,
  drawVignette,
  type SceneDefinition,
} from '../../studio';

export const scenes: SceneDefinition[] = [
  {
    id: 'hook',
    title: 'Opening Hook',
    duration: 3.0,
    transitionIn: 'cut',
    render: ({ ctx, width, height, sceneTime, config }) => {
      drawAmbientBackdrop(ctx, width, height, ['#0C1018', '#1F1B2C'], 160);
      drawSpotlight(ctx, width / 2, height * 0.42, width * 0.65, config.palette.primary, 0.24);
      drawBokeh(ctx, width, height, sceneTime, [config.palette.primary, config.palette.accent], 10, 12);
      drawKineticTitle(ctx, 'Stop Scrolling', width / 2, height * 0.38, Math.min(1, sceneTime / 0.55), {
        fontSize: 74,
        maxWidth: width * 0.85,
        weight: 800,
      });
      drawVignette(ctx, width, height, 0.4);
    },
  },
  {
    id: 'cta',
    title: 'Call to Action',
    duration: 3.0,
    transitionIn: 'slideUp',
    transitionDuration: 0.45,
    render: ({ ctx, width, height, sceneTime, config }) => {
      drawAmbientBackdrop(ctx, width, height, ['#0C1018', '#12263F'], 180);
      drawSpotlight(ctx, width / 2, height * 0.48, width * 0.65, config.palette.accent, 0.25);
      drawKineticTitle(ctx, 'Try It Today', width / 2, height * 0.42, Math.min(1, sceneTime / 0.55), {
        fontSize: 68,
        maxWidth: width * 0.82,
        weight: 800,
      });
      drawVignette(ctx, width, height, 0.4);
    },
  },
];

export default scenes;
