import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fork,spawn,execFileSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {downloadPending,pendingVersion} from '../installer/studio-updater.mjs';

export type UpdateProgress={phase:'checking'|'downloading'|'verifying'|'ready'|'error';received:number;total:number|null;error?:string};
const initial:UpdateProgress={phase:'checking',received:0,total:null};
/** Used only inside the isolated download worker. The immutable updater still
 * controls URL allowlisting, size bounds, signature, digest and atomic staging. */
export function trackUpdateFetch(base:typeof fetch,report:(p:UpdateProgress)=>void):typeof fetch{
 let core=false;
 return async(input,init)=>{
  const url=String(input instanceof Request?input.url:input);
  if(/\/Standard-Pro-Video-Studio-v\d+\.\d+\.\d+-Core\.json\.gz$|\/Core\.json\.gz$/.test(url)){core=true;report({...initial,phase:'downloading'});}
  const response=await base(input,init);
  if(!core||!response.ok||!response.body)return response;
  const length=Number(response.headers.get('content-length'));
  const total=Number.isSafeInteger(length)&&length>0?length:null;
  let received=0;
  report({phase:'downloading',received,total});
  const stream=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
   transform(chunk,controller){received+=chunk.byteLength;report({phase:'downloading',received,total});controller.enqueue(chunk);},
   flush(){report({phase:'verifying',received,total});}
  }));
  return new Response(stream,{status:response.status,statusText:response.statusText,headers:response.headers});
 };
}
export async function waitForUpdateExit(pids:number[],alive:(pid:number)=>boolean,pause:()=>Promise<unknown>,maxPolls=300){
 for(let i=0;i<maxPolls;i++){if(pids.every(pid=>!alive(pid)))return;await pause();}
 throw Error('Studio did not close in time. Reopen Studio manually to apply the verified update.');
}
const samePath=(a:string,b:string)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
const launcher=(root:string)=>path.join(root,'StudioLauncher.exe');
export function supportsRestart(root:string){
 return process.platform==='win32'&&process.ppid>0&&samePath(process.execPath,path.join(root,'runtime','node.exe'))&&fs.existsSync(launcher(root))&&fs.existsSync(path.join(root,'LOCAL-OFFLINE-INSTALLER.txt'));
}
function worker(root:string,args:string[]){const env={...process.env};delete env.NODE_OPTIONS;delete env.NODE_PATH;
 return fork(path.join(root,'scripts','update-workflow.ts'),args,{cwd:root,execPath:process.execPath,execArgv:['--import','tsx'],env,detached:true,windowsHide:true,stdio:['ignore','ignore','ignore','ipc']});
}
export function downloadWithProgress(root:string,version:string,report:(p:UpdateProgress)=>void):Promise<string>{
 return new Promise((resolve,reject)=>{
  const child=worker(root,['download',version]);let settled=false;
  const finish=(e:Error|null,v?:string)=>{if(settled)return;settled=true;clearTimeout(timer);e?reject(e):resolve(v!);};
  const timer=setTimeout(()=>{child.kill();finish(Error('Update download timed out. Please retry.'));},300000);
  child.on('message',(m:any)=>{if(m?.progress)report(m.progress);if(m?.version)finish(null,m.version);if(m?.error)finish(Error(m.error));});
  child.once('error',e=>finish(e));child.once('exit',()=>finish(Error('Update download worker closed unexpectedly.')));
 });
}
/** Old installed launcher exits when its backend exits. A detached helper waits
 * for both owned processes, then invokes the same immutable signed launcher. */
