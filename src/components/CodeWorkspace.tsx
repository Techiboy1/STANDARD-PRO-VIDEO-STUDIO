import {VoiceStudio} from './VoiceStudio';
import {BlenderShotTool} from './BlenderShotTool';
import {AssetLibraryEditor} from './AssetLibraryEditor';
import {MotionGraphEditor} from './MotionGraphEditor';
import {ReferenceImagePanel} from './ReferenceImagePanel';
import {fetchReferenceGallery,saveReferenceSlot,deleteReferenceSlot} from '../reference-gallery';
import { Save, Play } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';

interface Props { activeSlug:string; onSaved:()=>Promise<void>; onMake:()=>Promise<void>; onNavigationState:(busy:boolean,dirty:boolean)=>void; }
const FILES=['project.config.ts','scenes.ts','subtitles.ts'] as const;
type FileTab=typeof FILES[number];
type CodeFiles=Record<FileTab,string>;
const empty:CodeFiles={'project.config.ts':'','scenes.ts':'','subtitles.ts':''};
const headers={'Content-Type':'application/json','X-Standard-Pro-Studio':'1'};
function unwrapCode(input:string):string{
 const trimmed=input.trim();
 const block=trimmed.match(/^\x60\x60\x60(?:typescript|ts|javascript|js|json)?\s*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i);
 return block?block[1]:input;
}
export function CodeWorkspace({activeSlug,onSaved,onMake,onNavigationState}:Props){
 const codeFileRef=useRef<HTMLInputElement>(null);const [imageBusy,setImageBusy]=useState(false);const [showGraph,setShowGraph]=useState(false);const [showLibrary,setShowLibrary]=useState(false);
 const [showBlender,setShowBlender]=useState(false),[blenderBusy,setBlenderBusy]=useState(false);
 const [showVoice,setShowVoice]=useState(false),[voiceBusy,setVoiceBusy]=useState(false);
 const [showTrust,setShowTrust]=useState(false);
 const consentKey='studio-protected-preview:'+activeSlug;
 const previewAccepted=()=>{try{return localStorage.getItem(consentKey)==='yes'}catch{return false}};
 const confirmPreview=async()=>{try{localStorage.setItem(consentKey,'yes')}catch{}setShowTrust(false);setBusy(true);setStatus('Opening protected preview.');try{await onMake()}finally{setBusy(false)}};
 const [savedFiles,setSavedFiles]=useState<CodeFiles>(empty);
 const [files,setFiles]=useState<CodeFiles>(empty),[tab,setTab]=useState<FileTab>('scenes.ts'),[advanced,setAdvanced]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{let cancelled=false;setLoading(true);setStatus('');setFiles(empty);setTab('scenes.ts');fetch('/api/projects/'+encodeURIComponent(activeSlug)+'/files').then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);return d;}).then(d=>{if(!cancelled){setFiles(d.files);setSavedFiles(d.files);}}).catch(e=>{if(!cancelled){setError(true);setStatus(e.message);}}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;};},[activeSlug]);
 const [skillPreparing,setSkillPreparing]=useState(false);
 useEffect(()=>{if(!skillPreparing)return;let active=true;const poll=()=>fetch('/api/tools/blender/status').then(r=>r.json()).then(d=>{if(!active)return;const p=d.progress;if(p)setStatus(p.stage==='render'?'Cinematic skill: '+p.completed+'/'+p.total+' Blender frames'+(p.etaSeconds===null?' (estimating)':' · about '+Math.ceil(p.etaSeconds/60)+' min remaining for this shot'):'Cinematic skill: '+p.stage+'...');}).catch(()=>{});void poll();const timer=setInterval(poll,1200);return()=>{active=false;clearInterval(timer);};},[skillPreparing]);
 useEffect(()=>{onNavigationState(busy||imageBusy||showTrust||blenderBusy||voiceBusy,FILES.some(f=>files[f]!==savedFiles[f]));return()=>onNavigationState(false,false);},[busy,imageBusy,showTrust,blenderBusy,voiceBusy,files,savedFiles,onNavigationState]);
 const save=async(make:boolean)=>{
  setBusy(true);setError(false);setStatus('Validating code…');
  try{
   const proposed={...files};for(const f of FILES)proposed[f]=unwrapCode(proposed[f]);
   // A single pasted complete JSON bundle is also supported.
   if(tab==='scenes.ts'&&proposed['scenes.ts'].trim().startsWith('{')){
     try{const bundle=JSON.parse(proposed['scenes.ts']);if(FILES.every(f=>typeof bundle[f]==='string'))for(const f of FILES)proposed[f]=bundle[f];}catch{}
   }
   if(make&&proposed['scenes.ts'].includes('STUDIO_CINEMATIC_SHOTS_BEGIN')){setSkillPreparing(true);setStatus('Preparing the built-in cinematic skill and Blender shots from your code...');}
   const r=await fetch('/api/projects/'+encodeURIComponent(activeSlug)+'/save-and-review',{method:'POST',headers,body:JSON.stringify({files:proposed,make})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||'Save failed.');
   const normalized=d.files??proposed;setFiles(normalized);setSavedFiles(normalized);await onSaved();
   if(!make){setStatus('Draft saved. You can resume it from New Projects.');return;}
   if(!previewAccepted()){setStatus('Draft saved. Confirm opening the protected preview.');setShowTrust(true);return;}
   setStatus('Opening protected preview.');await onMake();
  }catch(e){setError(true);setStatus(e instanceof Error?e.message:'Could not save the project.');}finally{setBusy(false);setSkillPreparing(false);}
 };
 return <main className="flex-1 min-h-0 flex flex-col">
  <div className="px-6 py-4 border-b border-[#333A42] bg-[#171A1E] flex flex-wrap gap-4 justify-between items-center">
   <div><h1 className="text-lg font-bold">Write Your Video Code</h1><p className="text-xs text-[#AAB5BF]">Project: {activeSlug} · Write or paste one complete TypeScript video (projectConfig, scenes, subtitles), a three-file JSON bundle, or complete code with the built-in Cinematic Skill.</p></div>
   <div className="flex gap-2 flex-wrap">
    <input ref={codeFileRef} type="file" accept=".txt,.ts,.json,text/plain,application/json" className="hidden" aria-label="Open video code file" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{if(f.size>450000)throw Error('Code file is too large (450 KB).');const code=await f.text();setFiles(prev=>({...prev,'scenes.ts':code}));setTab('scenes.ts');setStatus('Code loaded. Save & Make Video when ready.');setError(false);}catch(err){setStatus(String(err));setError(true);}}}/>
    <button disabled={loading||busy||imageBusy} onClick={()=>codeFileRef.current?.click()} className="px-3 py-2 rounded border border-[#3B444D] text-xs">Open Code File</button>
    <button disabled={loading||busy||imageBusy} onClick={()=>save(false)} className="px-3 py-2 rounded border border-[#3B444D] flex items-center gap-2 text-xs"><Save size={15}/>Save Draft</button>
    <button disabled={loading||busy||imageBusy} onClick={()=>save(true)} className="studio-neon-primary px-4 py-2 rounded flex items-center gap-2 text-sm font-semibold"><Play size={15}/>{busy?'Please wait…':'Save & Make Video'}</button>
   </div>
  </div>
  <div className="px-6 py-2 border-b border-[#333A42] flex items-center gap-3 text-xs text-[#AAB5BF]">
    <button className={tab==='scenes.ts'?'text-[#5EEAD4] font-semibold':''} onClick={()=>setTab('scenes.ts')}>Video Code</button>
    <button disabled={loading||busy||imageBusy||!/\bexport\s+(?:const|let|var)\s+projectConfig\b/.test(files["scenes.ts"])} className="border border-[#3B444D] rounded px-2 py-1" onClick={()=>setShowGraph(true)} title="Edit keyframes in complete video TypeScript code">Timeline & Graph</button><button disabled={loading||busy||imageBusy} className="border border-[#3B444D] rounded px-2 py-1" onClick={()=>setShowLibrary(true)}>Asset Library</button><button disabled={loading||busy||imageBusy} className="border border-[#3B444D] rounded px-2 py-1" onClick={()=>setShowBlender(true)}>Blender 3D</button><button disabled={loading||busy||imageBusy} className="border border-[#3B444D] rounded px-2 py-1" onClick={()=>setShowVoice(true)}>Voice Studio</button><button onClick={()=>setAdvanced(v=>!v)}>{advanced?'Hide':'Show'} advanced files</button>
    {advanced&&FILES.filter(f=>f!=='scenes.ts').map(f=><button key={f} onClick={()=>setTab(f)} className={tab===f?'text-[#5EEAD4]':''}>{f}</button>)}
  </div>
  {status&&<div role={error?'alert':'status'} className={`px-6 py-2 text-sm ${error?'text-[#FECACA] bg-red-950/30':'text-[#BBF7D0] bg-emerald-950/30'}`}>{status}</div>}
  <div className="flex-1 min-h-0 flex flex-col md:flex-row"><textarea aria-label={'Code editor for '+tab} disabled={loading||busy||imageBusy} spellCheck={false} className="flex-1 min-h-0 min-w-0 resize-none bg-[#101215] px-6 py-5 font-mono text-sm leading-relaxed text-[#E4E8ED]" placeholder="Write or paste complete video code here" value={files[tab]} onChange={e=>setFiles(prev=>({...prev,[tab]:e.target.value}))}/>
  <ReferenceImagePanel projectId={activeSlug} disabled={loading||busy} onBusy={setImageBusy}
    load={()=>fetchReferenceGallery(activeSlug)} save={(slot,blob)=>saveReferenceSlot(activeSlug,slot,blob)}
    remove={slot=>deleteReferenceSlot(activeSlug,slot)} onChanged={onSaved}/>
  </div>
  {showVoice&&<VoiceStudio slug={activeSlug} onClose={()=>setShowVoice(false)} onBusy={setVoiceBusy}/>}
  {showBlender&&<BlenderShotTool slug={activeSlug} onClose={()=>setShowBlender(false)} onBusy={setBlenderBusy} onAsset={()=>void onSaved()}/>}
  {showLibrary&&<AssetLibraryEditor code={files["scenes.ts"]} onApply={code=>{setFiles(prev=>({...prev,"scenes.ts":code}));setTab("scenes.ts");setStatus("Asset embedded in code. Use its mesh binding in your scene.");}} onClose={()=>setShowLibrary(false)}/>}
  {showGraph&&<MotionGraphEditor code={files["scenes.ts"]} onApply={code=>{setFiles(prev=>({...prev,"scenes.ts":code}));setTab("scenes.ts");setStatus("Motion graph updated in code. Save & Make Video to preview.");}} onClose={()=>setShowGraph(false)}/>}
  {showTrust&&<div role="dialog" aria-modal="true" aria-label="Trust pasted code" className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"><div className="max-w-md w-full bg-[#1C2025] border border-[#333A42] rounded-xl p-6 space-y-4"><h2 className="text-lg font-bold">Trust pasted code?</h2><p className="text-sm text-[#AAB5BF]">Yes opens this project's protected preview. Asked once per project; future edits preview automatically. No keeps your draft saved.</p><div className="flex justify-end gap-3"><button autoFocus onClick={()=>{setShowTrust(false);setStatus('Draft saved.');}} className="border border-[#3B444D] rounded px-5 py-2">No</button><button onClick={()=>void confirmPreview()} className="studio-neon-primary rounded px-5 py-2 font-semibold">Yes</button></div></div></div>}
 </main>;
}


