import type {StudioCanvasContext,SubtitleCue} from './types';
export const LIP_SYNC_FPS=50;
export type MouthShape='closed'|'open'|'round'|'wide'|'narrow';
export interface MouthPose {open:number;shape:MouthShape}
export interface LipSyncTrack {fps:number;frames:Uint8Array;alignment?:{mode:'acoustic'|'hybrid'|'phoneme';alignedFrames:number;fallbackFrames:number}}
const closed:MouthPose={open:0,shape:'closed'};
const shapes:MouthShape[]=['closed','open','round','wide','narrow'];
/** Deterministic, language-independent acoustic pose estimate from 20ms of speech-only PCM.
 * The shape is an approximation, not phoneme recognition. Silence is never animated. */
export function classifyMouthFrame(samples:Int16Array):number{
 if(!samples.length)return 0;
 let sum=0,low=0,mid=0,le=0,me=0,he=0,crossings=0,prev=0;
 for(let i=0;i<samples.length;i++){
  const v=samples[i]/32768;sum+=v*v;
  low+=.123*(v-low);mid+=.36*(v-mid);
  le+=low*low;me+=(mid-low)**2;he+=(v-mid)**2;
  if((v>0)!==(prev>0))crossings++;prev=v;
 }
 const rms=Math.sqrt(sum/samples.length);
 if(rms<.007)return 0;
 const strength=Math.min(15,Math.max(2,Math.round(15*Math.sqrt(Math.min(1,(rms-.006)/.15)))));
 const bright=he/(le+me+he+1e-10),middle=me/(le+me+1e-10);
 const zcr=crossings/samples.length;
 const shape=bright>.35||zcr>.24?4:middle>.42?3:middle<.13&&bright<.08?2:1;
 return (shape<<4)|strength;
}
/** 0 closes the lips for a measured bilabial/silence; 255 explicitly falls back to PCM. */
export function applyAlignedMouthPose(acoustic:number,pose:number):number{
 if(pose!==255&&(!Number.isInteger(pose)||pose<0||pose>4))throw Error('Invalid measured viseme pose.');
 if(!acoustic||pose===0)return 0;
 return pose===255?acoustic:(pose<<4)|(acoustic&15);
}
export function mouthAt(track:LipSyncTrack,time:number):MouthPose{
 if(!Number.isFinite(time)||time<0)return closed;
 const index=Math.floor(time*track.fps),code=track.frames[index]??0;
 if(!code||!shapes[code>>4])return closed;
 const next=track.frames[index+1]??0;
 const strength=code&15,blend=next?time*track.fps-index:0;
 return {shape:shapes[code>>4],open:(strength+((next&15)-strength)*blend)/15};
}
/** Browser-safe wire decoding, bounded by the project's duration. */
export function decodeLipSync(raw:unknown,duration:number):LipSyncTrack{
 const value=raw as {fps?:unknown;frames?:unknown};
 if(!value||value.fps!==LIP_SYNC_FPS||typeof value.frames!=='string'||!Number.isFinite(duration)||duration<1||duration>14400)throw Error('Invalid speech timing data.');
 const expected=Math.ceil(Math.round(duration*24000)/480);
 if(value.frames.length!==Math.ceil(expected/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(value.frames))throw Error('Invalid speech timing length.');
 const bytes=Uint8Array.from(atob(value.frames),c=>c.charCodeAt(0));
 if(bytes.length!==expected||bytes.some(v=>v!==0&&((v>>4)<1||(v>>4)>4||(v&15)===0)))throw Error('Invalid speech timing frames.');
 return {fps:LIP_SYNC_FPS,frames:bytes};
}
/** Explicit names are mandatory when multiple dialogue speakers exist. */
export function resolveSpeakerMouth(cues:readonly SubtitleCue[],time:number,track?:LipSyncTrack,speaker?:string):MouthPose{
 const cue=cues.find(c=>c.voice&&time>=c.start&&time<c.end);
 if(!cue)return closed;
 if(speaker!==undefined){if(cue.speaker!==speaker)return closed;}
 else if(cues.some(c=>c.voice&&c.speaker!==cue.speaker))return closed;
 if(track)return mouthAt(track,time);
 // Browser-only demo: local browser TTS has no PCM access; estimate from cue.
 const t=time-cue.start,remaining=cue.end-time;
 const envelope=Math.min(1,t/.035,remaining/.06);
 return {shape:shapes[1+Math.floor(t*9)%3],open:Math.max(0,envelope*(.24+.58*Math.abs(Math.sin(t*21))))};
}
type MouthResolver=(speaker?:string)=>MouthPose;
const frameContext=new WeakMap<object,MouthResolver>();
/** Scope a pose resolver to this frame and drawing context; no global speaker leakage. */
export function withMouthContext(ctx:StudioCanvasContext,resolver:MouthResolver,render:()=>void){
 const previous=frameContext.get(ctx);frameContext.set(ctx,resolver);
 try{render();}finally{if(previous)frameContext.set(ctx,previous);else frameContext.delete(ctx);}
}
export function characterMouth(ctx:StudioCanvasContext,speaker?:string):MouthPose{return frameContext.get(ctx)?.(speaker)??closed;}
/** Draw a mouth on a custom cartoon, animal or 2D overlay for 3D. */
export function drawTalkingMouth(ctx:StudioCanvasContext,x:number,y:number,width:number,height:number,pose:MouthPose){
 const open=Math.min(1,Math.max(0,pose.open));ctx.save();
 ctx.lineCap='round';ctx.strokeStyle='#522c28';ctx.lineWidth=Math.max(1,width*.09);
 ctx.beginPath();
 if(open<.03){ctx.moveTo(x-width*.35,y);ctx.quadraticCurveTo(x,y+height*.16,x+width*.35,y);ctx.stroke();ctx.restore();return;}
 const w=width*(pose.shape==='round'?.28:pose.shape==='wide'?.55:.43);
 const h=Math.max(height*.07,height*open*(pose.shape==='narrow'?.25:.50));
 ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle='#421c27';ctx.fill();ctx.stroke();
 if(h>2&&pose.shape!=='round'){ctx.fillStyle='#fff5ee';ctx.beginPath();ctx.ellipse(x,y-h*.45,w*.76,h*.20,0,0,Math.PI*2);ctx.fill();}
 if(h>3){ctx.fillStyle='#d96a79';ctx.beginPath();ctx.ellipse(x,y+h*.45,w*.52,h*.20,0,0,Math.PI*2);ctx.fill();}
 ctx.restore();
}

