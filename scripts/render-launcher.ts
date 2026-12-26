import { spawn } from 'node:child_process';
import path from 'node:path';
import { ROOT_DIR } from './project-loader';
import type { RenderOptions,RenderProgressEvent } from './render-core';

const phases=new Set(['preparing','audio','rendering','encoding','verifying','done','error','cancelled']);
export function runRenderWorker(options:RenderOptions):Promise<void> {
  return new Promise((resolve,reject)=>{
    if(options.signal?.aborted) return reject(new Error('Render cancelled.'));
    const env:NodeJS.ProcessEnv={};
    const allowed=new Set(['path','systemroot','windir','temp','tmp','userprofile','localappdata','appdata','comspec','pathext','programfiles','programfiles(x86)']);
    for(const [key,value] of Object.entries(process.env)) if(allowed.has(key.toLowerCase()))env[key]=value;
    const child=spawn(process.execPath,['--max-old-space-size=1024','--import','tsx',path.join(ROOT_DIR,'scripts','render-worker.ts'),
      options.slug,options.preset??'balanced',options.fpsOverride===undefined?'':String(options.fpsOverride),options.codec??'h264',options.expectedAssetDigest??'',options.performance??'balanced'],
      {cwd:ROOT_DIR,env,windowsHide:true,stdio:['ignore','ignore','ignore','ipc']});
    let terminal=false, cancellation:ReturnType<typeof setTimeout>|undefined;
    const cancel=()=>{
      if(child.connected) child.send('cancel',()=>{});
      cancellation??=setTimeout(()=>{if(child.exitCode===null && child.signalCode===null)child.kill();},15_000);
    };
    const deadline=setTimeout(cancel,12*60*60*1000);
    const cleanup=()=>{clearTimeout(deadline);if(cancellation)clearTimeout(cancellation);options.signal?.removeEventListener('abort',cancel);};
    options.signal?.addEventListener('abort',cancel,{once:true});
    if(options.signal?.aborted)cancel();
    child.on('message',raw=>{
      if(!raw||typeof raw!=='object')return;
      const ev=raw as RenderProgressEvent;
      if(!phases.has(ev.phase)||typeof ev.message!=='string'||ev.message.length>4000||!Number.isFinite(ev.percent))return;
      if(['done','error','cancelled'].includes(ev.phase))terminal=true;
      options.onProgress?.(ev);
    });
    child.once('error',()=>{cleanup();reject(new Error('Render worker could not start.'));});
    child.once('close',code=>{cleanup();if(code===0&&terminal)resolve();else reject(new Error('Render worker stopped.'));});
  });
}
