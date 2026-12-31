import { useEffect, useState } from 'react';
import packageInfo from '../../package.json';
import { RefreshCw, ExternalLink, BookOpen } from 'lucide-react';

import type {UpdateStatus} from '../update-status';
type Section='updates'|'guide';

/** Render local documents as React text; no HTML or remote script evaluation. */
function DocumentText({text}:{text:string}){
 const rows=text.split(/\r?\n/);
 const nodes:React.ReactNode[]=[];
 let code:string[]|null=null;
 rows.forEach((line,index)=>{
   if(line.startsWith('\x60\x60\x60')){
     if(code===null)code=[];else{nodes.push(<pre key={index} className="bg-[#121417] border border-[#333A42] rounded p-4 overflow-x-auto whitespace-pre-wrap text-xs font-mono text-[#D4DAE1]">{code.join('\n')}</pre>);code=null;}
     return;
   }
   if(code!==null){code.push(line);return;}
   const contents=line.replace(/\*\*/g,'').replace(/\x60/g,'');
   if(contents.startsWith('# ')){nodes.push(<h2 key={index} className="text-xl font-bold mt-4">{contents.slice(2)}</h2>);return;}
   if(contents.startsWith('## ')||contents.startsWith('### ')){nodes.push(<h3 key={index} className="text-base font-semibold mt-5 text-[#5EEAD4]">{contents.replace(/^#+\s*/,'')}</h3>);return;}
   if(contents.startsWith('- ')){nodes.push(<p key={index} className="pl-4 text-sm leading-relaxed text-[#D4DAE1]">• {contents.slice(2)}</p>);return;}
   if(contents.trim())nodes.push(<p key={index} className="text-sm leading-relaxed text-[#D4DAE1]">{contents}</p>);
 });
 if(code)nodes.push(<pre key="last" className="whitespace-pre-wrap">{(code as string[]).join('\n')}</pre>);
 return <div className="space-y-3">{nodes}</div>;
}

type DownloadProgress={phase:'checking'|'downloading'|'verifying'|'ready'|'error';received:number;total:number|null;error?:string};
export function UpdatesView({updates,onBusy}:{updates:UpdateStatus;onBusy?:(busy:boolean)=>void}){
 const [section,setSection]=useState<Section>('updates');
 const {info,busy,error,check}=updates;
 const [doc,setDoc]=useState(''),[docError,setDocError]=useState('');
 const [downloading,setDownloading]=useState(false),[downloadStatus,setDownloadStatus]=useState(''),[downloadError,setDownloadError]=useState('');
 const [restarting,setRestarting]=useState(false),[downloaded,setDownloaded]=useState<string|null>(null),[progress,setProgress]=useState<DownloadProgress|null>(null);
 const pending=downloaded||info?.pendingVersion;
 const active=downloading||restarting;
 const headers={'Content-Type':'application/json','X-Standard-Pro-Studio':'1'};
 useEffect(()=>{onBusy?.(active);return()=>onBusy?.(false);},[active,onBusy]);
 useEffect(()=>{
  if(!downloading)return;
  let stopped=false;
  const poll=()=>{void fetch('/api/updates/download-status',{cache:'no-store'}).then(async r=>{if(r.ok){const d=await r.json();if(!stopped&&d.progress)setProgress(d.progress);}}).catch(()=>{});};
  poll();const timer=setInterval(poll,250);return()=>{stopped=true;clearInterval(timer);};
 },[downloading]);
 const download=async()=>{if(active||!info?.downloadable)return;setDownloading(true);setProgress({phase:'checking',received:0,total:null});setDownloadStatus('');setDownloadError('');
  try{const r=await fetch('/api/updates/download',{method:'POST',headers,body:'{}'});const d=await r.json();if(!r.ok)throw Error(d.error||'Download failed.');
   setDownloaded(d.pendingVersion);setDownloadStatus('Download verified. Ready to install.');setProgress(p=>({...p,phase:'ready',received:p?.received??0,total:p?.total??null}));check();
  }catch(e){setDownloadError(e instanceof Error?e.message:'Download failed.');setProgress(null);}finally{setDownloading(false);}
 };
 const restart=async()=>{if(active||!pending||info?.restartSupported===false)return;
  if(!window.confirm('Install this verified update and restart Studio? Save work and finish any renders first.'))return;
  setRestarting(true);setDownloadError('');setDownloadStatus('Installing update and restarting Studio...');
  try{const r=await fetch('/api/updates/restart',{method:'POST',headers,body:'{}'});const d=await r.json();if(!r.ok||!d.restarting)throw Error(d.error||'Restart could not begin.');}
  catch(e){setDownloadError(e instanceof Error?e.message:'Restart failed.');setDownloadStatus('');setRestarting(false);}
 };
 const percent=progress?.total?Math.min(100,Math.floor(progress.received/progress.total*100)):null; useEffect(()=>{
  let cancelled=false;
  setDoc('');setDocError('');
  const file=section==='updates'?'RELEASE_NOTES.md':'GUIDE_ROMAN_URDU.md';
  fetch('/api/docs/'+file,{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Document unavailable.');return d;})
    .then(d=>{if(!cancelled)setDoc(d.content);}).catch(e=>{if(!cancelled)setDocError(e.message);});
  return()=>{cancelled=true;};
 },[section]);
 return <main className="flex-1 overflow-auto p-8"><div className="max-w-4xl mx-auto space-y-5">
  <h1 className="text-2xl font-bold">Updates & User Guide</h1>
  <div className="flex flex-wrap gap-2 border-b border-[#333A42] pb-2" role="tablist" aria-label="Updates and help">
    {([{id:'updates',name:'Updates',Icon:RefreshCw},{id:'guide',name:'User Guide',Icon:BookOpen}] as const).map(({id,name,Icon})=>
      <button role="tab" aria-selected={section===id} key={id} disabled={active} onClick={()=>setSection(id)} className={`px-4 py-2 rounded-md flex items-center gap-2 text-sm font-medium cursor-pointer ${section===id?'studio-neon-primary':'bg-[#1C2025] border border-[#333A42] text-[#D4DAE1]'}`}><Icon size={16}/>{name}</button>)}
  </div>
  {section==='updates'?<section className="bg-[#1C2025] border border-[#333A42] rounded-lg p-6 space-y-4" role="tabpanel">
   <div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-bold">Current version: {info?.currentVersion??packageInfo.version}</h2><span className="text-xs rounded-full border border-[#333A42] px-3 py-1 text-[#AAB5BF]">{info?.installerUpdates===true?"Installed desktop":info?.installerUpdates===false?"Local workspace":"Local build"}</span></div>
   <button onClick={check} disabled={busy||active} className="studio-neon-primary rounded-md px-4 py-2 text-sm flex items-center gap-2 font-semibold"><RefreshCw className={busy?'animate-spin':''} size={16}/>{busy?'Checking…':'Check for updates'}</button>
   {info?.downloadable&&!pending&&<button onClick={()=>void download()} disabled={active||busy} className="studio-neon-primary rounded-md px-4 py-2 text-sm font-semibold">{downloading?'Downloading Update...':'Download Update'}</button>}
   {downloading&&<div className="border border-[#333A42] rounded-md p-4 space-y-2" role="status">
    <p className="font-semibold">{progress?.phase==='verifying'?'Verifying signed update...':progress?.phase==='downloading'?'Downloading update...':'Checking release...'}</p>
    <progress className="w-full h-3 accent-teal-500" aria-label="Download progress" max={100} value={percent??undefined}/>
    <p className="text-xs">{percent!==null?percent+'%':(progress?.received||0)>0?Math.round((progress?.received||0)/1024)+' KB received':'Please wait...'}</p>
   </div>}
   {pending&&<div className="border border-[#333A42] rounded-md p-4 space-y-3">
    <p className="text-sm text-[#5EEAD4] font-semibold">Update {pending} is verified and ready.</p><p className="text-sm">Current version stays {info?.currentVersion??packageInfo.version} until Studio restarts. Save your work and {info?.restartSupported===false?"open Studio from its installed shortcut.":"click Install & Restart below."}</p>
    {info?.restartSupported!==false?<button onClick={()=>void restart()} disabled={active} className="studio-neon-primary rounded-md px-4 py-2 text-sm font-semibold">{restarting?'Installing & Restarting...':'Install & Restart'}</button>:<p className="text-sm">Automatic restart requires the installed Windows desktop. Open Studio from the installed shortcut.</p>}
    {restarting&&<progress className="w-full h-3 accent-teal-500" aria-label="Installing update"/>}
   </div>}   {downloadStatus&&<p role="status" className="text-[#5EEAD4] text-sm">{downloadStatus}</p>}{downloadError&&<p role="alert" className="text-[#FECACA] text-sm">{downloadError}</p>}
   {error&&<p role="alert" className="text-sm text-[#FECACA]">{error}</p>}
   {info&&<div className="space-y-2 text-sm"><p>Latest release: {info.latestVersion??'No release yet'}</p>{!pending&&<p className="text-[#5EEAD4] font-semibold">{info.status}</p>}{info.notes&&<div className="border-t border-[#333A42] pt-3"><DocumentText text={info.notes}/></div>}{info.releaseUrl&&<a className="inline-flex gap-1 items-center text-[#5EEAD4]" target="_blank" rel="noopener noreferrer" href={info.releaseUrl}>Open official release <ExternalLink size={14}/></a>}</div>}
   <p className="text-xs text-[#AAB5BF]">Checks official GitHub releases on startup, every six hours while open, or on request. A red dot indicates a newer release. Editing and rendering remain local. Installed Studio can download verified core updates with visible progress, then restart and install directly from this page. Your local packs, projects and license stay untouched. Source-only workspace and browser demo do not install updates.</p><div className="border-t border-[#333A42] pt-5 space-y-3"><h2 className="text-xl font-bold">Release Notes</h2>{docError?<p role="alert" className="text-sm text-[#FECACA]">{docError}</p>:doc?<DocumentText text={doc.replace(/^# Release Notes[^\r\n]*\r?\n/,"")}/>:<p className="text-xs text-[#AAB5BF]">Loading version history...</p>}</div>
  </section>:<section role="tabpanel" className="bg-[#1C2025] border border-[#333A42] rounded-lg p-6">
    {docError?<p role="alert" className="text-[#FECACA]">{docError}</p>:doc?<DocumentText text={doc}/>:<p className="text-[#AAB5BF]">Loading document…</p>}
  </section>}
 </div></main>;
}
