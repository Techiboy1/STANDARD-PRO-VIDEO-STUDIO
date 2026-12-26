import { z } from 'zod';
import {validateBlenderDialogueTracks} from './blender-dialogue';
import {validateMotionTracks,type MotionTrack} from './motion-graph';
import {DIALOGUE_EMOTIONS} from './emotion';
import {VOICES,MAX_DURATION,LANGUAGE_PATTERN} from './voice-settings';

export const aspectRatioSchema = z.enum(['16:9', '9:16', '1:1', '4:5']);

export const musicMoodSchema = z.enum(['uplifting', 'cinematic', 'calm', 'energetic', 'tech', 'none']);

export const sfxKindSchema = z.enum(['whoosh', 'chime', 'pop', 'impact', 'riser', 'tick', 'cat-meow', 'dog-bark', 'bird-chirp', 'lion-roar','footstep','door','spring','rain','wind','click','cow-moo','horse-neigh','duck-quack','thunder','waves','fire','water-drop','keyboard','phone-ring','engine','glass-clink','knock']);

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
  voice:z.enum(VOICES).optional(),emotion:z.enum(DIALOGUE_EMOTIONS).optional(),
  spokenText:z.string().min(1).max(500).optional(), language:z.string().regex(LANGUAGE_PATTERN).optional(), pitch:z.number().finite().min(0.75).max(1.5).optional(),rate:z.number().finite().min(0.8).max(1.25).optional(),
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
  durationSeconds: z.number().finite().min(1).max(MAX_DURATION),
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
    blenderDialogue:z.array(z.strictObject({file:z.string().regex(/^speech-[a-f0-9]{64}\.wav$/),start:z.number().finite().min(0),duration:z.union([z.literal(1),z.literal(2),z.literal(4)])})).max(48).optional(),
    voiceoverVolume: z.number().finite().min(0).max(1.5).optional(),
    voiceEnhance:z.enum(['none','clear']).optional(),
    musicFile: z.string().max(200).optional(),
    musicMood: musicMoodSchema,
    musicVolume: z.number().finite().min(0).max(1),
    sfxVolume: z.number().finite().min(0).max(1).optional(),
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
  requiredImages:z.array(z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_. -]{0,120}\.(png|jpe?g|webp)$/i)).max(1600).optional(), requiredReferences: z.array(z.number().int().min(1).max(20)).max(20).refine(v=>new Set(v).size===v.length,'Duplicate required reference slots').optional(),
  motionTracks: z.custom<MotionTrack[]>(v=>{try{validateMotionTracks(v);return true}catch{return false}},'Invalid motion tracks').optional(),
  renderPreset: z.enum(['draft', 'balanced', 'high']).optional(),
  template: z.string().max(60).optional(),
});

export function validateProjectBundle(config: unknown, subtitles: unknown) {
  const parsedConfig = projectConfigSchema.parse(config);
  const parsedSubtitles = z.array(subtitleCueSchema).max(5000).parse(subtitles ?? []);
  const ratios={'16:9':[16,9],'9:16':[9,16],'1:1':[1,1],'4:5':[4,5]} as const;
  const [rw,rh]=ratios[parsedConfig.aspectRatio];
  if(Math.abs(parsedConfig.width/rw-parsedConfig.height/rh)>1)throw new Error('The declared aspect ratio does not match the actual video width and height.');
  if(parsedSubtitles.some(c=>c.end<=c.start||c.end>parsedConfig.durationSeconds))throw Error('Subtitle/dialogue times must fit inside the video.');
  if(parsedConfig.sfx.some(c=>c.at>=parsedConfig.durationSeconds))throw Error('Sound effect timing must be inside the video.');
  validateBlenderDialogueTracks(parsedConfig.audio.blenderDialogue,parsedConfig.durationSeconds,parsedSubtitles);
  if(parsedConfig.audio.blenderDialogue?.length&&parsedConfig.audio.voiceoverFile)throw Error('Use exact Blender shot dialogue or an imported voiceover, not both.');
  return { config: parsedConfig, subtitles: parsedSubtitles };
}

