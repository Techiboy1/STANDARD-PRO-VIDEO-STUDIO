import { useCallback, useEffect, useRef, useState } from 'react';
import { CodeWorkspace } from './components/CodeWorkspace';
import { GuidedProjectsView } from './components/GuidedProjectsView';
import { PreviewStage } from './components/PreviewStage';
import { RenderModal } from './components/RenderModal';
import { StudioHeader } from './components/StudioHeader';
import { UpdatesView } from './components/UpdatesView';
import type { VideoSettings } from '../studio/project-settings';
import type { CompiledProjectModule, ProjectSummary, StudioModule, StudioTab } from './types';

export default function App(){
 const [theme,setTheme]=useState<'light'|'dark'>(()=>{try{return localStorage.getItem('standard-pro-studio-theme')==='light'?'light':'dark';}catch{return 'dark';}});
 useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.classList.toggle('dark',theme==='dark');try{localStorage.setItem('standard-pro-studio-theme',theme);}catch{}},[theme]);
 const [activeTab,setActiveTab]=useState<StudioTab>('projects');
 const [activeModule,setActiveModule]=useState<StudioModule>('new');
 const [projects,setProjects]=useState<ProjectSummary[]>([]);
 const [activeSlug,setActiveSlug]=useState('');
 const [compiled,setCompiled]=useState<CompiledProjectModule|null>(null);
 const [loadingProject,setLoadingProject]=useState(false),[projectError,setProjectError]=useState<string|null>(null);
 const [renderOpen,setRenderOpen]=useState(false),[listError,setListError]=useState('');
 const sequence=useRef(0);
 const refresh=useCallback(async()=>{try{const r=await fetch('/api/projects');const d=await r.json();if(!r.ok)throw new Error(d.error);setProjects(d.projects??[]);setListError('');}catch(e){setListError(e instanceof Error?e.message:'Unable to load projects');}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 const selectModule=(module:StudioModule)=>{setActiveModule(module);setActiveTab(module==='updates'?'updates':'projects');if(module==='recent')void refresh();};
 const loadBundle=useCallback(async(slug:string)=>{
  const seq=++sequence.current;setCompiled(null);setLoadingProject(true);setProjectError(null);let blob:string|null=null;
  try{
   const r=await fetch('/api/projects/'+encodeURIComponent(slug)+'/bundle',{cache:'no-store'});
   if(!r.ok){const d=await r.json();throw new Error(d.error||'Code approval needed');}
   blob=URL.createObjectURL(new Blob([await r.text()],{type:'application/javascript'}));
   const mod=await import(/* @vite-ignore */ blob) as CompiledProjectModule;
   if(seq!==sequence.current)return false;
   setCompiled(mod);return true;
  }catch(e){if(seq===sequence.current)setProjectError(e instanceof Error?e.message:'Unable to open the editor.');return false;}
  finally{if(blob)URL.revokeObjectURL(blob);if(seq===sequence.current)setLoadingProject(false);}
 },[]);
 const create=async(settings:VideoSettings)=>{
  const r=await fetch('/api/guided-projects',{method:'POST',headers:{'Content-Type':'application/json','X-Standard-Pro-Studio':'1'},body:JSON.stringify(settings)});
  const d=await r.json();if(!r.ok)throw new Error(d.error);
  setActiveSlug(d.id);setCompiled(null);setActiveTab('code');await refresh();
 };
 const open=(slug:string,tab:'code'|'preview')=>{setActiveSlug(slug);setActiveTab(tab);if(tab==='preview')void loadBundle(slug);};
 const make=async()=>{if(await loadBundle(activeSlug))setActiveTab('preview');else throw new Error('Project saved. Editor could not open approved code; review errors in the project.');};
 const active=projects.find(p=>p.id===activeSlug);
 return <div className="h-screen w-full flex flex-col bg-[#121417] text-[#F1F5F9] overflow-hidden">
  <StudioHeader activeModule={activeModule} theme={theme} onToggleTheme={()=>setTheme(t=>t==='dark'?'light':'dark')} onSelectTab={()=>selectModule('new')} onSelectModule={selectModule}/>
  {listError&&<div className="px-6 py-2 text-sm text-[#FECACA]">{listError}</div>}
  {activeTab==='projects'&&<GuidedProjectsView key={activeModule} mode={activeModule==='recent'?'saved':'new'} projects={projects} onCreate={create} onOpen={open}/>}
  {activeTab==='code'&&<CodeWorkspace key={activeSlug} activeSlug={activeSlug} onSaved={refresh} onMake={make}/>}
  {activeTab==='preview'&&<PreviewStage key={activeSlug} project={compiled} projects={projects} activeSlug={activeSlug}
    loading={loadingProject} error={projectError} latestOutput={active?.latestOutput} onDownload={()=>selectModule('recent')}
    onSelectProject={slug=>open(slug,'preview')} onOpenCode={()=>setActiveTab('code')} onOpenRender={()=>setRenderOpen(true)}/>}
  {activeTab==='updates'&&<UpdatesView/>}
  <footer className="h-8 shrink-0 border-t border-[#333A42] bg-[#171A1E] flex items-center justify-center text-[11px] tracking-wide text-[#AAB5BF]">
   Registered Trade Mark · Standard Pro © 2026 · All rights reserved.
  </footer>
  <RenderModal open={renderOpen} slug={activeSlug} projectTitle={compiled?.config.title??active?.title??activeSlug} defaultFps={compiled?.config.fps??active?.fps??24}
   onClose={()=>setRenderOpen(false)} onComplete={refresh} onDownloaded={()=>{setRenderOpen(false);selectModule('recent');}}/>
 </div>;
}
