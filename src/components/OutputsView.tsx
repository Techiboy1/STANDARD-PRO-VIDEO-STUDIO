import { Download, Film, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatBytes, type OutputFileInfo } from '../types';

interface OutputsViewProps {
  outputs: OutputFileInfo[];
  onRefresh: () => Promise<void>;
  onOpenRender: () => void;
}

export function OutputsView({ outputs, onRefresh, onOpenRender }: OutputsViewProps) {
  const [selected, setSelected] = useState<string>(outputs[0]?.filename ?? '');
  const [deleting, setDeleting] = useState<string | null>(null);

  const activeFile = outputs.find((o) => o.filename === selected) ?? outputs[0] ?? null;

  const handleDelete = async (filename: string) => {
    setDeleting(filename);
    try {
      await fetch(`/api/outputs/${encodeURIComponent(filename)}`, { method: 'DELETE', headers: { 'X-Standard-Pro-Studio': '1' } });
      await onRefresh();
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="max-w-[1160px] mx-auto space-y-6">
        <div className="flex items-end justify-between gap-4 flex-wrap border-b border-[#333A42] pb-6">
          <div>
            <h1 className="font-display text-[26px] font-bold tracking-tight text-white">
              Exported MP4 Output Folder
            </h1>
            <p className="text-[14px] text-[#AAB5BF] mt-1">
              Every verified video render is saved inside <code className="font-mono text-[#D4DAE1]">output/</code> for instant playback and download.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRender}
            className="px-4 py-2 rounded-md studio-neon-primary bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#08201C] text-[13px] font-semibold transition-colors cursor-pointer"
          >
            Render New MP4
          </button>
        </div>

        {outputs.length === 0 ? (
          <div className="border border-[#333A42] rounded-lg bg-[#1C2025] p-12 text-center">
            <Film className="w-8 h-8 text-[#818B96] mx-auto mb-3" />
            <p className="font-display text-[16px] font-semibold text-white mb-1">
              No MP4 files exported yet
            </p>
            <p className="text-[13px] text-[#AAB5BF] mb-5">
              Click Render MP4 to export your active project directly into <code className="font-mono">output/</code>.
            </p>
            <button
              type="button"
              onClick={onOpenRender}
              className="px-4 py-2 rounded-md studio-neon-primary bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#08201C] text-[13px] font-semibold cursor-pointer"
            >
              Export First MP4
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Video Player */}
            <div className="lg:col-span-7 bg-[#1C2025] border border-[#333A42] rounded-lg overflow-hidden">
              {activeFile && (
                <>
                  <div className="bg-black flex items-center justify-center max-h-[460px]">
                    <video
                      key={activeFile.url}
                      src={activeFile.url}
                      controls
                      className="w-full max-h-[460px]"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-4 flex-wrap border-t border-[#333A42]">
                    <div className="min-w-0">
                      <div className="font-mono text-[13px] font-medium text-white truncate">
                        output/{activeFile.filename}
                      </div>
                      <div className="text-[12px] text-[#9DA7B3] font-mono tabular-nums mt-0.5">
                        {formatBytes(activeFile.sizeBytes)} · {new Date(activeFile.updatedAt).toLocaleString()}
                      </div>
                    </div>
                    <a
                      href={`${activeFile.url}?download=1`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#2A3137] hover:bg-[#333C44] text-white text-[12px] font-medium whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download MP4
                    </a>
                  </div>
                </>
              )}
            </div>

            {/* File List */}
            <div className="lg:col-span-5 border border-[#333A42] rounded-lg bg-[#1C2025] divide-y divide-[#333A42] overflow-hidden">
              {outputs.map((file) => {
                const isSelected = activeFile?.filename === file.filename;
                return (
                  <div
                    key={file.filename}
                    className={`p-4 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#20302F]' : 'hover:bg-[#1F2328]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelected(file.filename)}
                      className="min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <div className="font-mono text-[12px] font-medium text-white truncate">
                        {file.filename}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#9DA7B3] mt-0.5">
                        {formatBytes(file.sizeBytes)} · {new Date(file.updatedAt).toLocaleDateString()}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={`${file.url}?download=1`}
                        aria-label={`Download ${file.filename}`}
                        className="p-2 rounded-md text-[#AAB5BF] hover:text-white hover:bg-[#262D33]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDelete(file.filename)}
                        disabled={deleting === file.filename}
                        aria-label={`Delete ${file.filename}`}
                        className="p-2 rounded-md text-[#AAB5BF] hover:text-[#FECACA] hover:bg-[#F87171]/15 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
