import type { ProjectConfig } from '../../studio';

export const projectConfig: ProjectConfig = {
  id: 'my-vertical-short',
  title: 'New Vertical Short',
  description: 'Portrait 9:16 template built for Reels, Shorts, and TikTok.',
  category: 'Social Short',
  width: 720,
  height: 1280,
  aspectRatio: '9:16',
  fps: 24,
  durationSeconds: 6,
  backgroundColor: '#0C1018',
  palette: {
    primary: '#F59E0B',
    secondary: '#FDE68A',
    accent: '#3B82F6',
    surface: '#141B29',
    text: '#F8FAFC',
    muted: '#94A3B8',
  },
  audio: {
    musicMood: 'energetic',
    musicVolume: 0.32,
    bpm: 120,
    masterVolume: 0.9,
  },
  sfx: [
    { at: 0.15, kind: 'pop', volume: 0.45 },
    { at: 2.9, kind: 'whoosh', volume: 0.45 },
  ],
  subtitles: {
    enabled: true,
    fontSizeScale: 1.05,
    position: 'bottom',
  },
  renderPreset: 'balanced',
  template: 'vertical-short',
};

export default projectConfig;