export async function prepareRestart(root:string){
 if(!supportsRestart(root)||!pendingVersion(root))throw Error('No verified compatible update is ready for this installed desktop.');
 await new Promise<void>((resolve,reject)=>{
  const child=worker(root,['restart',String(process.pid),String(process.ppid)]);let settled=false;
  const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);if(error){child.kill();reject(error);}else{child.unref();resolve();}};
  const timer=setTimeout(()=>finish(Error('Restart helper did not become ready.')),10000);
  child.on('message',(m:any)=>{if(m?.ready===true)finish();else if(m?.error)finish(Error(m.error));});
  child.once('error',finish);child.once('exit',()=>finish(Error('Restart helper stopped.')));
 });
}
type DesktopProcess={pid:number;started:string};
const powershell=()=>path.join(process.env.SystemRoot||'C:\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
function desktopProcessSnapshot(root:string):DesktopProcess[]{
 const script="$ErrorActionPreference='Stop'; @((Get-Process -Name electron -ErrorAction SilentlyContinue) | Where-Object { $_.Path -eq $env:STUDIO_OLD_ELECTRON } | ForEach-Object { @{pid=$_.Id;started=$_.StartTime.ToFileTimeUtc().ToString()} }) | ConvertTo-Json -Compress";
 const output=execFileSync(powershell(),['-NoProfile','-NonInteractive','-Command',script],{encoding:'utf8',windowsHide:true,timeout:8000,env:{...process.env,STUDIO_OLD_ELECTRON:path.join(root,'runtime','electron','electron.exe')}}).trim();
 if(!output)return [];
 const values=JSON.parse(output);return Array.isArray(values)?values:[values];
}
/** The old immutable launcher already requests a graceful close. On Windows
 * its five-second wait can leave Electron background processes behind.
 * Snapshot only this installed binary before shutdown, then match BOTH path
 * and creation time so unrelated programs or reused process IDs are untouched. */
export function closeDesktopSnapshot(executable:string,old:DesktopProcess[]){
 if(!old.length)return;
 // Get-Process -ErrorAction SilentlyContinue can still set the process exit
 // status to 1 on Windows PowerShell even when the old PID has already exited.
 // Explicitly return success after inspecting every exact path/time identity.
 // If a process exits between inspection and termination, recheck identity;
 // never treat a PID reused by another process as a cleanup target.
 const script=`$ErrorActionPreference='Stop';
 function Match-Old($item) {
   $p=Get-Process -Id $item.pid -ErrorAction SilentlyContinue;
   if(!$p){return $null};
   try { if(!$p.HasExited -and $p.Path -eq $env:STUDIO_OLD_ELECTRON -and $p.StartTime.ToFileTimeUtc().ToString() -eq $item.started){return $p} }
   catch { if($p.HasExited){return $null}; throw };
   return $null
 };
 $old=ConvertFrom-Json $env:STUDIO_OLD_PROCESSES;
 foreach($item in $old){
   $p=Match-Old $item;if(!$p){continue};
   try { Stop-Process -InputObject $p -ErrorAction Stop; if(!$p.WaitForExit(4000)){throw 'Old Studio desktop did not exit.'} }
   catch { if(Match-Old $item){throw}; continue };
   if(Match-Old $item){throw 'Old Studio desktop still running.'}
 };
 exit 0`;
 execFileSync(powershell(),['-NoProfile','-NonInteractive','-Command',script],{encoding:'utf8',windowsHide:true,timeout:20000,env:{...process.env,STUDIO_OLD_ELECTRON:executable,STUDIO_OLD_PROCESSES:JSON.stringify(old)}});
}
function closeOldDesktop(root:string,old:DesktopProcess[]){closeDesktopSnapshot(path.join(root,'runtime','electron','electron.exe'),old);}
function alive(pid:number){try{process.kill(pid,0);return true;}catch(e:any){if(e?.code==='ESRCH')return false;throw e;}}
async function main(){
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
 try{
  if(!process.send)throw Error('Studio worker requires its local supervisor.');
  if(process.argv[2]==='download'){
   globalThis.fetch=trackUpdateFetch(globalThis.fetch,(progress)=>process.send?.({progress}));
   const version=await downloadPending(root,process.argv[3]);process.send({version},()=>process.disconnect?.());
  }else if(process.argv[2]==='restart'){
   const backend=Number(process.argv[3]),parent=Number(process.argv[4]);
   if(!Number.isSafeInteger(backend)||backend!==process.ppid||!Number.isSafeInteger(parent)||parent<=0||parent===backend||!supportsRestart(root)||!pendingVersion(root))throw Error('Invalid restart supervisor.');
   const oldDesktop=desktopProcessSnapshot(root);
   process.send({ready:true},()=>process.disconnect?.());
   await waitForUpdateExit([backend,parent],alive,()=>sleep(200));
   closeOldDesktop(root,oldDesktop);
   // Give the exiting launcher a moment to release its instance mutex.
   await sleep(300);
   const child=spawn(launcher(root),[],{cwd:root,detached:true,windowsHide:true,stdio:'ignore',shell:false});
   await new Promise<void>((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();
  }else throw Error('Unknown Studio update worker action.');
 }catch(e){const error=e instanceof Error?e.message:String(e);if(process.connected)process.send?.({error},()=>process.disconnect?.());else console.error(error);process.exitCode=1;}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))void main();
