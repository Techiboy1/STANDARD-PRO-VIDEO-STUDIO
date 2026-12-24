import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { HealthCheckInfo } from '../types';

export function DocsView() {
  const [docKey, setDocKey] = useState<'MASTER_REFERENCE.md' | 'GUIDE_ROMAN_URDU.md'>('MASTER_REFERENCE.md');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<HealthCheckInfo | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/docs/${docKey}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setContent(data.content ?? '');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [docKey]);

  const runCheck = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/health-check');
      const data = (await res.json()) as HealthCheckInfo;
      setHealth(data);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void runCheck();
  }, []);

  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="max-w-[1040px] mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap border-b border-[#333A42] pb-5">
          <div>
            <h1 className="font-display text-[26px] font-bold tracking-tight text-white">
              Workspace Documentation
            </h1>
            <p className="text-[14px] text-[#AAB5BF] mt-1">
              Architecture blueprint, AI prompt contract, and step-by-step Roman Urdu guide.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#1C2025] border border-[#333A42] rounded-lg">
            <button
              type="button"
              onClick={() => setDocKey('MASTER_REFERENCE.md')}
              className={`px-3.5 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                docKey === 'MASTER_REFERENCE.md'
                  ? 'bg-[#2A3137] text-white'
                  : 'text-[#AAB5BF] hover:text-white'
              }`}
            >
              Master Reference
            </button>
            <button
              type="button"
              onClick={() => setDocKey('GUIDE_ROMAN_URDU.md')}
              className={`px-3.5 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                docKey === 'GUIDE_ROMAN_URDU.md'
                  ? 'bg-[#2A3137] text-white'
                  : 'text-[#AAB5BF] hover:text-white'
              }`}
            >
              Roman Urdu Guide
            </button>
          </div>
        </div>

        {/* Live Environment Diagnostic */}
        <section className="bg-[#1C2025] border border-[#333A42] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-[13px] font-semibold text-white">Rendering Environment Check</div>
            {health ? (
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[#D4DAE1]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                  Node {health.nodeVersion}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {health.ffmpegAvailable ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[#F87171]" />
                  )}
                  FFmpeg {health.ffmpegAvailable ? 'Ready' : 'Missing'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {health.ffprobeAvailable ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[#F87171]" />
                  )}
                  FFprobe {health.ffprobeAvailable ? 'Ready' : 'Missing'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {health.outputDirWritable ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[#F87171]" />
                  )}
                  output/ {health.outputDirWritable ? 'Writable' : 'Read-only'}
                </span>
              </div>
            ) : (
              <div className="text-[12px] text-[#9DA7B3]">Checking tools…</div>
            )}
          </div>
          <button
            type="button"
            onClick={runCheck}
            disabled={checking}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#3B444D] hover:bg-[#26312F] text-[12px] text-[#D4DAE1] shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            Recheck
          </button>
        </section>

        {/* Document body */}
        <article className="bg-[#1C2025] border border-[#333A42] rounded-lg p-6 overflow-x-auto">
          {loading ? (
            <p className="text-[13px] text-[#AAB5BF]">Loading documentation…</p>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-[14px] leading-[1.7] text-[#E4E8ED]">
              {content}
            </pre>
          )}
        </article>
      </div>
    </div>
  );
}
