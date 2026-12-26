import type {
  ProjectConfig,
  SceneDefinition,
  StudioCanvasContext,
  SubtitleCue,
  TimelineSceneSpan,
} from '../studio/types';

export type StudioTab = 'preview' | 'projects' | 'code' | 'outputs' | 'docs' | 'updates';
export type StudioModule = 'new' | 'recent' | 'updates';

export interface OutputFileInfo {
  filename: string;
  sizeBytes: number;
  updatedAt: string;
  url: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  width: number;
  height: number;
  aspectRatio: string;
  fps: number;
  durationSeconds: number;
  sceneCount: number;
  settingsSource?:'code'|'preview'|'unknown';
  subtitleCount: number;
  musicMood: string;
  template?: string;
  updatedAt: string;
  latestOutput?: OutputFileInfo;
  error?: string;
}

export interface TemplateInfo {
  id: string;
  title: string;
  description: string;
  aspectRatio: string;
  durationSeconds: number;
}

export interface AssetFileInfo {
  filename: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface CompiledProjectModule {
  referenceImages?:Array<ImageBitmap|null>;
  previewDimensions?:{width:number;height:number};
  dispose?:()=>void;
  setLipSync?:(track:import('../studio/lip-sync').LipSyncTrack)=>void;
  exportTrusted?:boolean;
  previewDigest?:string;previewAssetDigest?:string;
  previewAudioFile?:string|null;
  lipSync?:import('../studio/lip-sync').LipSyncTrack;
  config: ProjectConfig;
  scenes: SceneDefinition[];
  subtitles: SubtitleCue[];
  renderProjectFrame: (
    ctx: StudioCanvasContext,
    project: { config: ProjectConfig; scenes: SceneDefinition[]; subtitles: SubtitleCue[] },
    timeSeconds: number,
    options?: { previewMode?:import('../studio/performance').PerformanceMode; overrideWidth?: number; overrideHeight?: number; assets?:Record<string,unknown>;lipSync?:import('../studio/lip-sync').LipSyncTrack }
  ) => void;
  buildTimelineSpans: (scenes: SceneDefinition[]) => TimelineSceneSpan[];
  synthesizeProjectAudio: (
    durationSeconds: number,
    audioConfig: ProjectConfig['audio'],
    sfx: ProjectConfig['sfx'],
    sampleRate?: number
  ) => { left: Float32Array; right: Float32Array; sampleRate: number };
  encodeWav: (left: Float32Array, right: Float32Array, sampleRate: number) => Uint8Array;
}

export interface RenderProgressEvent {
  phase: 'preparing' | 'audio' | 'rendering' | 'encoding' | 'verifying' | 'done' | 'error' | 'cancelled';
  percent: number;
  frame: number;
  totalFrames: number;
  elapsedSeconds: number;
  etaSeconds: number;
  message: string;
  outputFile?: string;
  latestFile?: string;
  fileSizeBytes?: number;
  error?: string;
}

export interface HealthCheckInfo {
  nodeVersion: string;
  ffmpegAvailable: boolean;
  ffmpegVersion: string | null;
  ffprobeAvailable: boolean;
  outputDirWritable: boolean;
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
