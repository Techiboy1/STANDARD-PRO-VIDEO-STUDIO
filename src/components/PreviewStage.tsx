import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StudioCanvasContext } from '../../studio/types';
import { formatTimecode, type CompiledProjectModule, type ProjectSummary, type OutputFileInfo } from '../types';

interface PreviewStageProps {
  project: CompiledProjectModule | null;
  projects: ProjectSummary[];
  activeSlug: string;
  loading: boolean;
  error: string | null;
  onSelectProject: (slug: string) => void;
  onOpenCode: () => void;
  onOpenRender: () => void;
  latestOutput?: OutputFileInfo;
  onDownload: () => void;
}

export function PreviewStage({
  project,
  projects,
  activeSlug,
  loading,
  error,
  onSelectProject,
  onOpenCode,
  onOpenRender,
  latestOutput,
  onDownload,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const voiceRef=useRef<HTMLAudioElement|null>(null);
  const audioEpoch=useRef(0);
  const playStartPerfRef = useRef<number>(0);
  const playStartTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [subtitlesOn, setSubtitlesOn] = useState(true);

  const duration = project?.config.durationSeconds ?? 1;
  const fps = project?.config.fps ?? 24;

  const spans = useMemo(() => {
    if (!project) return [];
    return project.buildTimelineSpans(project.scenes);
  }, [project]);

  const stopAudio = () => {
    audioEpoch.current++;
    if(voiceRef.current){voiceRef.current.pause();voiceRef.current=null;}
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
      } catch {
        // already stopped
      }
      audioSourceRef.current = null;
    }
  };

  // Build synchronized Web Audio buffer whenever the compiled project changes
  useEffect(() => {
    stopAudio();
    setIsPlaying(false);
    setCurrentTime(0);
    audioBufferRef.current = null;
    if (!project) return;
    setSubtitlesOn(project.config.subtitles.enabled);
  }, [project]);

  const ensureAudioBuffer = async (): Promise<AudioBuffer | null> => {
    if (!project) return null;
    if (audioBufferRef.current) return audioBufferRef.current;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const actx = audioCtxRef.current;
      const sampleRate = 22050; // lightweight preview synthesis
      const synth = project.synthesizeProjectAudio(
        project.config.durationSeconds,
        project.config.audio,
        project.config.sfx,
        sampleRate
      );
      const buf = actx.createBuffer(2, synth.left.length, sampleRate);
      buf.getChannelData(0).set(synth.left);
      buf.getChannelData(1).set(synth.right);
      audioBufferRef.current = buf;
      return buf;
    } catch {
      return null;
    }
  };

  const startAudioFrom = async (offsetSec: number, forceUnmute=false) => {
    stopAudio();
    if ((muted&&!forceUnmute) || !project) return;
    const epoch=audioEpoch.current;
    const voiceName=project.config.audio.voiceoverFile;
    if(voiceName){
      const voice=new Audio('/audio/'+encodeURIComponent(voiceName));
      voice.volume=Math.min(1,project.config.audio.voiceoverVolume??1);
      voice.preload='metadata';voiceRef.current=voice;
      voice.onloadedmetadata=()=>{if(epoch===audioEpoch.current&&offsetSec<voice.duration){voice.currentTime=Math.max(0,offsetSec);void voice.play().catch(()=>{});}};
    }
    if(project.config.audio.musicMood==='none'&&project.config.sfx.length===0)return;
    const buf = await ensureAudioBuffer();
    if(epoch!==audioEpoch.current)return;
    if (!buf || !audioCtxRef.current) return;
    const actx = audioCtxRef.current;
    if (actx.state === 'suspended') {
      await actx.resume().catch(() => {});
    }
    const src = actx.createBufferSource();
    src.buffer = buf;
    src.connect(actx.destination);
    const clampedOffset = Math.max(0, Math.min(buf.duration - 0.05, offsetSec));
    src.start(0, clampedOffset);
    audioSourceRef.current = src;
  };

  // Draw deterministic frame onto HTML5 canvas
  useEffect(() => {
    if (!project || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d') as unknown as StudioCanvasContext | null;
    if (!ctx) return;

    project.renderProjectFrame(
      ctx,
      {
        config: {
          ...project.config,
          subtitles: { ...project.config.subtitles, enabled: subtitlesOn },
        },
        scenes: project.scenes,
        subtitles: project.subtitles,
      },
      currentTime
    );
  }, [project, currentTime, subtitlesOn]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || !project) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = () => {
      const elapsed = (performance.now() - playStartPerfRef.current) / 1000;
      const next = playStartTimeRef.current + elapsed;
      if (next >= duration) {
        setCurrentTime(duration);
        setIsPlaying(false);
        stopAudio();
        return;
      }
      setCurrentTime(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, duration, project]);

  useEffect(() => {
    return () => {
      stopAudio();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const togglePlay = () => {
    if (!project) return;
    if (isPlaying) {
      setIsPlaying(false);
      stopAudio();
    } else {
      const startAt = currentTime >= duration - 0.05 ? 0 : currentTime;
      setCurrentTime(startAt);
      playStartTimeRef.current = startAt;
      playStartPerfRef.current = performance.now();
      setIsPlaying(true);
      void startAudioFrom(startAt);
    }
  };

  const seekTo = (t: number) => {
    const clamped = Math.max(0, Math.min(duration, t));
    setCurrentTime(clamped);
    playStartTimeRef.current = clamped;
    playStartPerfRef.current = performance.now();
    if (isPlaying) {
      void startAudioFrom(clamped);
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (nextMuted) {
      stopAudio();
    } else if (isPlaying) {
      void startAudioFrom(currentTime,true);
    }
  };

  const activeScene = spans.find((s) => currentTime >= s.start && currentTime < s.end) ?? spans[spans.length - 1];
  const isPortrait = project ? project.config.height > project.config.width : false;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
      {/* Main Preview + Timeline Stage */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#121417]">
        {/* Project switcher bar */}
        <div className="h-12 shrink-0 px-6 border-b border-[#333A42] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <label htmlFor="project-select" className="text-[12px] text-[#AAB5BF] shrink-0">
              Project
            </label>
            <select
              id="project-select"
              value={activeSlug}
              onChange={(e) => onSelectProject(e.target.value)}
              className="bg-[#1B1F24] border border-[#3B444D] rounded-md px-3 py-1.5 text-[13px] font-medium text-[#F1F5F9] cursor-pointer max-w-[260px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.aspectRatio})
                </option>
              ))}
            </select>
            {project && (
              <span className="hidden sm:inline text-[12px] text-[#9DA7B3] font-mono tabular-nums whitespace-nowrap">
                {project.config.width}×{project.config.height} · {project.config.fps} fps · {project.config.durationSeconds}s
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenCode}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#AAB5BF] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            Edit code
          </button>
        </div>

        {/* Viewport Canvas */}
        <div className="flex-1 min-h-0 p-6 flex items-center justify-center bg-[#080A0B]">
          {loading ? (
            <div className="text-[13px] text-[#AAB5BF]">Loading project preview…</div>
          ) : error ? (
            <div className="max-w-lg border border-[#F87171]/40 bg-[#F87171]/10 rounded-lg p-6 text-center">
              <p className="font-display text-[15px] font-semibold text-[#FECACA] mb-2">
                Preview could not compile
              </p>
              <p className="font-mono text-[12px] text-[#E4E8ED] mb-4 break-words">{error}</p>
              <button
                type="button"
                onClick={onOpenCode}
                className="px-4 py-2 rounded-md text-[13px] font-medium bg-[#333A42] text-white hover:bg-[#343D45] cursor-pointer"
              >
                Open Code Editor to fix
              </button>
            </div>
          ) : project ? (
            <div
              className={`relative border border-[#333A42] bg-black shadow-2xl overflow-hidden flex items-center justify-center ${
                isPortrait ? 'h-full max-h-[540px]' : 'w-full max-w-[920px]'
              }`}
              style={{ aspectRatio: `${project.config.width} / ${project.config.height}` }}
            >
              <canvas
                ref={canvasRef}
                width={project.config.width}
                height={project.config.height}
                className="w-full h-full block object-contain"
              />
            </div>
          ) : (
            <div className="text-center text-[#AAB5BF]">
              <Film className="w-8 h-8 mx-auto mb-3 opacity-50" />
              <p className="text-[14px]">Select a project to begin previewing.</p>
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center justify-end gap-3 px-6 py-2 bg-[#171A1E] border-t border-[#333A42]">
          <button onClick={onOpenCode} className="px-4 py-2 rounded border border-[#3B444D] text-sm" type="button">Edit in Code</button>
          <button disabled={!project} onClick={onOpenRender} className="studio-neon-primary px-4 py-2 rounded text-sm font-semibold" type="button">Download MP4</button>
          {latestOutput && <a href={latestOutput.url+'?download=1'} download onClick={onDownload} className="text-xs text-[#5EEAD4]">Download last export</a>}
        </div>
        {/* Transport & Timeline */}
        <div className="shrink-0 border-t border-[#333A42] bg-[#171A1E] px-6 py-4 space-y-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => seekTo(0)}
                aria-label="Jump to start"
                className="p-2 rounded-md text-[#AAB5BF] hover:text-white hover:bg-[#252A30] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => seekTo(currentTime - 1 / fps)}
                aria-label="Previous frame"
                className="p-2 rounded-md text-[#AAB5BF] hover:text-white hover:bg-[#252A30] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                disabled={!project}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#2A3137] hover:bg-[#333C44] text-white text-[13px] font-medium disabled:opacity-40 transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => seekTo(currentTime + 1 / fps)}
                aria-label="Next frame"
                className="p-2 rounded-md text-[#AAB5BF] hover:text-white hover:bg-[#252A30] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="ml-2 font-mono text-[13px] tabular-nums text-[#E4E8ED]">
                {formatTimecode(currentTime)}{' '}
                <span className="text-[#9DA7B3]">/ {formatTimecode(duration)}</span>
              </span>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSubtitlesOn((v) => !v)}
                className={`px-3 py-1.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer ${
                  subtitlesOn
                    ? 'border-[#14B8A6]/60 bg-[#14B8A6]/15 text-[#99F6E4]'
                    : 'border-[#3B444D] text-[#AAB5BF] hover:text-white'
                }`}
              >
                Subtitles {subtitlesOn ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute preview audio' : 'Mute preview audio'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium border border-[#3B444D] text-[#D4DAE1] hover:bg-[#252A30] transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {muted ? 'Muted' : 'Audio'}
              </button>
            </div>
          </div>

          {/* Scrubber */}
          <input
            type="range"
            min={0}
            max={duration}
            step={0.02}
            value={Math.min(currentTime, duration)}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Timeline scrubber"
            className="studio-range w-full"
          />

          {/* Scene Tracks */}
          {spans.length > 0 && (
            <div className="flex w-full gap-1.5">
              {spans.map((span) => {
                const widthPct = ((span.end - span.start) / duration) * 100;
                const isActive = activeScene?.index === span.index;
                return (
                  <button
                    key={span.scene.id}
                    type="button"
                    onClick={() => seekTo(span.start)}
                    style={{ width: `${Math.max(widthPct, 10)}%` }}
                    className={`text-left px-3 py-2 rounded-md border transition-colors min-w-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#20302F] border-[#14B8A6]/70 text-white'
                        : 'bg-[#1B1F24] border-[#333A42] text-[#AAB5BF] hover:text-[#E4E8ED] hover:border-[#404A54]'
                    }`}
                  >
                    <div className="text-[12px] font-medium truncate">{span.scene.title}</div>
                    <div className="text-[11px] font-mono tabular-nums text-[#9DA7B3]">
                      {span.start.toFixed(1)}s – {span.end.toFixed(1)}s
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Compact Right Inspector */}
      <aside className="w-full lg:w-[290px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#333A42] bg-[#171A1E] p-5 overflow-y-auto space-y-6">
        {project ? (
          <>
            <div>
              <h2 className="font-display text-[15px] font-semibold text-white mb-1">
                {project.config.title}
              </h2>
              <p className="text-[12px] text-[#AAB5BF] leading-relaxed">
                {project.config.description}
              </p>
            </div>

            <div className="border-t border-[#333A42] pt-4">
              <h3 className="text-[12px] font-semibold text-[#D4DAE1] mb-3">Format Specs</h3>
              <dl className="space-y-2 text-[12px]">
                <div className="flex justify-between">
                  <dt className="text-[#9DA7B3]">Resolution</dt>
                  <dd className="font-mono tabular-nums text-[#E4E8ED]">
                    {project.config.width}×{project.config.height}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9DA7B3]">Aspect Ratio</dt>
                  <dd className="font-mono tabular-nums text-[#E4E8ED]">{project.config.aspectRatio}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9DA7B3]">Frame Rate</dt>
                  <dd className="font-mono tabular-nums text-[#E4E8ED]">{project.config.fps} fps</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9DA7B3]">Duration</dt>
                  <dd className="font-mono tabular-nums text-[#E4E8ED]">
                    {project.config.durationSeconds}s
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9DA7B3]">Music Mood</dt>
                  <dd className="capitalize text-[#E4E8ED]">{project.config.audio.musicMood}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9DA7B3]">Sound Effects</dt>
                  <dd className="font-mono tabular-nums text-[#E4E8ED]">{project.config.sfx.length} cues</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9DA7B3]">Subtitles</dt>
                  <dd className="font-mono tabular-nums text-[#E4E8ED]">
                    {project.subtitles.length} cues
                  </dd>
                </div>
              </dl>
            </div>

            <div className="border-t border-[#333A42] pt-4">
              <h3 className="text-[12px] font-semibold text-[#D4DAE1] mb-2">Scenes</h3>
              <div className="space-y-1">
                {spans.map((span) => {
                  const active = activeScene?.index === span.index;
                  return (
                    <button
                      key={span.scene.id}
                      type="button"
                      onClick={() => seekTo(span.start)}
                      className={`w-full text-left px-3 py-2 rounded-md transition-colors cursor-pointer ${
                        active ? 'bg-[#20302F] text-white' : 'text-[#AAB5BF] hover:bg-[#23282D] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px] font-medium">
                        <span className="truncate">{span.scene.title}</span>
                        <span className="font-mono tabular-nums text-[#9DA7B3] shrink-0">
                          {span.scene.duration}s
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9DA7B3] truncate mt-0.5">
                        Transition: {span.scene.transitionIn ?? 'crossfade'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#333A42] pt-4 space-y-2">
              {latestOutput && <a className="block w-full py-2 px-4 rounded-md text-center border border-[#14B8A6] text-[#5EEAD4] text-sm" href={latestOutput.url+'?download=1'} download onClick={onDownload}>Download last MP4</a>}
              <button
                type="button"
                onClick={onOpenRender}
                className="w-full py-2.5 px-4 rounded-md studio-neon-primary bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#08201C] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Download MP4 (render export)
              </button>
              <button
                type="button"
                onClick={onOpenCode}
                className="w-full py-2 px-4 rounded-md border border-[#3B444D] hover:bg-[#252B31] text-[#D4DAE1] text-[12px] font-medium transition-colors cursor-pointer"
              >
                Edit in Code
              </button>
            </div>
          </>
        ) : (
          <p className="text-[12px] text-[#9DA7B3]">No project loaded.</p>
        )}
      </aside>
    </div>
  );
}
