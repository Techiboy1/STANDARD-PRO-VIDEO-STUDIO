/**
 * Standard Pro Video Studio — Core TypeScript Contracts
 * Shared identically by browser live preview (HTML5 Canvas) and
 * headless Node.js MP4 rendering (@napi-rs/canvas + FFmpeg).
 */

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5';

export type TransitionType =
  | 'cut'
  | 'crossfade'
  | 'slideLeft'
  | 'slideRight'
  | 'slideUp'
  | 'zoomBlur'
  | 'wipeLeft'
  | 'flash';

export type MusicMood = 'uplifting' | 'cinematic' | 'calm' | 'energetic' | 'tech' | 'none';

export type SfxKind = 'whoosh' | 'chime' | 'pop' | 'impact' | 'riser' | 'tick' | 'cat-meow' | 'dog-bark' | 'bird-chirp' | 'lion-roar' | 'footstep' | 'door' | 'spring' | 'rain' | 'wind' | 'click' | 'cow-moo' | 'horse-neigh' | 'duck-quack' | 'thunder' | 'waves' | 'fire' | 'water-drop' | 'keyboard' | 'phone-ring' | 'engine' | 'glass-clink' | 'knock';

/** Minimal Canvas 2D context interface shared by DOM and @napi-rs/canvas. */
export interface StudioCanvasContext {
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number, anticlockwise?: boolean): void;
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
    anticlockwise?: boolean
  ): void;
  rect(x: number, y: number, w: number, h: number): void;
  roundRect?(x: number, y: number, w: number, h: number, radii?: number | number[]): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  strokeText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): {
    addColorStop(offset: number, color: string): void;
  };
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number
  ): {
    addColorStop(offset: number, color: string): void;
  };
  setLineDash(segments: number[]): void;
  drawImage?(image: unknown, dx: number, dy: number, dw?: number, dh?: number): void;
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap: 'butt' | 'round' | 'square';
  lineJoin: 'round' | 'bevel' | 'miter';
  globalAlpha: number;
  globalCompositeOperation: string;
  font: string;
  textAlign: 'left' | 'right' | 'center' | 'start' | 'end';
  textBaseline: 'top' | 'hanging' | 'middle' | 'alphabetic' | 'ideographic' | 'bottom';
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
}

export interface CameraTransform {
  /** Horizontal offset in normalized canvas width units (-1 to 1). */
  x?: number;
  /** Vertical offset in normalized canvas height units (-1 to 1). */
  y?: number;
  /** Zoom factor (1 = default, >1 = zoom in). */
  zoom?: number;
  /** Rotation in radians. */
  rotation?: number;
  /** Shake intensity in pixels. */
  shake?: number;
}

export interface AudioTrackConfig {
  /** Optional relative filename inside assets/audio/ (e.g., "voiceover.wav"). */
  voiceoverFile?: string;
  /** Exact pre-rendered Blender speech, offset into the timeline without resynthesizing. */
  blenderDialogue?:import('./blender-dialogue').BlenderDialogueTrack[];
  /** Volume of voiceover track (0 to 1). */
  voiceoverVolume?: number;
  /** Optional voice-only gentle EQ and compression. */
  voiceEnhance?:'none'|'clear';
  /** Optional relative filename inside assets/audio/ for custom music. */
  musicFile?: string;
  /** Procedural background music mood (used when musicFile is not supplied). */
  musicMood: MusicMood;
  /** Volume of background music (0 to 1). */
  musicVolume: number;
  /** Overall gain for sound effects; individual cues also have volume. */
  sfxVolume?: number;
  /** BPM for procedural music. */
  bpm?: number;
  /** Master gain multiplier (0 to 1.2). */
  masterVolume?: number;
}

export interface SfxCue {
  /** Time in seconds from video start. */
  at: number;
  kind: SfxKind;
  /** Volume 0 to 1. */
  volume?: number;
  /** Pitch multiplier (default 1). */
  pitch?: number;
}

export interface SubtitleCue {
  id?: string;
  /** Start time in seconds. */
  start: number;
  /** End time in seconds. */
  end: number;
  /** Subtitle text (supports multi-line wrapping). */
  text: string;
  /** Optional speaker label shown subtly above text. */
  speaker?: string;
  /** Voice is optional; omitted means caption only. */
  voice?: import("./voice-settings").VoiceId;
  spokenText?: string; language?:string; pitch?:number; rate?:number; emotion?:import("./emotion").DialogueEmotion;
  /** Vertical placement. */
  position?: 'bottom' | 'center' | 'top';
}

export interface SubtitleStyle {
  enabled: boolean;
  fontSizeScale?: number;
  textColor?: string;
  backgroundColor?: string;
  accentColor?: string;
  position?: 'bottom' | 'center' | 'top';
}

export interface ProjectConfig {
  /** Kebab-case unique identifier matching the folder name inside projects/. */
  id: string;
  title: string;
  description: string;
  category: string;
  /** Output video dimensions in pixels (must be even integers for H.264 yuv420p). */
  width: number;
  height: number;
  aspectRatio: AspectRatio;
  /** Frames per second (recommended: 24 or 30 for low-resource hardware, up to 60). */
  fps: number;
  /** Total duration in seconds. */
  durationSeconds: number;
  /** Background color fallback behind scenes. */
  backgroundColor: string;
  /** Default brand/accent color palette. */
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    surface: string;
    text: string;
    muted: string;
  };
  audio: AudioTrackConfig;
  sfx: SfxCue[];
  subtitles: SubtitleStyle;
  /** Quality preset for FFmpeg encoding. */
  renderPreset?: 'draft' | 'balanced' | 'high';
  motionTracks?: import('./motion-graph').MotionTrack[];
  requiredReferences?: number[];requiredImages?:string[];
  /** Optional author/template tag. */
  template?: string;
}

export interface SceneRenderArgs {
  ctx: StudioCanvasContext;
  width: number;
  height: number;
  /** Global timeline time in seconds. */
  time: number;
  /** Local time elapsed inside this scene (0 .. scene.duration). */
  sceneTime: number;
  /** Normalized scene progress (0 .. 1). */
  progress: number;
  /** Duration of this scene in seconds. */
  sceneDuration: number;
  /** Full project configuration. */
  config: ProjectConfig;
  /** Current global frame index. */
  frameIndex: number;
  /** Current voiced cue for character animation; undefined during silence. */ dialogue?:SubtitleCue;
  emotionForSpeaker?:(speaker:string,fallback?:import("./emotion").DialogueEmotion)=>import("./emotion").DialogueEmotion;
  assets?: Record<string, unknown>;
  /** Read a named editable timeline curve at global time. */
  motion?: (track:string,fallback?:number)=>number;
  /** Voice-driven mouth pose for a named speaker. */
  mouthForSpeaker?: (speaker?:string)=>import('./lip-sync').MouthPose;
}

export interface SceneDefinition {
  id: string;
  title: string;
  /** Scene length in seconds. */
  duration: number;
  /** Transition used when entering this scene. */
  transitionIn?: TransitionType;
  /** Transition length in seconds (default 0.55). */
  transitionDuration?: number;
  /** Optional short label for timeline blocks. */
  note?: string;
  /** Pure deterministic render function. Must not use Math.random() or Date.now(). */
  render: (args: SceneRenderArgs) => void;
}

export interface LoadedProject {
  config: ProjectConfig;
  scenes: SceneDefinition[];
  subtitles: SubtitleCue[];
}

export interface TimelineSceneSpan {
  index: number;
  scene: SceneDefinition;
  start: number;
  end: number;
}

