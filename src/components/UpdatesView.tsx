import { useState } from 'react';
import { RefreshCw, ExternalLink } from 'lucide-react';
type UpdateInfo={currentVersion:string;latestVersion:string|null;available:boolean;releaseUrl?:string;notes?:string;status:string};
export function UpdatesView(){
 const [info,setInfo]=useState<UpdateInfo|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const check=async()=>{setBusy(true);setError('');try{const r=await fetch('/api/updates');const d=await r.json();if(!r.ok)throw new Error(d.error||'Unable to check updates.');setInfo(d);}catch(e){setError(e instanceof Error?e.message:'Unable to check updates.');}finally{setBusy(false);}};
 return <main className="flex-1 overflow-auto p-8"><div className="max-w-3xl mx-auto space-y-5">
  <h1 className="text-2xl font-bold">Updates</h1>
  <div className="bg-[#1C2025] border border-[#333A42] rounded-lg p-6 space-y-4">
   <p className="text-sm text-[#AAB5BF]">Check the official Standard Pro Video Studio GitHub releases. This is the only online step; editing and rendering work locally.</p>
   <button onClick={check} disabled={busy} className="studio-neon-primary rounded-md px-4 py-2 text-sm flex items-center gap-2 font-semibold"><RefreshCw className={busy?'animate-spin':''} size={16}/>{busy?'Checking…':'Check for updates'}</button>
   {error&&<p role="alert" className="text-sm text-[#FECACA]">{error}</p>}
   {info&&<div className="space-y-2 text-sm"><p>Installed/source version: {info.currentVersion}</p><p>Latest release: {info.latestVersion??'No release yet'}</p><p className="text-[#5EEAD4] font-semibold">{info.status}</p>{info.notes&&<pre className="whitespace-pre-wrap text-xs text-[#AAB5BF]">{info.notes}</pre>}{info.releaseUrl&&<a className="inline-flex gap-1 items-center text-[#5EEAD4]" target="_blank" rel="noopener noreferrer" href={info.releaseUrl}>Open official release <ExternalLink size={14}/></a>}</div>}
   <p className="text-xs text-[#AAB5BF]">Automatic installer updates will be enabled only when a verified installer and trusted release signature are ready. No update is installed silently.</p>
  </div>
 </div></main>;
}
