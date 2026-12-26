import type {SceneDefinition,TransitionType} from './types';
export const TRANSITIONS=['cut','crossfade','slideLeft','slideRight','slideUp','zoomBlur','wipeLeft','flash'] as const;
export type SceneMetadata=Omit<SceneDefinition,'render'> & {transitionIn:TransitionType;transitionDuration:number};
export function effectiveTransition(scene:Pick<SceneDefinition,'duration'|'transitionIn'|'transitionDuration'>,index:number){
 const type=scene.transitionIn??'crossfade';
 if(!(TRANSITIONS as readonly string[]).includes(type))throw Error('Unsupported scene transition: '+String(type));
 const requested=scene.transitionDuration;
 if(requested!==undefined&&(!Number.isFinite(requested)||requested<0||type!=='cut'&&requested>scene.duration))throw Error('Invalid transition duration; it must fit within the incoming scene.');
 if(index===0||type==='cut'||requested===0)return {transitionIn:'cut' as const,transitionDuration:0};
 return {transitionIn:type,transitionDuration:requested??Math.min(.55,scene.duration)};
}
export function validateSceneMetadata(raw:unknown,total:number):SceneMetadata[]{
 if(!Array.isArray(raw)||raw.length<1||raw.length>600)throw Error('Video code must export 1 to 600 valid scenes.');
 const ids=new Set<string>();let duration=0;
 const result=raw.map((value,index)=>{
  const s=value as SceneDefinition;if(!s||typeof s.id!=='string'||!s.id.trim()||s.id.length>120||ids.has(s.id)||typeof s.title!=='string'||!s.title.trim()||s.title.length>240||!Number.isFinite(s.duration)||s.duration<=0)throw Error('Invalid or duplicate scene metadata at scene '+(index+1)+'.');
  ids.add(s.id);duration+=s.duration;
  const transition=effectiveTransition(s,index);return {id:s.id,title:s.title,duration:s.duration,...transition,...(typeof s.note==='string'?{note:s.note.slice(0,300)}:{})};
 });
 if(!Number.isFinite(total)||Math.abs(duration-total)>1e-6)throw Error('Scene durations must add up exactly to the video duration.');
 return result;
}
export function frameTime(time:number,fps:number,duration:number){
 if(!Number.isFinite(time)||!Number.isFinite(fps)||fps<=0||!Number.isFinite(duration)||duration<=0)throw Error('Invalid frame time or video settings.');
 const frames=Math.max(1,Math.round(duration*fps));
 const index=Math.max(0,Math.min(frames-1,Math.floor(Math.max(0,time)*fps+1e-7)));
 return {index,time:index/fps,frames,encodedDuration:frames/fps};
}
export function validateRequiredReferences(slots:readonly number[]|undefined,assets:Record<string,unknown>|undefined){
 if(!slots?.length)return;
 for(const slot of slots){
  if(!Number.isInteger(slot)||slot<1||slot>20)throw Error('Required reference slot must be 1 to 20.');
  const image=(Array.isArray(assets?.references)?assets!.references[slot-1]:slot===1?assets?.reference:undefined) as {width?:number;height?:number}|null|undefined;
  if(!image||!Number.isFinite(image.width)||!Number.isFinite(image.height)||image.width!<=0||image.height!<=0)throw Error('Reference image #'+slot+' is required by this video. Add it to the same project before preview or export.');
 }
}

export function validateRequiredImages(names:readonly string[]|undefined,assets:Record<string,unknown>|undefined){
 for(const name of names??[]){if(!assets||!Object.hasOwn(assets,name))throw Error('Required shared image is missing: '+name+'. Add the image or use a numbered reference slot.');}
}