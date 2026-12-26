import { useState } from 'react';
import {CoderBriefButton} from './CoderBriefButton';
import { Plus, Film, Code2, Download, Play, X, Trash2 } from 'lucide-react';
import type { VideoSettings } from '../../studio/project-settings';
import type { ProjectSummary } from '../types';

interface Props {
  mode: 'new'|'saved';
  projects: ProjectSummary[];
  onCreate: (settings:StarterSettings)=>Promise<void>;
  onDelete:(slug:string)=>Promise<void>;
  onOpen: (slug:string,tab:'code'|'preview')=>void;
}
export type StarterSettings=Pick<VideoSettings,'title'|'fps'>; const defaults:StarterSettings={title:'',fps:24};
const field='w-full rounded-md border border-[#3B444D] bg-[#121417] px-3 py-2 text-sm text-[#F1F5F9]';
export function NewProjectFields({settings,onChange}:{settings:StarterSettings;onChange:<K extends keyof StarterSettings>(key:K,value:StarterSettings[K])=>void}){
 return <>
   <label className="block text-sm">Video Title<input required maxLength={120} autoFocus className={field+' mt-1'} placeholder="My video" value={settings.title} onChange={e=>onChange('title',e.target.value)}/></label>
   <label className="block text-sm">FPS (Frame rate)<select className={field+' mt-1'} value={settings.fps} onChange={e=>onChange('fps',Number(e.target.value))}>{[24,25,30,50,60].map(x=><option key={x} value={x}>{x} FPS</option>)}</select></label>
   <div className="rounded-lg border border-[#333A42] bg-[#121417] px-4 py-3 text-sm space-y-1 text-[#AAB5BF]">
     <p className="font-semibold text-[#F1F5F9]">Frames per second (FPS)</p>
     <p>24 FPS - Cinematic / cartoons</p>
     <p>25 FPS - Standard broadcast</p>
     <p>30 FPS - Smooth everyday video</p>
     <p>50 FPS - Smooth motion / sports</p>
     <p>60 FPS - Very smooth motion; slower rendering</p>
   </div>
   <p className="text-xs text-[#AAB5BF]">Duration, animation style, resolution and aspect ratio come from your AI video code.</p>
 </>;
}
export function GuidedProjectsView({mode,projects,onCreate,onOpen,onDelete}:Props){
 const [open,setOpen]=useState(false),[settings,setSettings]=useState<StarterSettings>(defaults),[busy,setBusy]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState('');
 const [deleting,setDeleting]=useState<string|null>(null),[deleteError,setDeleteError]=useState('');
 const remove=async(p:ProjectSummary)=>{
  if(!window.confirm('Delete "'+p.title+'"? It will be removed from your project list. A recovery copy and exported MP4 files will be kept.'))return;
  setDeleting(p.id);setDeleteError('');
  try{await onDelete(p.id);}catch(e){setDeleteError(e instanceof Error?e.message:'Could not delete project.');}finally{setDeleting(null);}
 };
 const needsExport=(p:ProjectSummary)=>!p.latestOutput||Date.parse(p.updatedAt)>Date.parse(p.latestOutput.updatedAt);
 const moduleProjects=projects.filter(p=>mode==='new'?needsExport(p):!needsExport(p));
 const visibleProjects=moduleProjects.filter(p=>[p.title,p.id,p.category].join(' ').toLowerCase().includes(search.trim().toLowerCase()));

 const change=<K extends keyof StarterSettings>(key:K,value:StarterSettings[K])=>setSettings(prev=>({...prev,[key]:value}));
 const create=async(e:React.FormEvent)=>{e.preventDefault();setError('');setBusy(true);try{await onCreate(settings);setOpen(false);setSettings(defaults);}catch(err){setError(err instanceof Error?err.message:'Project could not be created.');}finally{setBusy(false);}};
 return <main className="flex-1 min-h-0 overflow-auto px-6 py-8">
   <div className="mx-auto max-w-[1160px] space-y-6">
     <div className="flex items-center justify-between gap-4">
       <div><h1 className="text-2xl font-display font-bold">{mode==='new'?'New Projects':'Saved Projects'}</h1><p className="text-sm mt-1 text-[#AAB5BF]">{mode==='new'?'Create a new video or resume unfinished projects.':'Your completed MP4 exports.'}</p></div>
       {mode==='new'&&<div className='flex flex-wrap justify-end gap-2'><CoderBriefButton/><button type="button" onClick={()=>{setOpen(true);setError('');}} className="studio-neon-primary px-4 py-2 rounded-md font-semibold text-sm flex items-center gap-2 cursor-pointer"><Plus className="w-5 h-5" />New Project</button></div>}
       {mode==='saved'&&<input aria-label="Search saved projects" className={field+' max-w-64'} placeholder="Search projects" value={search} onChange={e=>setSearch(e.target.value)} />}
     </div>
     {mode==='new'&&<div className="flex items-center justify-between gap-4 border-t border-[#333A42] pt-5">
       <h2 className="font-semibold text-lg">Unfinished Projects <span className="text-sm text-[#AAB5BF] font-normal">({moduleProjects.length})</span></h2>
       <input aria-label="Search unfinished projects" className={field+' max-w-64'} placeholder="Search drafts" value={search} onChange={e=>setSearch(e.target.value)}/>
     </div>}
     {deleteError&&<p role="alert" className="text-sm text-[#FECACA]">{deleteError}</p>}
     <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
       {visibleProjects.map(p=><article key={p.id} className="rounded-lg border border-[#333A42] bg-[#1C2025] p-5 space-y-4">
         <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-2"><Film className="w-5 h-5 text-[#14B8A6]" /><h2 className="text-base font-semibold break-all">{p.title}</h2></div><span className={`text-[11px] px-2 py-1 rounded-full shrink-0 ${p.latestOutput?'bg-[#14B8A6]/15 text-[#5EEAD4]':'bg-[#333A42] text-[#AAB5BF]'}`}>{mode==='new'?(p.latestOutput?'Edited draft':'Draft'):'MP4 saved'}</span></div>
         <button disabled={deleting!==null} onClick={()=>void remove(p)} className="flex items-center gap-1 text-xs rounded border border-red-500/50 px-2 py-1.5 text-red-400 hover:bg-red-950/30 disabled:opacity-50" title={(mode==='new'?'Delete draft ':'Delete project ')+p.title}><Trash2 size={14}/>{deleting===p.id?'Deleting...':mode==='new'?'Delete Draft':'Delete Project'}</button>
         <p className="text-xs text-[#AAB5BF]">{p.width>0&&p.height>0&&p.fps>0?p.category+' · '+p.aspectRatio+' · '+p.width+'x'+p.height+' · '+p.fps+' FPS · '+p.durationSeconds+'s':"Open preview to verify settings from your code."}</p>
         {p.error&&<p className="text-xs text-[#AAB5BF]">{p.error}</p>}
         <div className="flex flex-wrap gap-2">
           <button disabled={deleting!==null} onClick={()=>onOpen(p.id,'code')} className="px-3 py-2 rounded border border-[#3B444D] flex items-center gap-1 text-sm"><Code2 size={15}/>{mode==='new'?'Resume Draft':'Edit in Code'}</button>
           <button disabled={deleting!==null} onClick={()=>onOpen(p.id,'preview')} className="px-3 py-2 rounded border border-[#3B444D] flex items-center gap-1 text-sm"><Play size={15}/>Editor</button>
           {p.latestOutput&&<a href={p.latestOutput.url+'?download=1'} download className="px-3 py-2 rounded studio-neon-primary flex items-center gap-1 text-sm font-semibold"><Download size={15}/>{mode==='new'?'Previous MP4':'MP4'}</a>}
         </div>
       </article>)}
       {visibleProjects.length===0&&<p className="col-span-full rounded-lg border border-[#333A42] bg-[#1C2025] p-5 text-sm text-[#AAB5BF]">{moduleProjects.length?'No matching projects.':mode==='new'?'No unfinished projects. Use + New Project above to start a video.':'No saved MP4 projects yet.'}</p>}
     </div>
   </div>
   {open&&<div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="New project settings">
     <form onSubmit={create} className="w-full max-w-lg rounded-xl bg-[#1C2025] border border-[#3B444D] p-6 space-y-4">
       <div className="flex justify-between items-center"><h2 className="font-bold text-xl">New Video Project</h2><button type="button" aria-label="Close" disabled={busy} onClick={()=>setOpen(false)}><X/></button></div>
       <NewProjectFields settings={settings} onChange={change}/>
       {error&&<p role="alert" className="text-sm text-[#FECACA]">{error}</p>}
       <button type="submit" disabled={busy} className="studio-neon-primary block w-full px-4 py-2 rounded font-semibold">{busy?'Creating…':'Create Project'}</button>
     </form>
   </div>}
 </main>;
}
