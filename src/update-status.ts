import {useCallback,useEffect,useRef,useState} from 'react';
export type UpdateInfo={currentVersion:string;latestVersion:string|null;available:boolean;releaseUrl?:string;notes?:string;status:string;installerUpdates?:boolean;downloadable?:boolean;pendingVersion?:string|null;restartSupported?:boolean};
export type UpdateStatus={info:UpdateInfo|null;busy:boolean;error:string;check:()=>void};
/** Only the official release endpoint is contacted, on launch and every six hours.
 * No silent installation: verified core downloads apply after user-approved restart. */
export function useUpdateStatus():UpdateStatus{
 const [info,setInfo]=useState<UpdateInfo|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const req=useRef<AbortController|null>(null),alive=useRef(false);
 const refresh=useCallback(async(manual=false)=>{
  if(req.current)return;
  const c=new AbortController();req.current=c;if(manual)setBusy(true);setError('');
  try{const r=await fetch('/api/updates',{cache:'no-store',signal:c.signal});const d=await r.json();
   if(!r.ok)throw Error(d.error||'Unable to check updates.');
   if(typeof d.currentVersion!=='string'||!(d.latestVersion===null||typeof d.latestVersion==='string')||typeof d.available!=='boolean'||typeof d.status!=='string')throw Error('Invalid update information.');
   if(alive.current&&!c.signal.aborted)setInfo(d);
  }catch(e){if(manual&&alive.current&&!c.signal.aborted)setError(e instanceof Error?e.message:'Unable to check updates.');}
  finally{if(req.current===c){req.current=null;if(alive.current)setBusy(false);}}
 },[]);
 useEffect(()=>{alive.current=true;void refresh();const timer=setInterval(()=>void refresh(),6*60*60*1000);
 return()=>{alive.current=false;clearInterval(timer);req.current?.abort();req.current=null;};},[refresh]);
 return {info,busy,error,check:()=>{void refresh(true);}};
}
