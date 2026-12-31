import { useCallback, useEffect, useRef, useState } from 'react';
import {decodeLipSync} from '../studio/lip-sync';
import {fetchReferenceGallery,fetchSharedImages} from './reference-gallery';
import {startProtectedPreview,type PreviewCode} from './protected-preview';
import { CodeWorkspace } from './components/CodeWorkspace'; import {validateProjectBundle} from '../studio/schema';
import { GuidedProjectsView } from './components/GuidedProjectsView';
import { PreviewStage } from './components/PreviewStage';
import { RenderModal } from './components/RenderModal';
import { StudioHeader } from './components/StudioHeader';
import { UpdatesView } from './components/UpdatesView';
import {useUpdateStatus} from './update-status';
import type { StarterSettings } from './components/GuidedProjectsView';
import type { CompiledProjectModule, ProjectSummary, StudioModule } from './types';
import {initialHistory,goTo,stepHistory,forgetProject,type Screen} from './navigation';

export default function App(){
 const updates=useUpdateStatus();
 const [theme,setTheme]=useState<'light'|'dark'>(()=>{try{return localStorage.getItem('standard-pro-studio-theme')==='light'?'light':'dark';}catch{return 'dark';}});
 useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.classList.toggle('dark',theme==='dark');try{localStorage.setItem('standard-pro-studio-theme',theme);}catch{}},[theme]);
 const [history,setHistory]=useState(initialHistory);
 const {module:activeModule,tab:activeTab,slug:activeSlug}=history.entries[history.index];
 const [navState,setNavState]=useState({busy:false,dirty:false});
 const [updateBusy,setUpdateBusy]=useState(false);
 const [deleting,setDeleting]=useState(false); const [savingDraft,setSavingDraft]=useState(false);
 const onNavigationState=useCallback((busy:boolean,dirty:boolean)=>setNavState({busy,dirty}),[]);

 const [projects,setProjects]=useState<ProjectSummary[]>([]);

 const [compiled,setCompiled]=useState<CompiledProjectModule|null>(null);
 useEffect(()=>()=>{compiled?.dispose?.();compiled?.referenceImages?.forEach(b=>b?.close());},[compiled]);
 const [loadingProject,setLoadingProject]=useState(false),[projectError,setProjectError]=useState<string|null>(null);
 const [renderOpen,setRenderOpen]=useState(false),[listError,setListError]=useState('');
 const sequence=useRef(0);
 const refresh=useCallback(async()=>{try{const r=await fetch('/api/projects');const d=await r.json();if(!r.ok)throw new Error(d.error);setProjects(d.projects??[]);setListError('');}catch(e){setListError(e instanceof Error?e.message:'Unable to load projects');}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 const locked=navState.busy||renderOpen||deleting||savingDraft||updateBusy;
 const canNavigate=()=>!locked&&(!navState.dirty||window.confirm('Unsaved code changes will be lost. Leave this screen?'));
 const navigate=(screen:Screen)=>{if(canNavigate())setHistory(h=>goTo(h,screen));};
 const selectModule=(module:StudioModule)=>{navigate({module,tab:module==='updates'?'updates':'projects',slug:''});if(module!=='updates')void refresh();};
 const step=(delta:-1|1)=>{if(canNavigate())setHistory(h=>stepHistory(h,delta));};
 const loadBundle=useCallback(async(slug:string)=>{
  const seq=++sequence.current;setCompiled(null);setLoadingProject(true);setProjectError(null);let pendingPreview:CompiledProjectModule|null=null;
  try{
   const r=await fetch('/api/projects/'+encodeURIComponent(slug)+'/preview-code',{cache:'no-store'});
   const data=await r.json();if(!r.ok)throw new Error(data.error||'Protected preview could not be prepared.');
   const [references,shared]=await Promise.all([fetchReferenceGallery(slug),fetchSharedImages(slug)]);if(seq!==sequence.current)return false;
   const mod=await startProtectedPreview(data as PreviewCode,references,message=>{if(seq===sequence.current)setProjectError(message)},shared);pendingPreview=mod;
   if(seq!==sequence.current)return false;
   const verified=await fetch('/api/projects/'+encodeURIComponent(slug)+'/preview-metadata',{method:'POST',headers:{'Content-Type':'application/json','X-Standard-Pro-Studio':'1'},body:JSON.stringify({digest:data.digest,assetDigest:data.assetDigest,config:mod.config,cues:mod.subtitles,scenes:mod.scenes.map(({render,...s})=>s)})});
   if(!verified.ok){const msg=await verified.json();throw Error(msg.error||'Code changed; reopen preview.');}
   if(seq!==sequence.current)return false;
   {
    const result=await fetch('/api/audio-mix',{method:'POST',headers:{'Content-Type':'application/json','X-Standard-Pro-Studio':'1'},body:JSON.stringify({config:mod.config,cues:mod.subtitles})});
    const voice=await result.json();if(!result.ok)throw new Error(voice.error||'Voice generation failed.');
    mod.previewAudioFile=voice.filename;
    if(voice.lipSync){mod.lipSync=decodeLipSync(voice.lipSync,mod.config.durationSeconds);mod.setLipSync?.(mod.lipSync);}
   }
   if(seq!==sequence.current)return false;
   setCompiled(mod);pendingPreview=null;return true;
  }catch(e){if(seq===sequence.current)setProjectError(e instanceof Error?e.message:'Unable to open the editor.');return false;}
  finally{pendingPreview?.dispose?.();if(seq===sequence.current)setLoadingProject(false);}
 },[]);
 useEffect(()=>{if(activeTab==='preview'&&activeSlug)void loadBundle(activeSlug);else{sequence.current++;setCompiled(null);setLoadingProject(false);}},[activeTab,activeSlug,loadBundle]);
 const remove=async(slug:string)=>{
  setDeleting(true);
  try{const r=await fetch('/api/projects/'+encodeURIComponent(slug),{method:'DELETE',headers:{'Content-Type':'application/json','X-Standard-Pro-Studio':'1'},body:JSON.stringify({confirm:slug})});
   const d=await r.json();if(!r.ok)throw new Error(d.error);
   setHistory(h=>forgetProject(h,slug));setProjects(p=>p.filter(x=>x.id!==slug));await refresh();
  }finally{setDeleting(false);}
 };
 const create=async(settings:StarterSettings)=>{
  const r=await fetch('/api/guided-projects',{method:'POST',headers:{'Content-Type':'application/json','X-Standard-Pro-Studio':'1'},body:JSON.stringify(settings)});
  const d=await r.json();if(!r.ok)throw new Error(d.error);
  setHistory(h=>goTo(h,{module:'new',tab:'code',slug:d.id}));await refresh();
 };
 const open=(slug:string,tab:'code'|'preview')=>navigate({module:activeModule,tab,slug});
 const make=async()=>{setHistory(h=>goTo(h,{module:activeModule,tab:'preview',slug:activeSlug}));};
 const saveAsDraft=async()=>{
  if(!activeSlug||locked||loadingProject)return;
  setSavingDraft(true);
  try{
   const r=await fetch('/api/projects/'+encodeURIComponent(activeSlug)+'/draft',{method:'POST',headers:{'Content-Type':'application/json','X-Standard-Pro-Studio':'1'},body:'{}'});
   const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not save draft.');
   await refresh();
   setHistory(h=>goTo(h,{module:'new',tab:'projects',slug:''}));
  }catch(e){setListError(e instanceof Error?e.message:'Could not save draft.');}
  finally{setSavingDraft(false);}
 };
 const active=projects.find(p=>p.id===activeSlug);
 return <div className="h-screen w-full flex flex-col bg-[#121417] text-[#F1F5F9] overflow-hidden">
  <StudioHeader updateAvailable={updates.info?.available===true} activeModule={activeModule} canBack={history.index>0} canForward={history.index<history.entries.length-1} navigationLocked={locked} onBack={()=>step(-1)} onForward={()=>step(1)} theme={theme} onToggleTheme={()=>setTheme(t=>t==='dark'?'light':'dark')} onSelectTab={()=>selectModule('new')} onSelectModule={selectModule}/>
  {listError&&<div className="px-6 py-2 text-sm text-[#FECACA]">{listError}</div>}
  {activeTab==='projects'&&<GuidedProjectsView key={activeModule} mode={activeModule==='recent'?'saved':'new'} projects={projects} onCreate={create} onOpen={open} onDelete={remove}/>}
  {activeTab==='code'&&<CodeWorkspace key={activeSlug} activeSlug={activeSlug} onSaved={refresh} onMake={make} onNavigationState={onNavigationState}/>}
  {activeTab==='preview'&&<PreviewStage key={activeSlug} project={compiled} projects={projects} activeSlug={activeSlug}
    loading={loadingProject} error={projectError} latestOutput={active?.latestOutput} onDownload={()=>selectModule('recent')}
    onSelectProject={slug=>open(slug,'preview')} onOpenCode={()=>open(activeSlug,'code')} onOpenRender={()=>{if(!locked)setRenderOpen(true);}} onSaveDraft={()=>void saveAsDraft()} savingDraft={savingDraft}/>}
  {activeTab==='updates'&&<UpdatesView updates={updates} onBusy={setUpdateBusy}/>}
  <footer className="h-8 shrink-0 border-t border-[#333A42] bg-[#171A1E] flex items-center justify-center text-[11px] tracking-wide text-[#AAB5BF]">
   Registered Trade Mark · Standard Pro © 2026 · All rights reserved.
  </footer>
  <RenderModal open={renderOpen} slug={activeSlug} projectTitle={compiled?.config.title??active?.title??activeSlug} defaultFps={compiled?.config.fps??active?.fps??24} defaultWidth={compiled?.config.width??0} defaultHeight={compiled?.config.height??0} defaultDuration={compiled?.config.durationSeconds??0} defaultPreset={compiled?.config.renderPreset??'balanced'} previewDigest={compiled?.previewDigest} previewAssetDigest={compiled?.previewAssetDigest} exportTrusted={compiled?.exportTrusted===true}
   onClose={()=>setRenderOpen(false)} onComplete={refresh} onDownloaded={()=>{setRenderOpen(false);setHistory(h=>goTo(h,{module:'recent',tab:'projects',slug:''}));void refresh();}}/>
 </div>;
}
