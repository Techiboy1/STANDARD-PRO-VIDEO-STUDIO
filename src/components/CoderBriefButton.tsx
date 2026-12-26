import {useState} from 'react';
import {Copy,Check} from 'lucide-react';
import {STUDIO_CODER_BRIEF} from '../../studio/coder-brief';
export function CoderBriefButton(){
 const [copied,setCopied]=useState(false),[manual,setManual]=useState(false);
 const copy=async()=>{try{await navigator.clipboard.writeText(STUDIO_CODER_BRIEF);setCopied(true);setTimeout(()=>setCopied(false),2500)}catch{setManual(true)}};
 return <><button aria-label="Give this text to your coder" title="Copy the full Studio instructions and give them to your coder or AI assistant." onClick={()=>void copy()} className="px-3 py-2 rounded-md border border-[#3B444D] text-sm font-semibold flex items-center gap-2">{copied?<Check size={16}/>:<Copy size={16}/>} {copied?'Copied!':'Give this text to your coder'}</button>{manual&&<div role="dialog" aria-label="Copy Studio coder instructions" className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-5"><div className="bg-[#1C2025] border border-[#333A42] rounded-xl p-4 w-full max-w-3xl space-y-3"><h2 className="font-bold">Give this text to your coder</h2><p className="text-sm">Clipboard unavailable. Select all text and copy it.</p><textarea readOnly value={STUDIO_CODER_BRIEF} onFocus={e=>e.currentTarget.select()} className="w-full h-[60vh] bg-[#101215] border rounded p-3 text-sm"/><button className="border rounded px-4 py-2" onClick={()=>setManual(false)}>Close</button></div></div>}</>;
}
