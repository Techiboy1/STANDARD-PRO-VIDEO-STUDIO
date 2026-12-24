import { CheckCircle2, Download, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatBytes, type RenderProgressEvent } from '../types';

interface RenderModalProps {
  open: boolean;
  slug: string;
  projectTitle: string;
  defaultFps: number;
  onClose: () => void;
  onComplete: () => Promise<void>;
  onDownloaded: () => void;
}

export function RenderModal({
  open,
  slug,
  projectTitle,
  defaultFps,
  onClose,
  onComplete,
  onDownloaded,
}: RenderModalProps) {
  const [preset, setPreset] = useState<'draft' | 'balanced' | 'high'>('balanced');
  const [fps, setFps] = useState<number>(defaultFps || 24);
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState<RenderProgressEvent | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    setFps(defaultFps || 24);
  }, [defaultFps, slug]);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  if (!open) return null;

  const isRunning =
    progress !== null &&
    progress.phase !== 'done' &&
    progress.phase !== 'error' &&
    progress.phase !== 'cancelled';

  const startRender = async () => {
    eventSourceRef.current?.close();
    setProgress({
      phase: 'preparing',
      percent: 1,
      frame: 0,
      totalFrames: 0,
      elapsedSeconds: 0,
      etaSeconds: 0,
      message: 'Starting FFmpeg export job…',
    });

    try {
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Standard-Pro-Studio': '1' },
        body: JSON.stringify({ slug, preset, fps }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start render.');

      setJobId(data.jobId);
      const es = new EventSource(`/api/render/${encodeURIComponent(data.jobId)}/stream`);
      eventSourceRef.current = es;

      es.onmessage = (msg) => {
        const ev = JSON.parse(msg.data) as RenderProgressEvent;
        setProgress(ev);
        if (ev.phase === 'done' || ev.phase === 'error' || ev.phase === 'cancelled') {
          es.close();
          if (ev.phase === 'done') {
            void onComplete();
          }
        }
      };
      es.onerror = () => {
        es.close();
      };
    } catch (err) {
      setProgress({
        phase: 'error',
        percent: 0,
        frame: 0,
        totalFrames: 0,
        elapsedSeconds: 0,
        etaSeconds: 0,
        message: err instanceof Error ? err.message : String(err),
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const cancelRender = async () => {
    if (!jobId) return;
    await fetch(`/api/render/${encodeURIComponent(jobId)}/cancel`, { method: 'POST', headers: { 'X-Standard-Pro-Studio': '1' } }).catch(() => {});
  };

  const handleClose = () => {
    if (isRunning) return;
    setProgress(null);
    setJobId(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export Final MP4"
        className="w-full max-w-lg bg-[#1C2025] border border-[#3B444D] rounded-xl overflow-hidden shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-[#333A42] flex items-center justify-between">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-white">Export Final MP4</h2>
            <p className="text-[12px] text-[#AAB5BF]">{projectTitle} · projects/{slug}/</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isRunning}
            aria-label="Close render dialog"
            className="p-1.5 rounded-md text-[#AAB5BF] hover:text-white hover:bg-[#333A42] disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!progress ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="render-preset" className="block text-[12px] text-[#AAB5BF] mb-1.5">
                    Encoding Quality
                  </label>
                  <select
                    id="render-preset"
                    value={preset}
                    onChange={(e) => setPreset(e.target.value as 'draft' | 'balanced' | 'high')}
                    className="w-full bg-[#121417] border border-[#3B444D] rounded-md px-3 py-2 text-[13px] text-white cursor-pointer"
                  >
                    <option value="draft">Draft (fastest, low CPU)</option>
                    <option value="balanced">Balanced (recommended)</option>
                    <option value="high">High Quality (CRF 18)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="render-fps" className="block text-[12px] text-[#AAB5BF] mb-1.5">
                    Frame Rate (FPS)
                  </label>
                  <select
                    id="render-fps"
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="w-full bg-[#121417] border border-[#3B444D] rounded-md px-3 py-2 text-[13px] text-white cursor-pointer"
                  >
                    <option value={24}>24 fps (cinematic & fast)</option>
                    <option value={30}>30 fps (standard smooth)</option>
                    <option value={60}>60 fps (high motion)</option>
                  </select>
                </div>
              </div>
              <p className="text-[12px] text-[#9DA7B3] leading-relaxed">
                Frames stream directly into FFmpeg as H.264 (<code className="font-mono">yuv420p</code>) with AAC audio. Output is saved atomically to <code className="font-mono text-[#D4DAE1]">output/{slug}-latest.mp4</code> after stream verification.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-md border border-[#3B444D] text-[13px] text-[#D4DAE1] hover:bg-[#26312F] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={startRender}
                  className="px-5 py-2 rounded-md studio-neon-primary bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#08201C] text-[13px] font-semibold cursor-pointer"
                >
                  Start Render
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-white capitalize">
                  {progress.phase === 'done' ? 'Export Complete' : progress.phase}
                </span>
                <span className="font-mono tabular-nums text-[#AAB5BF]">{progress.percent}%</span>
              </div>

              <div className="h-2.5 w-full bg-[#121417] rounded-full overflow-hidden border border-[#333A42]">
                <div
                  className={`h-full transition-all duration-200 ${
                    progress.phase === 'error'
                      ? 'bg-[#F87171]'
                      : progress.phase === 'done'
                      ? 'bg-[#4ADE80]'
                      : 'bg-[#14B8A6]'
                  }`}
                  style={{ width: `${Math.max(2, progress.percent)}%` }}
                />
              </div>

              <p className="text-[12px] text-[#D4DAE1]">{progress.message}</p>

              {isRunning && progress.totalFrames > 0 && (
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#9DA7B3]">
                  <span>
                    Frame {progress.frame} / {progress.totalFrames}
                  </span>
                  <span>
                    Elapsed {progress.elapsedSeconds}s · ETA {progress.etaSeconds}s
                  </span>
                </div>
              )}

              {progress.phase === 'done' && progress.outputFile && (
                <div className="space-y-3 pt-2 border-t border-[#333A42]">
                  <div className="flex items-center gap-2 text-[13px] text-[#BBF7D0]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Verified playable MP4 ({formatBytes(progress.fileSizeBytes ?? 0)})
                    </span>
                  </div>
                  <video
                    src={`/output/${encodeURIComponent(progress.outputFile)}`}
                    controls
                    className="w-full max-h-[240px] rounded-md bg-black border border-[#333A42]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-4 py-2 rounded-md border border-[#3B444D] text-[13px] text-[#D4DAE1] hover:bg-[#26312F] cursor-pointer"
                    >
                      Close
                    </button>
                    <a
                      href={`/output/${encodeURIComponent(progress.outputFile)}?download=1`}
                      download
                      onClick={() => {setProgress(null);setJobId(null);onDownloaded();}}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md studio-neon-primary bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#08201C] text-[13px] font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download MP4
                    </a>
                  </div>
                </div>
              )}

              {(progress.phase === 'error' || progress.phase === 'cancelled') && (
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 rounded-md border border-[#3B444D] text-[13px] text-[#D4DAE1] hover:bg-[#26312F] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={startRender}
                    className="px-4 py-2 rounded-md studio-neon-primary bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#08201C] text-[13px] font-semibold cursor-pointer"
                  >
                    Retry Render
                  </button>
                </div>
              )}

              {isRunning && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={cancelRender}
                    className="px-4 py-2 rounded-md border border-[#F87171]/50 text-[#FECACA] hover:bg-[#F87171]/15 text-[12px] font-medium cursor-pointer"
                  >
                    Cancel Render
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
