import { useState } from 'react';
import { Plus, Film, Code2, Download, Play, X } from 'lucide-react';
import { RATIOS, QUALITIES, STYLES, videoDimensions, type VideoSettings } from '../../studio/project-settings';
import type { ProjectSummary } from '../types';

interface Props {
  mode: 'new'|'saved';
  projects: ProjectSummary[];
  onCreate: (settings:VideoSettings)=>Promise<void>;
  onOpen: (slug:string,tab:'code'|'preview')=>void;
}
const defaults:VideoSettings={title:'',style:'2D',quality:'Full HD',ratio:'16:9',duration:15,fps:24};
const field='w-full rounded-md border border-[#3B444D] bg-[#121417] px-3 py-2 text-sm text-[#F1F5F9]';
export function GuidedProjectsView({mode,projects,onCreate,onOpen}:Props){
 const [open,setOpen]=useState(false),[settings,setSettings]=useState<VideoSettings>(defaults),[busy,setBusy]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState('');
 const dimensions=videoDimensions(settings.quality,settings.ratio);
 const change=<K extends keyof VideoSettings>(key:K,value:VideoSettings[K])=>setSettings(prev=>({...prev,[key]:value}));
 const create=async(e:React.FormEvent)=>{e.preventDefault();setError('');setBusy(true);try{await onCreate(settings);setOpen(false);setSettings(defaults);}catch(err){setError(err instanceof Error?err.message:'Project could not be created.');}finally{setBusy(false);}};
 return <main className="flex-1 min-h-0 overflow-auto px-6 py-8">
   <div className="mx-auto max-w-[1160px] space-y-6">
     <div className="flex items-center justify-between gap-4">
       <div><h1 className="text-2xl font-display font-bold">{mode==='new'?'New Projects':'Saved Projects'}</h1><p className="text-sm mt-1 text-[#AAB5BF]">{mode==='new'?'Create a video from AI scene code.':'Your local drafts and completed MP4 exports.'}</p></div>
       {mode==='new'&&<button type="button" onClick={()=>{setOpen(true);setError('');}} className="studio-neon-primary px-4 py-2 rounded-md font-semibold text-sm flex items-center gap-2 cursor-pointer"><Plus className="w-5 h-5" />New Project</button>}
       {mode==='saved'&&<input aria-label="Search saved projects" className={field+' max-w-64'} placeholder="Search projects" value={search} onChange={e=>setSearch(e.target.value)} />}
     </div>
     {mode==='new'&&<button onClick={()=>{setOpen(true);setError('');}} className="w-full min-h-[240px] rounded-xl border border-dashed border-[#3B444D] bg-[#1C2025] hover:border-[#14B8A6] flex flex-col items-center justify-center gap-3 cursor-pointer">
       <span className="w-16 h-16 rounded-full bg-[#14B8A6]/15 text-[#5EEAD4] flex justify-center items-center"><Plus size={34}/></span><span className="font-semibold text-lg">Create New Project</span><span className="text-sm text-[#AAB5BF]">Choose your video settings, paste code, preview and export.</span>
     </button>}
     {mode==='saved'&&<div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
       {projects.filter(p=>[p.title,p.id,p.category].join(' ').toLowerCase().includes(search.toLowerCase())).map(p=><article key={p.id} className="rounded-lg border border-[#333A42] bg-[#1C2025] p-5 space-y-4">
         <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-2"><Film className="w-5 h-5 text-[#14B8A6]" /><h2 className="text-base font-semibold break-all">{p.title}</h2></div><span className={`text-[11px] px-2 py-1 rounded-full shrink-0 ${p.latestOutput?'bg-[#14B8A6]/15 text-[#5EEAD4]':'bg-[#333A42] text-[#AAB5BF]'}`}>{p.latestOutput?'MP4 saved':'Draft'}</span></div>
         <p className="text-xs text-[#AAB5BF]">{p.category} · {p.aspectRatio} · {p.width}×{p.height} · {p.fps} FPS</p>
         {p.error&&<p className="text-xs text-[#AAB5BF]">{p.error}</p>}
         <div className="flex flex-wrap gap-2">
           <button onClick={()=>onOpen(p.id,'code')} className="px-3 py-2 rounded border border-[#3B444D] flex items-center gap-1 text-sm"><Code2 size={15}/>Edit in Code</button>
           <button onClick={()=>onOpen(p.id,'preview')} className="px-3 py-2 rounded border border-[#3B444D] flex items-center gap-1 text-sm"><Play size={15}/>Editor</button>
           {p.latestOutput&&<a href={p.latestOutput.url+'?download=1'} download className="px-3 py-2 rounded studio-neon-primary flex items-center gap-1 text-sm font-semibold"><Download size={15}/>MP4</a>}
         </div>
       </article>)}
       {projects.length===0&&<p className="text-[#AAB5BF]">No saved projects yet.</p>}
     </div>}
   </div>
   {open&&<div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="New project settings">
     <form onSubmit={create} className="w-full max-w-lg rounded-xl bg-[#1C2025] border border-[#3B444D] p-6 space-y-4">
       <div className="flex justify-between items-center"><h2 className="font-bold text-xl">New Video Project</h2><button type="button" aria-label="Close" disabled={busy} onClick={()=>setOpen(false)}><X/></button></div>
       <label className="block text-sm">Video Title<input required maxLength={120} autoFocus className={field+' mt-1'} placeholder="My video" value={settings.title} onChange={e=>change('title',e.target.value)}/></label>
       <div className="grid grid-cols-2 gap-3">
         <label className="text-sm">Animation Style<select className={field+' mt-1'} value={settings.style} onChange={e=>change('style',e.target.value as VideoSettings['style'])}>{STYLES.map(x=><option key={x}>{x}</option>)}</select></label>
         <label className="text-sm">Video Quality<select className={field+' mt-1'} value={settings.quality} onChange={e=>change('quality',e.target.value as VideoSettings['quality'])}>{QUALITIES.map(x=><option key={x}>{x}</option>)}</select></label>
         <label className="text-sm">Aspect Ratio<select className={field+' mt-1'} value={settings.ratio} onChange={e=>change('ratio',e.target.value as VideoSettings['ratio'])}>{RATIOS.map(x=><option key={x}>{x}</option>)}</select></label>
         <label className="text-sm">Resolution<div className={field+' mt-1'}>{dimensions.width} × {dimensions.height} px</div></label>
         <label className="text-sm">Duration (seconds)<input type="number" min="1" max="600" required className={field+' mt-1'} value={settings.duration} onChange={e=>change('duration',Number(e.target.value))}/></label>
         <label className="text-sm">Frame rate<select className={field+' mt-1'} value={settings.fps} onChange={e=>change('fps',Number(e.target.value))}>{[24,25,30,50,60].map(x=><option key={x} value={x}>{x} FPS</option>)}</select></label>
       </div>
       {settings.style!=='2D'&&<p className="text-xs text-[#AAB5BF]">3D-look uses layered 2D perspective, camera and lighting. Native 3D models are not supported yet.</p>}
       {error&&<p role="alert" className="text-sm text-[#FECACA]">{error}</p>}
       <button type="submit" disabled={busy} className="studio-neon-primary block w-full px-4 py-2 rounded font-semibold">{busy?'Creating…':'Create Project'}</button>
     </form>
   </div>}
 </main>;
}
