import {useEffect,useState,useCallback,type ReactNode} from 'react';
import {Copy,ClipboardPaste,LockKeyhole,CheckCircle2} from 'lucide-react';
type Status={valid:boolean;machineId:string;reason?:string;expiresAt?:number|null};
const headers={'Content-Type':'application/json','X-Standard-Pro-Studio':'1'};
export function LicenseBoundary({children}:{children:ReactNode}){
 const [status,setStatus]=useState<Status|null>(null),[key,setKey]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(false);
 const refresh=useCallback(async()=>{
  try{const r=await fetch('/api/license/status',{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error('Unable to verify license.');setStatus(d);}
  catch{setStatus({valid:false,machineId:'',reason:'Unable to verify Studio license. Check the local Studio connection.'});}
 },[]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>void refresh(),30000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[refresh]);
 const activate=async(e:React.FormEvent)=>{e.preventDefault();if(busy)return;setBusy(true);setMessage('');setError(false);
  try{const r=await fetch('/api/license/activate',{method:'POST',headers,body:JSON.stringify({key:key.trim()})});const d=await r.json();if(!r.ok||!d.valid){setError(true);setMessage(d.reason||d.error||'Invalid license.');return;}setKey('');setStatus(d);}
  catch{setError(true);setMessage('Unable to activate Studio. Check local connection.');}finally{setBusy(false);}
 };
 const clipboard=async(action:'copy'|'paste')=>{try{if(action==='copy'){await navigator.clipboard.writeText(status?.machineId||'');setMessage('Machine ID copied.');}else{setKey((await navigator.clipboard.readText()).trim());setMessage('License pasted.');}setError(false);}catch{setError(true);setMessage(action==='copy'?'Select the Machine ID and press Ctrl+C.':'Click the license box and press Ctrl+V.');}};
 if(status?.valid)return <>{children}</>;
 return <div className="min-h-screen flex flex-col bg-[#121417] text-[#F1F5F9]">
  <header className="h-14 shrink-0 bg-[#047857] px-6 flex items-center gap-3 text-white"><img src="/studio-mark.svg" className="w-9 h-9" alt=""/><span className="font-display font-semibold tracking-wide">Standard Pro Video Studio</span><span className="ml-auto text-sm">Standard Pro by Techi</span></header>
  <main className="flex-1 flex items-center justify-center p-5"><form onSubmit={activate} className="max-w-lg w-full rounded-xl bg-[#1C2025] border border-[#333A42] p-8 space-y-5">
   <div className="flex flex-col items-center text-center gap-3"><div className="bg-[#14B8A6]/15 rounded-full p-3 text-[#5EEAD4]"><LockKeyhole size={28}/></div><h1 className="text-2xl font-bold">Activate Video Studio</h1><p className="text-sm text-[#AAB5BF]">A valid license for this computer is required.</p></div>
   <label className="block text-sm font-medium">Machine ID<div className="flex gap-2 mt-2"><input aria-label="Machine ID" readOnly value={status?.machineId??''} placeholder="Checking..." className="min-w-0 flex-1 bg-[#121417] border border-[#3B444D] rounded px-3 py-2 font-mono text-sm"/><button type="button" disabled={!status?.machineId||busy} onClick={()=>void clipboard('copy')} className="px-3 py-2 border border-[#3B444D] rounded inline-flex gap-2 items-center"><Copy size={15}/>Copy</button></div></label>
   <label className="block text-sm font-medium">License Key<div className="flex gap-2 mt-2"><textarea required aria-label="License Key" rows={3} maxLength={4096} spellCheck={false} value={key} onChange={e=>setKey(e.target.value)} placeholder="Paste your license key here" className="min-w-0 flex-1 bg-[#121417] border border-[#3B444D] rounded px-3 py-2 resize-y text-sm font-mono"/><button type="button" disabled={busy} onClick={()=>void clipboard('paste')} className="px-3 border border-[#3B444D] rounded inline-flex gap-2 items-center"><ClipboardPaste size={15}/>Paste</button></div></label>
   {status?.reason&&<p className="text-xs text-[#AAB5BF]" role="status">{status.reason}</p>}
   {message&&<p role={error?'alert':'status'} className={'text-sm '+(error?'text-[#FECACA]':'text-[#5EEAD4]')}>{message}</p>}
   <button type="submit" disabled={busy||!status?.machineId||!key.trim()} className="studio-neon-primary w-full py-3 rounded font-semibold flex items-center justify-center gap-2 disabled:opacity-50"><CheckCircle2 size={17}/>{busy?'Verifying...':'Activate License'}</button>
   <div className="pt-5 border-t border-[#333A42] text-center text-sm text-[#AAB5BF]">For unlocking contact on call or WhatsApp<br/><strong className="text-[#5EEAD4] text-lg tracking-wide">03399012829</strong></div>
  </form></main><footer className="text-center py-3 text-xs text-[#AAB5BF]">Standard Pro © 2026. All rights reserved.</footer>
 </div>;
}
