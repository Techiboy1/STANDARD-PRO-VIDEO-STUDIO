import type { ProjectConfig } from '../../studio';

export const projectConfig: ProjectConfig = {
  id: 'my-explainer-video',
  title: 'New Explainer Video',
  description: 'Clean 16:9 educational explainer template with title intro, key visual, and summary.',
  category: 'Explainer',
  width: 1280,
  height: 720,
  aspectRatio: '16:9',
  fps: 24,
  durationSeconds: 8,
  backgroundColor: '#0B0E14',
  palette: {
    primary: '#3B82F6',
    secondary: '#93C5FD',
    accent: '#22C55E',
    surface: '#121721',
    text: '#F8FAFC',
    muted: '#94A3B8',
  },
  audio: {
    musicMood: 'calm',
    musicVolume: 0.3,
    bpm: 92,
    masterVolume: 0.9,
  },
  sfx: [
    { at: 0.2, kind: 'chime', volume: 0.4 },
    { at: 3.9, kind: 'whoosh', volume: 0.45 },
  ],
  subtitles: {
    enabled: true,
    position: 'bottom',
  },
  renderPreset: 'balanced',
  template: 'explainer',
};

export default projectConfig;
