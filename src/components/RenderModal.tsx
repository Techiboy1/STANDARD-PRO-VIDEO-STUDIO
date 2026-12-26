import { CheckCircle2, Download, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {savedPerformanceMode,savePerformanceMode,type PerformanceMode} from '../../studio/performance';
import { formatBytes, type RenderProgressEvent } from '../types';

interface RenderModalProps {
  open: boolean;
  slug: string;
  projectTitle: string;
  defaultFps: number; defaultWidth:number;defaultHeight:number;defaultDuration:number;defaultPreset:"draft"|"balanced"|"high";previewDigest?:string;previewAssetDigest?:string;exportTrusted:boolean;
  onClose: () => void;
  onComplete: () => Promise<void>;
  onDownloaded: () => void;
}

export function RenderModal({
  open,
  slug,
  projectTitle,
  defaultFps,defaultWidth,defaultHeight,defaultDuration,defaultPreset,previewDigest,previewAssetDigest,exportTrusted,
  onClose,
  onComplete,
  onDownloaded,
}: RenderModalProps) {
  const [preset, setPreset] = useState<'draft' | 'balanced' | 'high'>(defaultPreset);
  const fps=defaultFps;
  const [performance,setPerformance]=useState<PerformanceMode>(savedPerformanceMode);
  const [codec,setCodec]=useState<'h264'|'hevc'>('h264');
  const [jobs,setJobs]=useState<Array<{id:string;slug:string;finished:boolean;position:number;event:RenderProgressEvent}>>([]);
  useEffect(()=>{if(!open)return;let stopped=false;const refresh=async()=>{try{const res=await fetch('/api/render/jobs');if(res.ok&&!stopped)setJobs(await res.json())}catch{}};void refresh();const timer=setInterval(refresh,1500);return()=>{stopped=true;clearInterval(timer)}},[open]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState<RenderProgressEvent | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    setPreset(defaultPreset);
  }, [defaultPreset, slug]);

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
      if(!previewDigest)throw Error('Open a valid preview before export.');
      const headers={'Content-Type':'application/json','X-Standard-Pro-Studio':'1'};
      const review=await fetch('/api/projects/'+encodeURIComponent(slug)+'/request-export-review',{method:'POST',headers,body:JSON.stringify({digest:previewDigest})});
      const rd=await review.json();if(!review.ok)throw Error(rd.error||'Could not prepare export review.');
      if(!rd.trusted){
       setProgress(p=>p?{...p,message:'Approve only reviewed code in the separate Windows Review video code window. The video cannot export until you approve it.'}:p);
       const approved=await fetch('/api/projects/'+encodeURIComponent(slug)+'/approve-code',{method:'POST',headers,body:JSON.stringify({challenge:rd.challenge,digest:rd.digest})});
       const ad=await approved.json();if(!approved.ok)throw Error(ad.error||'Native review was not approved.');
      }
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Standard-Pro-Studio': '1' },
        body: JSON.stringify({ slug, preset, fps, codec, performance, expectedDigest:previewDigest,expectedAssetDigest:previewAssetDigest }),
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

        <div className="p-6 space-y-5 max-h-[75vh] overflow-auto">
          {jobs.length>0&&<div className="border rounded border-[#333A42] p-3 space-y-2"><h3 className="text-sm font-semibold">Render Queue</h3>{jobs.slice().reverse().slice(0,8).map(j=><div key={j.id} className="flex items-center gap-2 text-xs"><span className="flex-1 break-all">{j.slug}</span><span>{j.finished?j.event.phase:j.position>0?'Waiting #'+j.position:j.event.phase+' '+j.event.percent+'%'}</span>{!j.finished&&j.id!==jobId&&<button className="text-red-300" onClick={()=>void fetch('/api/render/'+encodeURIComponent(j.id)+'/cancel',{method:'POST',headers:{'X-Standard-Pro-Studio':'1'}})}>Cancel</button>}{j.finished&&j.event.phase==='done'&&j.event.outputFile&&<a className="text-teal-200" download href={'/output/'+encodeURIComponent(j.event.outputFile)+'?download=1'}>MP4</a>}</div>)}</div>}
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
                  <label className="block text-[12px] text-[#AAB5BF] mb-1.5">Frame Rate (from video code)</label>
                  <div className="rounded border border-[#3B444D] px-3 py-2 text-sm">{fps} FPS</div><p className="text-xs text-[#AAB5BF] mt-1">Change FPS in video code and preview again.</p>
                </div>
              </div>
              <div className="p-3 border border-[#333A42] rounded text-sm">Video: {defaultWidth} × {defaultHeight} · {fps} FPS · {defaultDuration}s</div>{!exportTrusted&&<p className="text-xs text-amber-300">Native export requires a one-time review of this exact code. Protected preview approval does not grant native execution.</p>}<label className="block text-xs">Video codec<select aria-label="Video codec" value={codec} onChange={e=>setCodec(e.target.value as 'h264'|'hevc')} className="block w-full mt-1 bg-[#121417] border border-[#3B444D] rounded px-3 py-2"><option value="h264">H.264 / AVC (best compatibility)</option><option value="hevc">H.265 / HEVC (smaller files, slower)</option></select></label>
              <label className="block text-xs">PC performance<select aria-label="PC performance" value={performance} onChange={e=>{const m=e.target.value as PerformanceMode;setPerformance(m);savePerformanceMode(m)}} className="block w-full mt-1 bg-[#121417] border border-[#3B444D] rounded px-3 py-2"><option value="eco">Eco - 2 encoder threads</option><option value="balanced">Balanced - 4 encoder threads (8 GB RAM)</option><option value="detail">Detail - 8 encoder threads (stronger PC)</option></select></label><p className="text-xs text-[#AAB5BF]">Performance limits CPU load, not final resolution, FPS or selected quality. Eco may take longer.</p><p className="text-[12px] text-[#9DA7B3] leading-relaxed">Resolution, duration and FPS match the reviewed preview; quality changes only encoding and supersampling. Final MP4 has AAC sound and verified atomic output. H.264 is recommended for WhatsApp and older phones. Jobs run one at a time; up to eight can wait or run.</p>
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
                  {exportTrusted?"Queue Render":"Review & Queue Export"}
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
                <div className="flex justify-end gap-2"><button onClick={()=>{eventSourceRef.current?.close();setProgress(null);setJobId(null);onClose();}} className="px-4 py-2 border rounded text-xs">Run in background</button>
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
