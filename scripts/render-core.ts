import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {prepareProjectAudio} from './project-audio';


import {loadProjectImages} from './shared-images';

import {localTool} from './local-tools';
import {parsePerformanceMode,type PerformanceMode} from '../studio/performance';
import {encodingArgs,parseRenderCodec,renderSamplingScale,type RenderCodec} from './render-settings';
import { renderProjectFrame } from '../studio/engine';
import type { StudioCanvasContext } from '../studio/types';
import { ASSETS_DIR, OUTPUT_DIR, ensureStudioDirs, loadProject, resolveSafePath } from './project-loader';
import {requireActiveLicense} from './license-state';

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

export interface RenderOptions {
  slug: string;
  preset?: 'draft' | 'balanced' | 'high';
  fpsOverride?: number;
  codec?: RenderCodec; expectedAssetDigest?:string; performance?:PerformanceMode;
  onProgress?: (event: RenderProgressEvent) => void;
  signal?: AbortSignal;
}


export async function probeMediaFile(filePath: string): Promise<{ duration: number; hasVideo: boolean; hasAudio: boolean; width:number;height:number;fps:number;frames:number;videoDuration:number;audioDuration:number;videoCodec:string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      localTool('ffprobe'),
      ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate,nb_frames,duration', '-of', 'json', filePath],
      { shell: false, windowsHide: true, timeout: 30_000 }
    );
    let out = '';
    let err = '';
    proc.stdout.on('data', chunk => { out += chunk.toString(); if (out.length > 64_000) proc.kill(); });
    proc.stderr.on('data', chunk => { err = (err + chunk.toString()).slice(-8000); });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(err.trim() || `ffprobe exited with code ${code}`));
      }
      try {
        const json = JSON.parse(out) as {
          format?: { duration?: string };
          streams?: Array<{ codec_type?: string;codec_name?:string;width?:number;height?:number;avg_frame_rate?:string;nb_frames?:string;duration?:string }>;
        };
        const streams = json.streams ?? [];const video=streams.find(s=>s.codec_type==='video'),audio=streams.find(s=>s.codec_type==='audio');const [num,den]=(video?.avg_frame_rate??'0/1').split('/').map(Number);
        resolve({
          duration: Number(json.format?.duration ?? 0),
          hasVideo: streams.some((s) => s.codec_type === 'video'),
          hasAudio: !!audio,width:video?.width??0,height:video?.height??0,fps:num/den,frames:Number(video?.nb_frames),videoDuration:Number(video?.duration),audioDuration:Number(audio?.duration),videoCodec:video?.codec_name??'',
        });
      } catch (e) {
        reject(e);
      }
    });
  });
}

/**
 * Renders a video project deterministically to MP4 using @napi-rs/canvas + FFmpeg rawvideo pipe.
 * Supports low-RAM streaming (zero intermediate PNG files), atomic write, audio mixing,
 * ffprobe verification, progress events, and clean cancellation/recovery.
 */
