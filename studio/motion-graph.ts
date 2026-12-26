import type {MotionKey} from './cinematic';
export type MotionTrack={id:string;layer:string;keys:MotionKey[]};
const begin='/* STUDIO_MOTION_GRAPH_BEGIN */',end='/* STUDIO_MOTION_GRAPH_END */';
const block=/\/\* STUDIO_MOTION_GRAPH_BEGIN \*\/\r?\nexport const studioMotionTracks = ([\s\S]*?);\r?\n\/\* STUDIO_MOTION_GRAPH_END \*\/\r?\n?/g;
export function validateMotionTracks(value:unknown):MotionTrack[]{
 if(!Array.isArray(value)||value.length>64)throw Error('Use at most 64 motion tracks.');
 const ids=new Set<string>();
 return value.map(x=>{
  if(!x||typeof x!=='object'||typeof x.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(x.id)||ids.has(x.id)||typeof x.layer!=='string'||x.layer.length<1||x.layer.length>60||!Array.isArray(x.keys)||x.keys.length<1||x.keys.length>128)throw Error('Invalid or duplicate motion track.');
  ids.add(x.id);let prev=-1;
  const keys=x.keys.map((k:unknown)=>{const a=k as MotionKey;if(!a||typeof a.at!=='number'||!Number.isFinite(a.at)||a.at<0||a.at>14400||a.at<=prev||typeof a.value!=='number'||!Number.isFinite(a.value)||Math.abs(a.value)>100000||(a.ease!==undefined&&!['linear','smooth','hold','in','out'].includes(a.ease)))throw Error('Keyframes need unique ascending times and finite values.');prev=a.at;return {at:a.at,value:a.value,...(a.ease?{ease:a.ease}:{})};});
  return {id:x.id,layer:x.layer,keys};
 });
}
export function readMotionBlock(code:string):MotionTrack[]{
 const matches=[...code.matchAll(block)];if(!matches.length){if(code.includes(begin)||code.includes(end))throw Error('Motion graph block is malformed.');return [];}
 if(matches.length!==1)throw Error('Only one motion graph block is allowed.');
 let raw:unknown;try{raw=JSON.parse(matches[0][1]);}catch{throw Error('Motion graph must contain valid JSON.');}return validateMotionTracks(raw);
}
export function writeMotionBlock(code:string,tracks:unknown):string{
 readMotionBlock(code);const clean=code.replace(block,''),safe=validateMotionTracks(tracks);
 if(!safe.length)return clean;
 if(/\b(?:const|let|var)\s+studioMotionTracks\b/.test(clean))throw Error('Code already defines studioMotionTracks outside the managed graph.');
 return begin+'\nexport const studioMotionTracks = '+JSON.stringify(safe,null,2)+';\n'+end+'\n'+clean;
}
