declare const __STUDIO_DESKTOP_PREVIEW__:boolean;
import * as studio from '../studio';
import {validateProjectBundle} from '../studio/schema';
import {validateSceneMetadata,validateRequiredReferences,validateRequiredImages} from '../studio/scene-contract';
import {previewDimensions} from './model';
import {previewSize,parsePerformanceMode} from '../studio/performance';
import type {LoadedProject} from '../studio/types';
import {DiskPageCache,DISK_PAGE_NAME,DISK_PAGE_MAX} from '../studio/disk-page-cache';
type WorkerApi={postMessage:(message:unknown,transfer?:Transferable[])=>void;onmessage:((ev:MessageEvent)=>void)|null};
const scope=self as unknown as WorkerApi;
let lipSync:studio.LipSyncTrack|undefined;let sharedImages:Record<string,ImageBitmap>=Object.create(null);
let pageCache:DiskPageCache<ImageBitmap>|null=null,frameAssets:Record<string,unknown>=Object.create(null),activeRequest:string|null=null;
let pendingPage:{name:string;resolve:(b:Blob)=>void}|null=null;
let project:LoadedProject|null=null,canvas:OffscreenCanvas|null=null,references:Array<ImageBitmap|null>=Array(studio.MAX_REFERENCE_IMAGES).fill(null);
function evaluate(modules:Record<string,string>,id:string,title:string,fps:number){
 const cached=new Map<string,{exports:any}>();
 const allowed=['project.config.ts','scenes.ts','subtitles.ts'];
 const api=Object.freeze({...studio,synthesizeProjectAudio:undefined,encodeWav:undefined});
 const load=(name:string):any=>{
  if(!allowed.includes(name)||typeof modules[name]!=='string')throw Error('Only Studio helpers and three project files may be imported.');
  if(cached.has(name))return cached.get(name)!.exports;
  const m={exports:{}};cached.set(name,m);
  const requireLocal=(specifier:string)=>{
   if(specifier==='../../studio'||specifier==='../../studio/index.ts')return api;
   if(specifier.startsWith('./'))return load(specifier.slice(2));throw Error('External imports are not supported in Demo Mode.');
  };
  new Function('require','module','exports','"use strict";\n'+modules[name])(requireLocal,m,m.exports);
  return m.exports;
 };
 const scenesModule=load('scenes.ts');
 const scenes=scenesModule.scenes;
 if(!Array.isArray(scenes)||!scenes.length||scenes.length>600||scenes.some(s=>!s||typeof s.render!=='function'||!Number.isFinite(s.duration)||s.duration<=0))throw Error('Video code must export valid scenes.');
 const raw=modules['project.config.ts']?load('project.config.ts').projectConfig:scenesModule.projectConfig;
 if(!raw)throw Error('Video code must export projectConfig (or supply the config file).');
 const config={...raw,...(scenesModule.studioMotionTracks?{motionTracks:studio.validateMotionTracks(scenesModule.studioMotionTracks)}:{}),id};
 const cues=modules['subtitles.ts']?load('subtitles.ts').subtitles:scenesModule.subtitles??[];
 const validated=validateProjectBundle(config,cues);
 if(!__STUDIO_DESKTOP_PREVIEW__&&validated.config.audio.blenderDialogue?.length)throw Error('Pre-rendered Blender dialogue requires desktop Studio and its local audio assets.');
 const metadata=validateSceneMetadata(scenes,validated.config.durationSeconds);
 validateRequiredReferences(validated.config.requiredReferences,studio.referenceAssets(references));validateRequiredImages(validated.config.requiredImages,frameAssets);
 project={config:validated.config,subtitles:validated.subtitles,scenes:scenes.map((s:any,i:number)=>({...s,...metadata[i]}))};
 const size=previewDimensions(project.config.width,project.config.height);
 canvas=new OffscreenCanvas(size.width,size.height);
 return {config:project.config,cues:project.subtitles,scenes:metadata,preview:size};
}
scope.onmessage=async(event)=>{
 const message=event.data;
 try{
  if(message.type==='page-data'&&pendingPage&&message.request===activeRequest&&message.name===pendingPage.name&&message.blob instanceof Blob){const waiting=pendingPage;pendingPage=null;waiting.resolve(message.blob);return;}
  if(message.type==='prepare'){
   pageCache?.clear();pageCache=null;frameAssets=Object.create(null);
   lipSync=undefined;Object.values(sharedImages).forEach(b=>b.close());sharedImages=Object.create(null);references.forEach(b=>b?.close());references=Array(studio.MAX_REFERENCE_IMAGES).fill(null);
   const entries=message.reference instanceof Blob?[{slot:1,blob:message.reference}]:message.reference??[];
   if(!Array.isArray(entries)||entries.length>studio.MAX_REFERENCE_IMAGES)throw Error('Invalid reference gallery.');
   try{for(const entry of entries){
    const slot=studio.referenceSlot(entry.slot);if(references[slot-1]||!(entry.blob instanceof Blob)||entry.blob.size>studio.MAX_REFERENCE_BYTES||entry.blob.type!=='image/png')throw Error('Invalid reference image.');
    const image=await createImageBitmap(entry.blob);references[slot-1]=image;if(image.width>1600||image.height>1600)throw Error('Reference is too large.');
   }}catch(e){references.forEach(b=>b?.close());references=Array(studio.MAX_REFERENCE_IMAGES).fill(null);throw e;}
   const named=message.shared??[];if(!Array.isArray(named)||named.length>DISK_PAGE_MAX+64)throw Error('Invalid shared image list.');
   const pages=new Map<string,{width:number;height:number;size:number}>();let total=0;for(const entry of named){if(entry.streamed===true){if(!__STUDIO_DESKTOP_PREVIEW__||!DISK_PAGE_NAME.test(entry.name)||pages.has(entry.name)||Object.hasOwn(sharedImages,entry.name)||!Number.isInteger(entry.width)||!Number.isInteger(entry.height)||entry.width<1||entry.height<1||entry.width>3840||entry.height>3840||!Number.isInteger(entry.size)||entry.size<33||entry.size>20*1024*1024)throw Error('Invalid generated page list.');pages.set(entry.name,entry);continue;}if(typeof entry.name!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_. -]{0,120}\.(png|jpe?g|webp)$/i.test(entry.name)||Object.hasOwn(sharedImages,entry.name)||!(entry.blob instanceof Blob)||entry.blob.size>20*1024*1024||(total+=entry.blob.size)>100*1024*1024||!['image/png','image/jpeg','image/webp'].includes(entry.blob.type))throw Error('Invalid shared image.');
    const bitmap=await createImageBitmap(entry.blob);if(bitmap.width>4096||bitmap.height>4096||bitmap.width*bitmap.height>3840*3840){bitmap.close();throw Error('Shared image exceeds pixel limit: '+entry.name);}sharedImages[entry.name]=bitmap;
   }
   frameAssets=Object.assign(Object.create(null),sharedImages,studio.referenceAssets(references));pageCache=new DiskPageCache([...pages.keys()],async name=>{const p=pages.get(name)!;if(!activeRequest)throw Error('No active frame.');const blob=await new Promise<Blob>(resolve=>{pendingPage={name,resolve};scope.postMessage({type:'page',request:activeRequest,name});});if(blob.type!=='image/png'||blob.size!==p.size)throw Error('Invalid generated page.');const b=await createImageBitmap(blob);if(b.width!==p.width||b.height!==p.height){b.close();throw Error('Invalid generated page dimensions.');}return b;},bitmap=>bitmap.close());pageCache.attach(frameAssets);
   const data=evaluate(message.modules,message.id,message.title,message.fps);
   scope.postMessage({type:'ready',request:message.request,...data});return;
  }
  if(message.type==='timing'&&project){const t=message.track;if(t&&t.fps===studio.LIP_SYNC_FPS&&t.frames instanceof Uint8Array&&t.frames.length===Math.ceil(Math.round(project.config.durationSeconds*24000)/480))lipSync=t;return;}
  if(message.type==='frame'&&project&&canvas){
   const size=previewSize(project.config.width,project.config.height,parsePerformanceMode(message.mode));if(canvas.width!==size.width||canvas.height!==size.height)canvas=new OffscreenCanvas(size.width,size.height);
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');
   const view=typeof message.captions==='boolean'?{...project,config:{...project.config,subtitles:{...project.config.subtitles,enabled:message.captions}}}:project;
   activeRequest=message.request;const draw=()=>studio.renderProjectFrame(ctx as unknown as studio.StudioCanvasContext,view,Math.max(0,Math.min(project!.config.durationSeconds,Number(message.time)||0)),{overrideWidth:canvas!.width,overrideHeight:canvas!.height,assets:frameAssets,lipSync});try{if(pageCache)await pageCache.frame(draw,()=>{canvas!.width=canvas!.width;});else draw();}finally{activeRequest=null;pendingPage=null;}
   const frame=canvas.transferToImageBitmap();scope.postMessage({type:'frame',request:message.request,frame},[frame]);return;
  }
 }catch(e){scope.postMessage({type:'error',request:message.request,error:e instanceof Error?e.message.slice(0,500):'Preview failed.'})}
};



