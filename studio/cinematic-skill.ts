import {validateBlenderShot,shotDimensions,shotDialogueCues,type BlenderShot} from './blender-shot';
import {validateBlenderClipManifest,type BlenderClipManifest,drawBlenderClipFrame} from './blender-clip';
import type {StudioCanvasContext} from './types';
import type {BlenderDialogueTrack} from './blender-dialogue';
export const CINEMATIC_SKILL_ID='standard-pro-cinematic-v1';
const planStart='/* STUDIO_CINEMATIC_SHOTS_BEGIN',planEnd='STUDIO_CINEMATIC_SHOTS_END */';
const assetStart='/* STUDIO_CINEMATIC_ASSETS_BEGIN */',assetEnd='/* STUDIO_CINEMATIC_ASSETS_END */';
export type CinematicSkillShot={id:string;start:number;shot:BlenderShot};
export type CinematicSkillResult={id:string;manifest:BlenderClipManifest;dialogue?:{file:string;duration:number}};
export type CinematicSkillAssets={clips:Record<string,BlenderClipManifest>;requiredImages:string[];dialogue:BlenderDialogueTrack[]};
function extract(source:string,a:string,b:string){
 const first=source.indexOf(a),last=source.indexOf(b);
 if(first<0&&last<0)return null;
 if(first<0||last<first||source.indexOf(a,first+a.length)>=0||source.indexOf(b,last+b.length)>=0)throw Error('Invalid or duplicate cinematic skill block.');
 return {start:first+a.length,end:last,content:source.slice(first+a.length,last)};
}
export function readCinematicSkillPlan(source:string):CinematicSkillShot[]|null{
 const block=extract(source,planStart,planEnd);if(!block)return null;
 if(!extract(source,assetStart,assetEnd))throw Error('Cinematic code requires one generated-assets block.');
 if(block.content.length>300_000)throw Error('Cinematic shot plan exceeds 300 KB; simplify your scene meshes.');
 let raw:unknown;try{raw=JSON.parse(block.content);}catch{throw Error('Cinematic skill shot plan must be strict JSON.');}
 if(!Array.isArray(raw)||raw.length<1||raw.length>48)throw Error('Use 1 to 48 Blender shots per cinematic code part.');
 const used=new Set<string>();const plan=raw.map((entry:CinematicSkillShot)=>{
  if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).length!==3||Object.keys(entry).some(k=>!['id','start','shot'].includes(k))||typeof entry.id!=='string'||!(/^[a-z][a-z0-9_-]{0,31}$/).test(entry.id)||used.has(entry.id)||['constructor','prototype','__proto__'].includes(entry.id)||!Number.isFinite(entry.start)||entry.start<0||entry.start>14396)throw Error('Invalid cinematic shot ID or start time.');
  used.add(entry.id);const shot=validateBlenderShot(entry.shot);
  if(shot.mode!=='clip')throw Error('Cinematic skill uses real moving Blender clips only.');
  return {id:entry.id,start:entry.start,shot};
 }).sort((a,b)=>a.start-b.start);
 for(let i=1;i<plan.length;i++)if(plan[i].start<plan[i-1].start+plan[i-1].shot.seconds-1e-8)throw Error('Cinematic shots must not overlap. Set exact non-overlapping scene starts.');
 return plan;
}
export function makeCinematicSkillAssets(plan:readonly CinematicSkillShot[],results:readonly CinematicSkillResult[]):CinematicSkillAssets{
 if(plan.length!==results.length)throw Error('Cinematic shot results do not match the plan.');
 const clips:Record<string,BlenderClipManifest>=Object.create(null),requiredImages:string[]=[],dialogue:BlenderDialogueTrack[]=[];
 for(const p of plan){
  const r=results.find(x=>x.id===p.id);if(!r)throw Error('Missing rendered cinematic shot: '+p.id);
  const m=validateBlenderClipManifest(r.manifest),[w,h]=shotDimensions(p.shot.resolution,p.shot.aspectRatio);
  if(m.width!==w||m.height!==h||m.fps!==p.shot.fps||m.frameCount!==p.shot.seconds*p.shot.fps)throw Error('Rendered cinematic shot settings do not match the requested plan.');
  clips[p.id]=m;for(const page of m.pages)if(!requiredImages.includes(page))requiredImages.push(page);
  if((shotDialogueCues(p.shot).length>0)!==!!r.dialogue)throw Error('Rendered cinematic speech does not match the shot plan.');
  if(r.dialogue){if(!/^speech-[a-f0-9]{64}\.wav$/.test(r.dialogue.file)||r.dialogue.duration!==p.shot.seconds)throw Error('Invalid rendered cinematic dialogue.');dialogue.push({file:r.dialogue.file,start:p.start,duration:r.dialogue.duration});}
 }
 return {clips,requiredImages,dialogue};
}
export function replaceCinematicSkillAssets(source:string,data:CinematicSkillAssets):string{
 const range=extract(source,assetStart,assetEnd);if(!range)throw Error('Missing generated cinematic asset block.');
 return source.slice(0,range.start)+' '+JSON.stringify(data)+' '+source.slice(range.end);
}
export function drawSkillShot(ctx:StudioCanvasContext,assets:Record<string,unknown>|undefined,creative:{clips:Record<string,unknown>},id:string,sceneTime:number,x:number,y:number,w:number,h:number){
 const manifest=creative.clips[id];if(!manifest)throw Error('Cinematic shot not prepared: '+id+'. Click Save & Make Video.');
 drawBlenderClipFrame(ctx,assets,validateBlenderClipManifest(manifest),sceneTime,x,y,w,h,false);
}

