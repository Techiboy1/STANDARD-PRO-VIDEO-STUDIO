import {validateProjectBundle} from '../studio/schema';
import {buildTimelineSpans} from '../studio/engine';
import {previewSize,type PerformanceMode} from '../studio/performance';
import {validateSceneMetadata} from '../studio/scene-contract';
import {synthesizeProjectAudio,encodeWav} from '../studio/audio';
import type {CompiledProjectModule} from './types';
import {fetchStreamedPage,type ReferenceEntry,type SharedImageEntry,type StreamedImageEntry} from './reference-gallery';
import type {LipSyncTrack} from '../studio/lip-sync';
import type {StudioCanvasContext} from '../studio/types';
export type PreviewCode={slug:string;modules:Record<string,string>;trusted:boolean;digest:string;assetDigest:string};
export async function startProtectedPreview(code:PreviewCode,reference:ReferenceEntry[],onError:(message:string)=>void,shared:SharedImageEntry[]=[]):Promise<CompiledProjectModule>{
 const workerResponse=await fetch('/studio-preview-worker.js',{cache:'no-store'});if(!workerResponse.ok)throw Error('Protected preview engine is unavailable.');
 const workerSource=await workerResponse.text();
 const iframe=document.createElement('iframe');iframe.setAttribute('sandbox','allow-scripts');iframe.title='Protected Studio preview';iframe.style.display='none';
 let disposed=false,pending:string|null=null,latest:{ctx:StudioCanvasContext;time:number;captions:boolean;mode:PerformanceMode}|null=null,active:{ctx:StudioCanvasContext;time:number;captions:boolean;mode:PerformanceMode}|null=null,ready=false;
 const send=(m:object)=>{if(!disposed)iframe.contentWindow?.postMessage(m,'*')};
 const allowedPages=new Map(shared.filter((e):e is StreamedImageEntry=>'streamed' in e).map(e=>[e.name,e]));let pageRequests=0;
 let timer:ReturnType<typeof setTimeout>|undefined;
 let rejectReady:(reason:Error)=>void=()=>{};
 const dispose=()=>{if(disposed)return;send({type:'stop'});disposed=true;clearTimeout(timer);window.removeEventListener('message',receive);iframe.remove();pending=null;latest=null;active=null;};
 const request=()=>{if(disposed||pending||!latest||!ready)return;active=latest;latest=null;pageRequests=0;pending=crypto.randomUUID();send({type:'frame',request:pending,time:active.time,captions:active.captions,mode:active.mode});};
 let resolveReady:(mod:CompiledProjectModule)=>void=()=>{};
 const receive=(event:MessageEvent)=>{
  if(disposed||event.source!==iframe.contentWindow)return;const data=event.data;if(!data||typeof data!=='object')return;
  if(data.type==='sandbox-ready'&&!ready&&!pending){pending=crypto.randomUUID();send({type:'start',request:pending,modules:code.modules,workerSource,reference,shared,id:code.slug,title:code.slug,fps:25});return;}
  if(data.request!==pending)return;
  if(ready&&data.type==='page'){const entry=allowedPages.get(data.name),req=pending;if(!entry||++pageRequests>4){onError('Invalid generated page request.');dispose();return;}void fetchStreamedPage(code.slug,entry).then(blob=>{if(!disposed&&pending===req)send({type:'page-data',request:req,name:entry.name,blob});}).catch(e=>{if(!disposed&&pending===req){onError(String(e instanceof Error?e.message:e));dispose();}});return;}
  if(data.type==='error'){
   const message=String(data.error||'Protected preview failed.').slice(0,500);
   if(!ready)rejectReady(Error(message));else onError(message);dispose();return;
  }
  if(data.type==='ready'&&!ready){
   try{
    const validated=validateProjectBundle(data.config,data.cues);
    if(validated.config.id!==code.slug)throw Error('Invalid preview project identity.');
    const w=data.preview?.width,h=data.preview?.height;if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>960||h>960)throw Error('Invalid preview dimensions.');
    const sceneList=validateSceneMetadata(data.scenes,validated.config.durationSeconds).map(s=>({...s,render:()=>{}}));
    pending=null;ready=true;clearTimeout(timer);
    resolveReady({config:validated.config,subtitles:validated.subtitles,scenes:sceneList,buildTimelineSpans,synthesizeProjectAudio,encodeWav,previewDimensions:{width:w,height:h},dispose,exportTrusted:code.trusted,previewDigest:code.digest,previewAssetDigest:code.assetDigest,
     setLipSync:(track: LipSyncTrack)=>send({type:'timing',track:{fps:track.fps,frames:track.frames}}),
     renderProjectFrame:(ctx,project,time,options)=>{latest={ctx,time,captions:project.config.subtitles.enabled,mode:options?.previewMode??'balanced'};request();}
    });
   }catch(e){rejectReady(e instanceof Error?e:Error('Invalid preview metadata.'));dispose();}
   return;
  }
  if(ready&&data.type==='frame'){
   pending=null;
   if(data.frame instanceof ImageBitmap){try{if(active)active.ctx.drawImage?.(data.frame,0,0,data.frame.width,data.frame.height);}finally{data.frame.close();}}
   active=null;request();
  }
 };
 return new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;window.addEventListener('message',receive);iframe.src='/studio-preview-sandbox';document.body.appendChild(iframe);timer=setTimeout(()=>{reject(Error('Protected preview timed out.'));dispose()},40000);});
}