export async function renderProjectToMp4(options: RenderOptions): Promise<{
  outputFile: string;
  latestFile: string;
  outputPath: string;
  fileSizeBytes: number;
  durationSeconds: number;
  totalFrames: number;
}> {
  ensureStudioDirs();
  const startedAt = Date.now();
  const emit = (partial: Omit<RenderProgressEvent, 'elapsedSeconds'>) => {
    options.onProgress?.({
      ...partial,
      elapsedSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(2)),
    });
  };

  emit({
    phase: 'preparing',
    percent: 2,
    frame: 0,
    totalFrames: 0,
    etaSeconds: 0,
    message: `Loading and validating project "${options.slug}"...`,
  });

  if (options.signal?.aborted) throw new Error('Render cancelled.');
  requireActiveLicense(); const project = await loadProject(options.slug);
  if (options.signal?.aborted) throw new Error('Render cancelled.');
  const preset = options.preset ?? project.config.renderPreset ?? 'balanced';
  const fps = options.fpsOverride ? Math.max(10, Math.min(60, Math.round(options.fpsOverride))) : project.config.fps;
  const width = project.config.width;
  const height = project.config.height;
  const durationSeconds = project.config.durationSeconds;
  const totalFrames = Math.max(1, Math.round(durationSeconds * fps));

  const {assets:loadedAssets,cache:pageCache}=await loadProjectImages(options.slug,options.expectedAssetDigest);

  // Synthesize procedural audio + SFX WAV into a temporary file
  emit({
    phase: 'audio',
    percent: 8,
    frame: 0,
    totalFrames,
    etaSeconds: 0,
    message: 'Preparing local audio and synchronized dialogue...',
  });

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spvs-render-'));
  const tempAudioPath = path.join(tempDir, 'audio.wav');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outputFile = `${options.slug}-${stamp}-${crypto.randomUUID()}.mp4`;
  const latestFile = `${options.slug}-latest.mp4`;
  const tmpMp4Path = resolveSafePath(OUTPUT_DIR, `.tmp-${outputFile}`);
  const finalMp4Path = resolveSafePath(OUTPUT_DIR, outputFile);
  const latestMp4Path = resolveSafePath(OUTPUT_DIR, latestFile);

  let ffmpegProc: ReturnType<typeof spawn> | null = null;
  let aborted = false;

  const cleanupTemps = () => {
    for (const f of [tempAudioPath, tmpMp4Path]) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {
        // ignore cleanup errors
      }
    }
  };

  const onAbort = () => {
    aborted = true;
    ffmpegProc?.kill('SIGKILL');
  };
  options.signal?.addEventListener('abort', onAbort, { once: true });
  const deadline = setTimeout(onAbort, 12 * 60 * 60 * 1000);
  if (options.signal?.aborted) onAbort();

  try {
    if (aborted) throw new Error('Render cancelled.');
    const prepared=await prepareProjectAudio(project.config,project.subtitles,options.signal);
    const lipSync=prepared.lipSync??undefined;
    const ffmpegArgs: string[] = [
      '-y',
      '-f',
      'rawvideo',
      '-vcodec',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${width}x${height}`,
      '-r',
      String(fps),
      '-i',
      '-',
      ...(prepared.filename?['-i',resolveSafePath(path.join(ASSETS_DIR,'audio'),prepared.filename)]:['-f','lavfi','-t',String(totalFrames/fps),'-i','anullsrc=r=44100:cl=stereo']),
    ];

    ffmpegArgs.push('-map','0:v:0','-map','1:a:0','-af','apad','-t',String(totalFrames/fps));
    ffmpegArgs.push(
      ...encodingArgs(preset,parseRenderCodec(options.codec),parsePerformanceMode(options.performance)),
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-frames:v',String(totalFrames),
      '-movflags',
      '+faststart',
      tmpMp4Path
    );

    let stderrBuf = '';
    if (aborted) throw new Error('Render cancelled.');
    ffmpegProc = spawn(localTool('ffmpeg'), ffmpegArgs, { shell: false, windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });

    const ffmpegExit = new Promise<void>((resolve, reject) => {
      ffmpegProc!.stderr?.on('data', (chunk) => {
        stderrBuf += chunk.toString();
        if (stderrBuf.length > 8000) stderrBuf = stderrBuf.slice(-8000);
      });
      ffmpegProc!.on('error', (err) => reject(new Error(`Failed to launch FFmpeg: ${err.message}`)));
      ffmpegProc!.on('close', (code) => {
        if (aborted) return reject(new Error('Render cancelled by user.'));
        if (code !== 0) {
          return reject(new Error(`FFmpeg failed (code ${code}): ${stderrBuf.trim().slice(-400)}`));
        }
        resolve();
      });
    });

    // Attach a rejection handler immediately; frame writes also race encoder termination.
    void ffmpegExit.catch(() => {});
    const canvas = createCanvas(width, height);
    const sampling=renderSamplingScale(width,height,preset),sampleCanvas=sampling>1?createCanvas(Math.ceil(width*sampling),Math.ceil(height*sampling)):canvas;
    const destination=canvas.getContext('2d');destination.imageSmoothingEnabled=true;destination.imageSmoothingQuality='high';
    const ctx = sampleCanvas.getContext('2d') as unknown as StudioCanvasContext;

    const renderStartMs = Date.now();
    const stdin = ffmpegProc.stdin!;
    stdin.on('error', () => {
      // Handled by ffmpegExit close listener
    });

    for (let i = 0; i < totalFrames; i++) {
      if (aborted || options.signal?.aborted) {
        aborted = true;
        ffmpegProc.kill('SIGKILL');
        break;
      }

      const time = i / fps;
      await pageCache.frame(()=>renderProjectFrame(
        ctx,
        { ...project, config: { ...project.config, fps } },
        time,
        { assets: loadedAssets,lipSync,overrideWidth:sampleCanvas.width,overrideHeight:sampleCanvas.height }
      ),()=>{sampleCanvas.getContext('2d').reset();});

      if(sampling>1){destination.clearRect(0,0,width,height);destination.drawImage(sampleCanvas,0,0,width,height);}
      const frameBuffer = Buffer.from(canvas.data());
      if (!stdin.write(frameBuffer)) {
        await Promise.race([
          new Promise<void>(resolve => stdin.once('drain', resolve)),
          ffmpegExit.then(() => { throw new Error('Encoder stopped before all frames were written.'); })
        ]);
      }

      if (i % 4 === 0 || i === totalFrames - 1) {
        const done = i + 1;
        const elapsed = Math.max(0.05, (Date.now() - renderStartMs) / 1000);
        const rate = done / elapsed;
        const remaining = (totalFrames - done) / Math.max(0.01, rate);
        const percent = 12 + Math.round((done / totalFrames) * 78);
        emit({
          phase: 'rendering',
          percent,
          frame: done,
          totalFrames,
          etaSeconds: Number(remaining.toFixed(1)),
          message: `Rendering frame ${done} of ${totalFrames} (${width}×${height} @ ${fps} fps)...`,
        });
      }
    }

    if (!aborted) {
      stdin.end();
      emit({
        phase: 'encoding',
        percent: 93,
        frame: totalFrames,
        totalFrames,
        etaSeconds: 1,
        message: 'Finalizing MP4 container and AAC audio track...',
      });
    }

    await ffmpegExit;

    emit({
      phase: 'verifying',
      percent: 97,
      frame: totalFrames,
      totalFrames,
      etaSeconds: 0.5,
      message: 'Verifying playable MP4 streams with ffprobe...',
    });

    if (aborted) throw new Error('Render cancelled.');
    const probe = await probeMediaFile(tmpMp4Path);
    if (aborted) throw new Error('Render cancelled.');
    if (!probe.hasVideo || !probe.hasAudio ||probe.width!==width||probe.height!==height||Math.abs(probe.fps-fps)>0.001||probe.frames!==totalFrames||probe.videoCodec!==parseRenderCodec(options.codec)||![probe.videoDuration,probe.audioDuration,probe.duration].every(d=>Number.isFinite(d)&&Math.abs(d-totalFrames/fps)<=Math.max(0.05,1/fps))) {
      throw new Error('Rendered MP4 failed resolution/FPS/frame count or audio/video duration verification.');
    }

    requireActiveLicense(); // License must still be valid before publishing the final video.
    fs.renameSync(tmpMp4Path, finalMp4Path);
    const latestStaging = resolveSafePath(OUTPUT_DIR, '.tmp-latest-' + crypto.randomUUID() + '.mp4');
    try {
      fs.copyFileSync(finalMp4Path, latestStaging, fs.constants.COPYFILE_EXCL);
      fs.renameSync(latestStaging, latestMp4Path);
    } finally {
      if (fs.existsSync(latestStaging)) fs.unlinkSync(latestStaging);
    }
    const stat = fs.statSync(finalMp4Path);

    emit({
      phase: 'done',
      percent: 100,
      frame: totalFrames,
      totalFrames,
      etaSeconds: 0,
      message: "Verified export: "+probe.width+"x"+probe.height+" @ "+probe.fps+" FPS · "+probe.frames+" frames · "+probe.videoDuration.toFixed(3)+"s · "+probe.videoCodec,
      outputFile,
      latestFile,
      fileSizeBytes: stat.size,
    });

    return {
      outputFile,
      latestFile,
      outputPath: finalMp4Path,
      fileSizeBytes: stat.size,
      durationSeconds: probe.duration,
      totalFrames,
    };
  } catch (err) {
    if (ffmpegProc && ffmpegProc.exitCode === null && ffmpegProc.signalCode === null) {
      const proc = ffmpegProc;
      await new Promise<void>(resolve => {
        proc.once('close', () => resolve());
        proc.kill('SIGKILL');
      });
    }
    cleanupTemps();
    const message = err instanceof Error ? err.message : String(err);
    emit({
      phase: aborted ? 'cancelled' : 'error',
      percent: 0,
      frame: 0,
      totalFrames,
      etaSeconds: 0,
      message: aborted ? 'Render cancelled cleanly.' : `Render error: ${message}`,
      error: message,
    });
    throw err;
  } finally {
    pageCache.clear();
    clearTimeout(deadline);
    options.signal?.removeEventListener('abort', onAbort);
    try {
      if (fs.existsSync(tempAudioPath)) fs.unlinkSync(tempAudioPath);
      fs.rmdirSync(tempDir);
    } catch {
      // ignore
    }
  }
}
