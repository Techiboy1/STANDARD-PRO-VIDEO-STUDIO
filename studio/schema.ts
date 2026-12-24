import { z } from 'zod';

export const aspectRatioSchema = z.enum(['16:9', '9:16', '1:1', '4:5']);

export const musicMoodSchema = z.enum(['uplifting', 'cinematic', 'calm', 'energetic', 'tech', 'none']);

export const sfxKindSchema = z.enum(['whoosh', 'chime', 'pop', 'impact', 'riser', 'tick']);

export const sfxCueSchema = z.object({
  at: z.number().finite().min(0),
  kind: sfxKindSchema,
  volume: z.number().finite().min(0).max(1).optional(),
  pitch: z.number().finite().min(0.25).max(4).optional(),
});

export const subtitleCueSchema = z.object({
  id: z.string().optional(),
  start: z.number().finite().min(0),
  end: z.number().finite().positive(),
  text: z.string().min(1).max(300),
  speaker: z.string().max(60).optional(),
  position: z.enum(['bottom', 'center', 'top']).optional(),
});

export const projectConfigSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, 'Project id must be lowercase kebab-case'),
  title: z.string().min(1).max(120),
  description: z.string().max(400),
  category: z.string().min(1).max(60),
  width: z.number().int().min(320).max(3840).refine((v) => v % 2 === 0, 'Width must be an even integer'),
  height: z.number().int().min(320).max(3840).refine((v) => v % 2 === 0, 'Height must be an even integer'),
  aspectRatio: aspectRatioSchema,
  fps: z.number().int().min(10).max(60),
  durationSeconds: z.number().finite().min(1).max(600),
  backgroundColor: z.string().min(3).max(40),
  palette: z.object({
    primary: z.string().min(3).max(40),
    secondary: z.string().min(3).max(40),
    accent: z.string().min(3).max(40),
    surface: z.string().min(3).max(40),
    text: z.string().min(3).max(40),
    muted: z.string().min(3).max(40),
  }),
  audio: z.object({
    voiceoverFile: z.string().max(200).optional(),
    voiceoverVolume: z.number().finite().min(0).max(1.5).optional(),
    musicFile: z.string().max(200).optional(),
    musicMood: musicMoodSchema,
    musicVolume: z.number().finite().min(0).max(1),
    bpm: z.number().finite().min(50).max(200).optional(),
    masterVolume: z.number().finite().min(0).max(1.5).optional(),
  }),
  sfx: z.array(sfxCueSchema).max(2000).default([]),
  subtitles: z.object({
    enabled: z.boolean(),
    fontSizeScale: z.number().finite().min(0.5).max(2.5).optional(),
    textColor: z.string().optional(),
    backgroundColor: z.string().optional(),
    accentColor: z.string().optional(),
    position: z.enum(['bottom', 'center', 'top']).optional(),
  }),
  renderPreset: z.enum(['draft', 'balanced', 'high']).optional(),
  template: z.string().max(60).optional(),
});

export function validateProjectBundle(config: unknown, subtitles: unknown) {
  const parsedConfig = projectConfigSchema.parse(config);
  const parsedSubtitles = z.array(subtitleCueSchema).max(5000).parse(subtitles ?? []);
  return { config: parsedConfig, subtitles: parsedSubtitles };
}
