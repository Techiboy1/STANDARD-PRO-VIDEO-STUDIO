import type {SubtitleCue} from './types';
export type BlenderDialogueTrack={file:string;start:number;duration:number};
export function validateBlenderDialogueTracks(raw:unknown,duration:number,cues:readonly SubtitleCue[]):BlenderDialogueTrack[]{
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>48)throw Error('Use at most 48 pre-rendered Blender dialogue shots.');
 const tracks=raw.map((t:BlenderDialogueTrack)=>{
  if(!t||typeof t!=='object'||Object.keys(t).some(k=>!['file','start','duration'].includes(k))||typeof t.file!=='string'||!/^speech-[a-f0-9]{64}\.wav$/.test(t.file)||!Number.isFinite(t.start)||t.start<0||![1,2,4].includes(t.duration)||t.start+t.duration>duration+1e-8)throw Error('Invalid Blender dialogue track or timeline offset.');
  return {file:t.file,start:t.start,duration:t.duration};
 }).sort((a,b)=>a.start-b.start);
 for(let i=0;i<tracks.length;i++){
  const t=tracks[i];
  if(i&&t.start<tracks[i-1].start+tracks[i-1].duration-1e-8)throw Error('Blender dialogue shots must not overlap.');
  if(cues.some(c=>c.voice&&c.start<t.start+t.duration-1e-8&&c.end>t.start+1e-8))throw Error('Do not regenerate dialogue inside a pre-rendered Blender speaking shot. Keep its caption only.');
 }
 return tracks;
}

