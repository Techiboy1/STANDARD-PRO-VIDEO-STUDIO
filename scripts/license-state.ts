import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {ROOT_DIR,resolveSafePath,atomicWriteText} from './project-loader';
import {LICENSE_PUBLIC_KEY} from './license-public-key';
import {normalizeMachineId,verifyLicense} from './license-crypto';
const folder=()=>resolveSafePath(ROOT_DIR,'.studio-license');
const statePath=()=>resolveSafePath(folder(),'state.dat');
const clockPath=()=>resolveSafePath(folder(),'clock.dat');
let machine:string|undefined;
type State={key:string;lastSeen:number};
let cache:{state:State;fingerprint:string}|undefined;
let clockCache:{lastSeen:number;fingerprint:string}|undefined;
let lastPersist=0; let observed=0;
const unavailable='License state is unavailable or damaged. Contact Standard Pro.';
export function machineId():string{
 if(machine!==undefined)return machine;
 try{
  if(process.platform!=='win32')return '';
  const reg=path.join(process.env.SystemRoot||'C:\\Windows','System32','reg.exe');
  const r=spawnSync(reg,['query','HKLM\\SOFTWARE\\Microsoft\\Cryptography','/v','MachineGuid','/reg:64'],{encoding:'utf8',windowsHide:true,timeout:5000,maxBuffer:16384});
  machine=r.status===0?normalizeMachineId(r.stdout.match(/MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]+)/i)?.[1]):'';
  return machine;
 }catch{return '';}
}
function dpapi(mode:'protect'|'unprotect',value:string):string{
 if(process.platform!=='win32')throw Error('Windows license protection is required.');
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
 const code=fs.readFileSync(resolveSafePath(ROOT_DIR,'scripts','protect-license.ps1'),'utf8');
 const r=spawnSync(exe,['-NoProfile','-NonInteractive','-Command',code],{input:JSON.stringify({mode,value}),encoding:'utf8',windowsHide:true,timeout:10000,maxBuffer:128*1024});
 if(r.status!==0||!r.stdout?.trim())throw Error(unavailable);
 return r.stdout.trim();
}
function fingerprint(file:string):string{
 if(!fs.existsSync(file))return '';
 const st=fs.statSync(file);
 if(!st.isFile()||st.size<1||st.size>128*1024)throw Error(unavailable);
 return st.mtimeMs+':'+st.size+':'+st.ctimeMs;
}
function readClock():number{
 const file=clockPath(),fp=fingerprint(file);
 if(!fp){clockCache=undefined;return 0;}
 if(clockCache?.fingerprint===fp)return clockCache.lastSeen;
 const lastSeen=Number(dpapi('unprotect',fs.readFileSync(file,'utf8')));
 if(!Number.isSafeInteger(lastSeen)||lastSeen<=0)throw Error(unavailable);
 clockCache={lastSeen,fingerprint:fp};return lastSeen;
}
function getState():State|null{
 const file=statePath(),fp=fingerprint(file);
 if(!fp){cache=undefined;return null;}
 if(cache?.fingerprint===fp)return cache.state;
 const state=JSON.parse(dpapi('unprotect',fs.readFileSync(file,'utf8'))) as State;
 if(typeof state.key!=='string'||state.key.length>4096||!Number.isSafeInteger(state.lastSeen)||state.lastSeen<=0)throw Error(unavailable);
 cache={state,fingerprint:fp};return state;
}
function persist(state:State){
 const dir=folder();if(!fs.existsSync(dir))fs.mkdirSync(dir,{recursive:false});
 const seen=Math.max(readClock(),state.lastSeen);
 const protectedClock=dpapi('protect',String(seen)),protectedState=dpapi('protect',JSON.stringify({...state,lastSeen:seen}));
 atomicWriteText(clockPath(),protectedClock);
 clockCache={lastSeen:seen,fingerprint:fingerprint(clockPath())};
 atomicWriteText(statePath(),protectedState);
 cache={state:{...state,lastSeen:seen},fingerprint:fingerprint(statePath())};
 lastPersist=Date.now();
}
export type LicenseStatus={valid:boolean;machineId:string;reason?:string;expiresAt?:number|null};
export function licenseStatus():LicenseStatus{
 const mid=machineId();if(!mid)return {valid:false,machineId:'',reason:'Could not verify Windows machine ID.'};
 try{
  const clock=readClock(),state=getState();
  if(!state)return {valid:false,machineId:mid,reason:'Activate Studio with a license key.'};
  if(!clock)return {valid:false,machineId:mid,reason:unavailable};
  const result=verifyLicense(state.key,LICENSE_PUBLIC_KEY,mid,Date.now(),Math.max(clock,state.lastSeen,observed));
  if(!result.valid)return {valid:false,machineId:mid,reason:result.reason};
  observed=Math.max(observed,result.lastSeen); if(result.lastSeen-Math.max(lastPersist,clock)>=60000){persist({key:state.key,lastSeen:result.lastSeen});}
  return {valid:true,machineId:mid,expiresAt:result.payload.exp};
 }catch{return {valid:false,machineId:mid,reason:unavailable};}
}
export function activateLicense(key:unknown):LicenseStatus{
 const mid=machineId();if(!mid)return {valid:false,machineId:'',reason:'Could not verify Windows machine ID.'};
 try{
  const clock=readClock(),previous=getState();
  if(previous&&!clock)return {valid:false,machineId:mid,reason:unavailable};
  const result=verifyLicense(key,LICENSE_PUBLIC_KEY,mid,Date.now(),Math.max(clock,previous?.lastSeen??0,observed));
  if(!result.valid)return {valid:false,machineId:mid,reason:result.reason};
  observed=Math.max(observed,result.lastSeen); persist({key:String(key).trim(),lastSeen:result.lastSeen});
  return {valid:true,machineId:mid,expiresAt:result.payload.exp};
 }catch{return {valid:false,machineId:mid,reason:unavailable};}
}
export function requireActiveLicense(){const status=licenseStatus();if(!status.valid)throw new Error(status.reason||'Studio license required.');}

