import { FolderPlus, Play, Code2, Layers, Music, Image } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  formatBytes,
  type AssetFileInfo,
  type ProjectSummary,
  type TemplateInfo,
} from '../types';

interface ProjectsViewProps {
  mode: 'all' | 'new' | 'recent';
  projects: ProjectSummary[];
  templates: TemplateInfo[];
  assets: { audio: AssetFileInfo[]; images: AssetFileInfo[] };
  activeSlug: string;
  onSelectProject: (slug: string, tab: 'preview' | 'code') => void;
  onCreateProject: (name: string, title: string, template: string) => Promise<void>;
}

export function ProjectsView({
  mode,
  projects,
  templates,
  assets,
  activeSlug,
  onSelectProject,
  onCreateProject,
}: ProjectsViewProps) {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [template, setTemplate] = useState('explainer');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const filtered = [...projects].sort((a,b) => mode === 'recent' ? b.updatedAt.localeCompare(a.updatedAt) : 0).filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.id.toLowerCase().includes(q) ||
      p.title.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleaned = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!cleaned) {
      setFormError('Enter a project folder name (e.g. my-promo-video).');
      return;
    }
    setCreating(true);
    try {
      await onCreateProject(cleaned, title.trim() || cleaned, template);
      setName('');
      setTitle('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="max-w-[1160px] mx-auto space-y-10">
        {/* Header + New Project form */}
        <section hidden={mode === 'recent'} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-b border-[#333A42] pb-10" style={mode === 'recent' ? {display:'none'} : undefined}>
          <div className="lg:col-span-5">
            <h1 className="font-display text-[26px] font-bold tracking-tight text-white mb-2">
              {mode === 'new' ? 'New Projects' : 'Video Projects'}
            </h1>
            <p className="text-[14px] text-[#AAB5BF] leading-relaxed">
              Every video lives in its own isolated folder under <code className="font-mono text-[#D4DAE1]">projects/</code> while sharing the same reusable engine, templates, and assets.
            </p>
          </div>

          <form
            onSubmit={handleCreate}
            className="studio-neon-panel lg:col-span-7 bg-[#1C2025] border border-[#333A42] rounded-lg p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
              <FolderPlus className="w-4 h-4 text-[#5EEAD4]" />
              Create New Project from Template
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="new-project-slug" className="block text-[12px] text-[#AAB5BF] mb-1">
                  Folder name
                </label>
                <input
                  id="new-project-slug"
                  type="text"
                  placeholder="my-promo-video"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#121417] border border-[#3B444D] rounded-md px-3 py-2 text-[13px] text-white placeholder:text-[#818B96] font-mono"
                />
              </div>
              <div>
                <label htmlFor="new-project-title" className="block text-[12px] text-[#AAB5BF] mb-1">
                  Video title
                </label>
                <input
                  id="new-project-title"
                  type="text"
                  placeholder="Product Launch Teaser"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#121417] border border-[#3B444D] rounded-md px-3 py-2 text-[13px] text-white placeholder:text-[#818B96]"
                />
              </div>
              <div>
                <label htmlFor="new-project-template" className="block text-[12px] text-[#AAB5BF] mb-1">
                  Template
                </label>
                <select
                  id="new-project-template"
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="w-full bg-[#121417] border border-[#3B444D] rounded-md px-3 py-2 text-[13px] text-white cursor-pointer"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} ({t.aspectRatio})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {formError && <p className="text-[12px] text-[#FECACA]">{formError}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-md studio-neon-primary bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#08201C] text-[13px] font-semibold disabled:opacity-50 transition-colors cursor-pointer"
              >
                {creating ? 'Creating…' : 'Create Project'}
              </button>
            </div>
          </form>
        </section>

        {/* Project list */}
        <section hidden={mode === 'new'} className="space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="font-display text-[17px] font-semibold text-white">
              {mode === 'recent' ? 'Recent Projects' : 'Active Workspace Projects'} ({projects.length})
            </h2>
            <input
              type="search"
              placeholder="Filter projects…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-[#1C2025] border border-[#333A42] rounded-md px-3 py-1.5 text-[13px] text-white placeholder:text-[#818B96] w-64"
            />
          </div>

          <div className="border border-[#333A42] rounded-lg overflow-hidden divide-y divide-[#333A42] bg-[#1C2025]">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[#9DA7B3]">
                No projects match your filter.
              </div>
            ) : (
              filtered.map((p) => {
                const isActive = p.id === activeSlug;
                return (
                  <div
                    key={p.id}
                    className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      isActive ? 'bg-[#24292E]' : 'hover:bg-[#1F2328]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] text-[#9DA7B3] mb-1">
                        {p.category} · {p.aspectRatio} · {p.width}×{p.height} · {p.fps} fps · {p.durationSeconds}s
                      </div>
                      <h3 className="font-display text-[16px] font-semibold text-white truncate">
                        {p.title}
                      </h3>
                      <p className="text-[13px] text-[#AAB5BF] mt-0.5 line-clamp-1">
                        {p.error ? p.error : p.description}
                      </p>
                      <div className="text-[12px] text-[#9DA7B3] mt-1.5 font-mono">
                        projects/{p.id}/ · {p.sceneCount} scenes · {p.subtitleCount} subtitles
                        {p.latestOutput ? ` · exported ${formatBytes(p.latestOutput.sizeBytes)}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectProject(p.id, 'preview')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#262D33] hover:bg-[#39434B] text-white text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(p.id, 'code')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#3B444D] hover:bg-[#262C32] text-[#D4DAE1] text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        Code
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Templates & Reusable Assets */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 border-t border-[#333A42] pt-8">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-white mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#5EEAD4]" />
              Starter Templates
            </h2>
            <div className="border border-[#333A42] rounded-lg divide-y divide-[#333A42] bg-[#1C2025]">
              {templates.map((t) => (
                <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-white">{t.title}</div>
                    <div className="text-[12px] text-[#AAB5BF] mt-0.5">{t.description}</div>
                    <div className="text-[11px] font-mono text-[#9DA7B3] mt-1">
                      templates/{t.id}/ · {t.aspectRatio} · {t.durationSeconds}s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTemplate(t.id)}
                    className="px-3 py-1.5 rounded-md border border-[#3B444D] text-[12px] text-[#D4DAE1] hover:bg-[#26312F] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Use
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-display text-[16px] font-semibold text-white mb-3">
              Reusable Assets Library
            </h2>
            <div className="border border-[#333A42] rounded-lg divide-y divide-[#333A42] bg-[#1C2025]">
              <div className="p-4">
                <div className="flex items-center gap-2 text-[13px] font-medium text-white mb-1">
                  <Music className="w-3.5 h-3.5 text-[#5EEAD4]" />
                  assets/audio/
                </div>
                {assets.audio.length === 0 ? (
                  <p className="text-[12px] text-[#9DA7B3]">
                    Drop custom .mp3 or .wav voiceover/music tracks here. Built-in procedural audio runs automatically when empty.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[12px] font-mono text-[#D4DAE1]">
                    {assets.audio.map((f) => (
                      <li key={f.filename}>
                        {f.filename} · {formatBytes(f.sizeBytes)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2 text-[13px] font-medium text-white mb-1">
                  <Image className="w-3.5 h-3.5 text-[#5EEAD4]" />
                  assets/images/
                </div>
                {assets.images.length === 0 ? (
                  <p className="text-[12px] text-[#9DA7B3]">
                    Drop shared .png, .jpg, or .webp logos and backgrounds here for reuse across projects.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[12px] font-mono text-[#D4DAE1]">
                    {assets.images.map((f) => (
                      <li key={f.filename}>
                        {f.filename} · {formatBytes(f.sizeBytes)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
