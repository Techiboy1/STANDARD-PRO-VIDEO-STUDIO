import { Copy, Save, Play, Check } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Props { activeSlug:string; onSaved:()=>Promise<void>; onMake:()=>Promise<void>; }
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
export function CodeWorkspace({activeSlug,onSaved,onMake}:Props){
 const [files,setFiles]=useState<CodeFiles>(empty),[tab,setTab]=useState<FileTab>('scenes.ts'),[advanced,setAdvanced]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[copied,setCopied]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{let cancelled=false;setLoading(true);setStatus('');setFiles(empty);setTab('scenes.ts');fetch('/api/projects/'+encodeURIComponent(activeSlug)+'/files').then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);return d;}).then(d=>{if(!cancelled)setFiles(d.files);}).catch(e=>{if(!cancelled){setError(true);setStatus(e.message);}}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;};},[activeSlug]);
 const pastePrompt=async()=>{
  const prompt=`Create complete TypeScript scenes code for Standard Pro Video Studio. Output ONLY scenes.ts, exporting scenes as SceneDefinition[]. Import helpers only from '../../studio'. Draw using the Canvas 2D context and supported studio helpers. Match this exact existing project configuration (ID, dimensions, FPS, duration); scene durations must sum to the configured duration. Do not add network, filesystem, dynamic imports, scripts, commands, or code outside scene drawing. For 3D-look use perspective, lighting and layered 2D; not true 3D models. Use existing authorized audio only if requested. Configuration:\n${files['project.config.ts']}`;
  await navigator.clipboard.writeText(prompt);setCopied(true);setTimeout(()=>setCopied(false),1500);
 };
 const importAudio=async(file:File)=>{
  setBusy(true);setError(false);setStatus('Importing existing audio file…');
  try{
    const ext=file.name.split('.').pop()?.toLowerCase()??'';
    if(!['wav','mp3','m4a','aac','flac','ogg'].includes(ext)||file.size>100*1024*1024)throw new Error('Choose a supported audio file under 100 MB.');
    const match=files['project.config.ts'].match(/export const projectConfig\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
    if(!match)throw new Error('For this older project, use the advanced configuration to select audio.');
    const config=JSON.parse(match[1]);
    const response=await fetch('/api/assets/audio?ext='+encodeURIComponent(ext),{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Standard-Pro-Studio':'1'},body:file});
    const data=await response.json();if(!response.ok)throw new Error(data.error);
    config.audio={...config.audio,voiceoverFile:data.filename,voiceoverVolume:1};
    setFiles(prev=>({...prev,'project.config.ts':'export const projectConfig = '+JSON.stringify(config,null,2)+';\n'}));
    setStatus('Audio imported. Click Save & Make Video to include it in preview and export.');
  }catch(e){setError(true);setStatus(e instanceof Error?e.message:'Audio import failed.');}finally{setBusy(false);}
 };
 const save=async(make:boolean)=>{
  setBusy(true);setError(false);setStatus('Validating code…');
  try{
   const proposed={...files};for(const f of FILES)proposed[f]=unwrapCode(proposed[f]);
   // A single pasted complete JSON bundle is also supported.
   if(tab==='scenes.ts'&&proposed['scenes.ts'].trim().startsWith('{')){
     try{const bundle=JSON.parse(proposed['scenes.ts']);if(FILES.every(f=>typeof bundle[f]==='string'))for(const f of FILES)proposed[f]=bundle[f];}catch{}
   }
   const r=await fetch('/api/projects/'+encodeURIComponent(activeSlug)+'/save-and-review',{method:'POST',headers,body:JSON.stringify({files:proposed})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||'Save failed.');
   setFiles(proposed);await onSaved();
   if(!make){setStatus('Draft saved. You can return to it from Saved Projects.');return;}
   if(!d.trusted){
    setStatus('Code saved. Confirm the Windows review prompt to make the video.');
    const approval=await fetch('/api/projects/'+encodeURIComponent(activeSlug)+'/approve-code',{method:'POST',headers,body:JSON.stringify({digest:d.digest,challenge:d.challenge})});
    const a=await approval.json();if(!approval.ok)throw new Error(a.error||'Code approval not completed.');
   }
   setStatus('Reviewed code approved. Opening video editor…');await onMake();
  }catch(e){setError(true);setStatus(e instanceof Error?e.message:'Could not save the project.');}finally{setBusy(false);}
 };
 return <main className="flex-1 min-h-0 flex flex-col">
  <div className="px-6 py-4 border-b border-[#333A42] bg-[#171A1E] flex flex-wrap gap-4 justify-between items-center">
   <div><h1 className="text-lg font-bold">Paste AI Video Code</h1><p className="text-xs text-[#AAB5BF]">Project: {activeSlug} · Paste scene code or a complete three-file JSON bundle.</p></div>
   <div className="flex gap-2 flex-wrap">
    <button disabled={loading||busy} onClick={()=>void pastePrompt().catch(()=>{setError(true);setStatus('Clipboard unavailable.');})} className="px-3 py-2 rounded border border-[#3B444D] flex items-center gap-2 text-xs">{copied?<Check size={15}/>:<Copy size={15}/>} {copied?'Copied':'Copy AI Prompt'}</button>
    <button disabled={loading||busy} onClick={()=>save(false)} className="px-3 py-2 rounded border border-[#3B444D] flex items-center gap-2 text-xs"><Save size={15}/>Save Draft</button>
    <button disabled={loading||busy} onClick={()=>save(true)} className="studio-neon-primary px-4 py-2 rounded flex items-center gap-2 text-sm font-semibold"><Play size={15}/>{busy?'Please wait…':'Save & Make Video'}</button>
   </div>
  </div>
  <div className="px-6 py-2 border-b border-[#333A42] flex items-center gap-3 text-xs text-[#AAB5BF]">
    <button className={tab==='scenes.ts'?'text-[#5EEAD4] font-semibold':''} onClick={()=>setTab('scenes.ts')}>Scene Code</button>
    <button onClick={()=>setAdvanced(v=>!v)}>{advanced?'Hide':'Show'} advanced files</button>
    <label className="px-2 py-1 rounded border border-[#3B444D] cursor-pointer">Import Audio<input type="file" accept=".wav,.mp3,.m4a,.aac,.flac,.ogg" disabled={busy||loading} className="sr-only" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)void importAudio(file);}} /></label>
    {advanced&&FILES.filter(f=>f!=='scenes.ts').map(f=><button key={f} onClick={()=>setTab(f)} className={tab===f?'text-[#5EEAD4]':''}>{f}</button>)}
  </div>
  {status&&<div role={error?'alert':'status'} className={`px-6 py-2 text-sm ${error?'text-[#FECACA] bg-red-950/30':'text-[#BBF7D0] bg-emerald-950/30'}`}>{status}</div>}
  <textarea aria-label={'Code editor for '+tab} disabled={loading||busy} spellCheck={false} className="flex-1 min-h-0 w-full resize-none bg-[#101215] px-6 py-5 font-mono text-sm leading-relaxed text-[#E4E8ED]" placeholder="Paste AI scene code here" value={files[tab]} onChange={e=>setFiles(prev=>({...prev,[tab]:e.target.value}))}/>
 </main>;
}
