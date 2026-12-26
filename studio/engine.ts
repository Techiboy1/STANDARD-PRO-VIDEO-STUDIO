import {clamp} from './easing';
import {motionAt} from './cinematic';
import {resolveSpeakerMouth,withMouthContext,type LipSyncTrack} from './lip-sync';
import {drawSubtitles} from './text';
import {activeDialogue} from './dialogue';
import {expressionForSpeaker} from './emotion';
import {renderTransition} from './transitions';
import {effectiveTransition,frameTime,validateRequiredReferences,validateRequiredImages} from './scene-contract';
import type {LoadedProject,SceneDefinition,StudioCanvasContext,TimelineSceneSpan} from './types';
export function buildTimelineSpans(scenes:SceneDefinition[]):TimelineSceneSpan[]{
 let cursor=0;return scenes.map((scene,index)=>{if(!Number.isFinite(scene.duration)||scene.duration<=0)throw Error('Invalid scene duration.');const start=cursor,end=start+scene.duration;cursor=end;return {index,scene,start,end};});
}
type LayerSurface={image:unknown;ctx:StudioCanvasContext};
type NativeCanvas={width:number;height:number;getContext:(kind:'2d')=>unknown};
type CanvasContext=StudioCanvasContext & {canvas?:NativeCanvas};
const layerCache=new WeakMap<object,{w:number;h:number;pair:[LayerSurface,LayerSurface]}>();
function layers(ctx:StudioCanvasContext,w:number,h:number):[LayerSurface,LayerSurface]{
 const cached=layerCache.get(ctx as object);if(cached&&cached.w===w&&cached.h===h)return cached.pair;
 const canvas=(ctx as CanvasContext).canvas;
 if(!canvas)throw Error('This renderer cannot create isolated transition layers.');
 const Ctor=canvas.constructor as unknown as new(w:number,h:number)=>NativeCanvas;
 const make=():LayerSurface=>{let image:NativeCanvas;try{image=new Ctor(w,h)}catch{throw Error('The current canvas does not support isolated scene transitions.');}const context=image.getContext('2d') as StudioCanvasContext|null;if(!context)throw Error('Could not allocate transition surface.');return {image,ctx:context};};
 const pair:[LayerSurface,LayerSurface]=[make(),make()];layerCache.set(ctx as object,{w,h,pair});return pair;
}
/** One deterministic frame clock and composition for preview and native export. */
export function renderProjectFrame(ctx:StudioCanvasContext,project:LoadedProject,timeSeconds:number,options?:{overrideWidth?:number;overrideHeight?:number;assets?:Record<string,unknown>;lipSync?:LipSyncTrack}):void{
 const {config,scenes,subtitles}=project, width=config.width,height=config.height,targetW=options?.overrideWidth??width,targetH=options?.overrideHeight??height;
 validateRequiredReferences(config.requiredReferences,options?.assets);validateRequiredImages(config.requiredImages,options?.assets);
 const sampled=frameTime(timeSeconds,config.fps,config.durationSeconds),time=sampled.time;
 const spans=buildTimelineSpans(scenes);if(!spans.length)throw Error('No scenes defined.');
 let activeIdx=spans.length-1;for(let i=0;i<spans.length;i++)if(time<spans[i].end-1e-9){activeIdx=i;break;}
 const current=spans[activeIdx],prev=activeIdx>0?spans[activeIdx-1]:null,localTime=clamp(time-current.start,0,current.scene.duration);
 const transition=effectiveTransition(current.scene,activeIdx);
 const drawSpan=(target:StudioCanvasContext,span:TimelineSceneSpan,timeLocal:number,globalTime:number)=>{
  const safeLocal=clamp(timeLocal,0,span.scene.duration),progress=safeLocal/span.scene.duration;
  const mouthForSpeaker=(speaker?:string)=>resolveSpeakerMouth(subtitles,globalTime,options?.lipSync,speaker);
  target.save();try{
   withMouthContext(target,mouthForSpeaker,()=>span.scene.render({ctx:target,width,height,time:globalTime,sceneTime:safeLocal,progress,sceneDuration:span.scene.duration,config,frameIndex:frameTime(globalTime,config.fps,config.durationSeconds).index,
    dialogue:activeDialogue(subtitles,globalTime),assets:options?.assets,mouthForSpeaker,emotionForSpeaker:(speaker,fallback)=>expressionForSpeaker(subtitles,globalTime,speaker,fallback),motion:(id,fallback)=>{const track=config.motionTracks?.find(t=>t.id===id);if(track)return motionAt(track.keys,globalTime);if(fallback!==undefined)return fallback;throw Error('Missing motion track: '+id+'. Add the track or provide a deliberate fallback.');}}));
  }finally{target.restore();}
 };
 ctx.save();try{
  if(targetW!==width||targetH!==height)ctx.scale(targetW/width,targetH/height);
  ctx.fillStyle=config.backgroundColor;ctx.fillRect(0,0,width,height);
  if(prev&&localTime<transition.transitionDuration&&transition.transitionIn!=='cut'){
   if(!ctx.drawImage)throw Error('Canvas image compositing unavailable for transition.');
   const [out,incoming]=layers(ctx,Math.round(targetW),Math.round(targetH));
   // The outgoing frame freezes at its actual last sample, so it never reads
   // an incoming scene's dialogue, motion or frameIndex during the blend.
   const outgoingTime=Math.max(prev.start,Math.ceil((prev.end-1e-9)*config.fps)/config.fps-1/config.fps);
   const prepare=(layer:LayerSurface,span:TimelineSceneSpan,sample:number)=>{const c=layer.ctx;(c as any).reset?.();c.save();try{c.clearRect(0,0,targetW,targetH);c.scale(targetW/width,targetH/height);c.fillStyle=config.backgroundColor;c.fillRect(0,0,width,height);drawSpan(c,span,sample-span.start,sample);}finally{c.restore();}};
   prepare(out,prev,outgoingTime);prepare(incoming,current,time);
   renderTransition(ctx,width,height,transition.transitionIn,localTime/transition.transitionDuration,()=>ctx.drawImage!(out.image,0,0,width,height),()=>ctx.drawImage!(incoming.image,0,0,width,height));
  }else drawSpan(ctx,current,localTime,time);
  drawSubtitles(ctx,width,height,time,subtitles,config.subtitles);
 }finally{ctx.restore();}
}
