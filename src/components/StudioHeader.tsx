import { Sun, Moon, ChevronLeft, ChevronRight } from 'lucide-react';
import type { StudioTab, StudioModule } from '../types';

interface StudioHeaderProps {
  activeModule: StudioModule;
  updateAvailable?:boolean;
  theme: 'light'|'dark';
  onToggleTheme: () => void;
  onSelectTab: (tab: StudioTab) => void;
  canBack:boolean;canForward:boolean;navigationLocked:boolean;onBack:()=>void;onForward:()=>void;
  onSelectModule: (module: StudioModule) => void;
}

export function StudioHeader({ activeModule, updateAvailable=false, theme, onToggleTheme, onSelectTab, onSelectModule, canBack, canForward, navigationLocked, onBack, onForward }: StudioHeaderProps) {
  return (
    <header className="h-12 shrink-0 studio-neon-topbar px-6 flex items-center justify-between gap-4 text-white">
      <div className="flex items-center gap-4 shrink-0">
        <span className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-wide">
          <img src="/studio-mark.svg" alt="" aria-hidden="true" className="h-8 w-8 shrink-0" />Video Studio
        </span>
        <label className="sr-only" htmlFor="studio-module">Modules</label>
        <div className="relative">
        <select id="studio-module" value={activeModule} disabled={navigationLocked} aria-label="Select module"
          onChange={event => { const module = event.target.value as StudioModule; if (module) onSelectModule(module); }}
          className="studio-header-control border rounded-md px-3 py-1.5 text-[13px] font-semibold text-white cursor-pointer focus-visible:ring-2 focus-visible:ring-white">

          <option value="new">New Projects</option>
          <option value="recent">Saved Projects</option>
          <option value="updates">Updates & User Guide</option>
        </select>
        {updateAvailable&&<button type="button" aria-label="New Studio update available" title="New update available: open Updates & User Guide" onClick={()=>onSelectModule('updates')} disabled={navigationLocked} className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-red-500 ring-2 ring-[#171438] cursor-pointer disabled:cursor-not-allowed"/>}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" title="Back" aria-label="Back" disabled={!canBack||navigationLocked} onClick={onBack} className="p-1.5 rounded-md border studio-header-control disabled:opacity-35 disabled:cursor-not-allowed"><ChevronLeft size={19}/></button>
          <button type="button" title="Forward" aria-label="Forward" disabled={!canForward||navigationLocked} onClick={onForward} className="p-1.5 rounded-md border studio-header-control disabled:opacity-35 disabled:cursor-not-allowed"><ChevronRight size={19}/></button>
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
      <button type="button" onClick={onToggleTheme} aria-label={theme==='dark'?'Switch to light mode':'Switch to dark mode'}
        className="inline-flex items-center gap-1.5 border studio-header-control px-2.5 py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer">
        {theme==='dark'?<Sun size={15}/>:<Moon size={15}/>} {theme==='dark'?'Light':'Dark'}
      </button>
      <button type="button" disabled={navigationLocked} onClick={() => onSelectTab('projects')}
        className="font-display text-[16px] font-bold tracking-tight whitespace-nowrap cursor-pointer focus-visible:ring-2 focus-visible:ring-white">
        Standard Pro <span className="font-normal studio-header-byline">by Techi</span>
      </button>
      </div>
    </header>
  );
}
