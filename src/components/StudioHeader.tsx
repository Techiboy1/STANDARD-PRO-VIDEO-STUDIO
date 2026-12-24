import type { StudioTab, StudioModule } from '../types';

interface StudioHeaderProps {
  activeModule: StudioModule;
  onSelectTab: (tab: StudioTab) => void;
  onSelectModule: (module: StudioModule) => void;
}

export function StudioHeader({ activeModule, onSelectTab, onSelectModule }: StudioHeaderProps) {
  return (
    <header className="h-12 shrink-0 bg-[#047857] border-b border-[#065F46] px-6 flex items-center justify-between gap-4 text-white">
      <div className="flex items-center gap-4 shrink-0">
        <span className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-wide">
          <img src="/studio-mark.svg" alt="" aria-hidden="true" className="h-8 w-8 shrink-0" />Video Studio
        </span>
        <label className="sr-only" htmlFor="studio-module">Modules</label>
        <select id="studio-module" value={activeModule} aria-label="Select module"
          onChange={event => { const module = event.target.value as StudioModule; if (module) onSelectModule(module); }}
          className="bg-[#065F46] border border-emerald-300/40 rounded-md px-3 py-1.5 text-[13px] font-semibold text-white cursor-pointer focus-visible:ring-2 focus-visible:ring-white">

          <option value="new">New Projects</option>
          <option value="recent">Saved Projects</option>
          <option value="updates">Updates</option>
        </select>
      </div>
      <button type="button" onClick={() => onSelectTab('projects')}
        className="font-display text-[16px] font-bold tracking-tight whitespace-nowrap cursor-pointer focus-visible:ring-2 focus-visible:ring-white">
        Standard Pro <span className="font-normal text-emerald-100">by Techi</span>
      </button>
    </header>
  );
}
