import type { ProjectConfig } from '../../studio';

export const projectConfig: ProjectConfig = {
  id: 'my-story-video',
  title: 'New Character Story',
  description: 'Animated character + environment storytelling template with gentle lighting and captions.',
  category: 'Storytelling',
  width: 1280,
  height: 720,
  aspectRatio: '16:9',
  fps: 24,
  durationSeconds: 8,
  backgroundColor: '#0A0F1A',
  palette: {
    primary: '#3B82F6',
    secondary: '#93C5FD',
    accent: '#F59E0B',
    surface: '#121826',
    text: '#F8FAFC',
    muted: '#94A3B8',
  },
  audio: {
    musicMood: 'cinematic',
    musicVolume: 0.34,
    bpm: 88,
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
  template: 'storytelling',
};

export default projectConfig;
