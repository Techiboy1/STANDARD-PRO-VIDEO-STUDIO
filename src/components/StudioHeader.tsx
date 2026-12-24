import { Sun, Moon } from 'lucide-react';
import type { StudioTab, StudioModule } from '../types';

interface StudioHeaderProps {
  activeModule: StudioModule;
  theme: 'light'|'dark';
  onToggleTheme: () => void;
  onSelectTab: (tab: StudioTab) => void;
  onSelectModule: (module: StudioModule) => void;
}

export function StudioHeader({ activeModule, theme, onToggleTheme, onSelectTab, onSelectModule }: StudioHeaderProps) {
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
          <option value="updates">Updates & User Guide</option>
        </select>
      </div>
      <div className="flex items-center gap-3 shrink-0">
      <button type="button" onClick={onToggleTheme} aria-label={theme==='dark'?'Switch to light mode':'Switch to dark mode'}
        className="inline-flex items-center gap-1.5 border border-emerald-200/40 bg-[#065F46] px-2.5 py-1.5 rounded-md text-xs font-semibold text-white hover:bg-[#064E3B] cursor-pointer">
        {theme==='dark'?<Sun size={15}/>:<Moon size={15}/>} {theme==='dark'?'Light':'Dark'}
      </button>
      <button type="button" onClick={() => onSelectTab('projects')}
        className="font-display text-[16px] font-bold tracking-tight whitespace-nowrap cursor-pointer focus-visible:ring-2 focus-visible:ring-white">
        Standard Pro <span className="font-normal text-emerald-100">by Techi</span>
      </button>
      </div>
    </header>
  );
}
