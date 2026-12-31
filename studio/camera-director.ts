import type {Camera3D,Vec3} from './mesh3d';
export type DirectedCamera=Camera3D & {position:Vec3;target:Vec3;fov:number};
export interface CinematicRailKey {at:number;position:Vec3;target:Vec3;fov?:number}
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
const finite=(n:number,label:string,min:number,max:number)=>{
 if(!Number.isFinite(n)||n<min||n>max)throw new Error('Invalid camera '+label+'.');return n;
};
const vector=(v:Vec3,label:string)=>{
 if(!Array.isArray(v)||v.length!==3)throw new Error('Invalid camera '+label+'.');
 v.forEach(n=>finite(n,label,-10000,10000));return v;
};
function validView(position:Vec3,target:Vec3){
 if(Math.hypot(position[0]-target[0],position[1]-target[1],position[2]-target[2])<.05||
    Math.hypot(position[0]-target[0],position[2]-target[2])<.001)
   throw new Error('Camera path must not pass through its target or point straight vertically.');
}
/** Monotone cubic rail with continuous interior velocity and no per-axis overshoot. */
export function cinematicRailAt(time:number,keys:readonly CinematicRailKey[]):DirectedCamera{
 finite(time,'time',-14400,14400);
 if(!Array.isArray(keys)||keys.length<1||keys.length>128)throw new Error('Camera rail requires 1 to 128 keys.');
 keys.forEach((k,i)=>{
  finite(k.at,'key time',0,14400);vector(k.position,'position');vector(k.target,'target');
  finite(k.fov??45,'field of view',5,150);validView(k.position,k.target);
  if(i&&k.at<=keys[i-1].at)throw new Error('Camera rail keys must be strictly ordered.');
 });
 const last=keys.length-1;
 if(time<=keys[0].at)return {position:[keys[0].position[0],keys[0].position[1],keys[0].position[2]],target:[keys[0].target[0],keys[0].target[1],keys[0].target[2]],fov:keys[0].fov??45};
 if(time>=keys[last].at)return {position:[keys[last].position[0],keys[last].position[1],keys[last].position[2]],target:[keys[last].target[0],keys[last].target[1],keys[last].target[2]],fov:keys[last].fov??45};
 let i=0;while(i<last-1&&time>=keys[i+1].at)i++;
 const dt=keys[i+1].at-keys[i].at,t=(time-keys[i].at)/dt;
 const evaluate=(values:number[])=>{
  const secant=(j:number)=>(values[j+1]-values[j])/(keys[j+1].at-keys[j].at);
  const slope=(j:number)=>{
   if(j===0||j===last)return 0;
   const a=secant(j-1),b=secant(j);if(a*b<=0)return 0;
   const h0=keys[j].at-keys[j-1].at,h1=keys[j+1].at-keys[j].at,w1=2*h1+h0,w2=h1+2*h0;
   return (w1+w2)/(w1/a+w2/b);
  };
  const t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*values[i]+(t3-2*t2+t)*dt*slope(i)+(-2*t3+3*t2)*values[i+1]+(t3-t2)*dt*slope(i+1);
 };
 const axis=(field:'position'|'target')=>[0,1,2].map(j=>evaluate(keys.map(k=>k[field][j]))) as unknown as Vec3;
 const position=axis('position'),target=axis('target');validView(position,target);
 return {position,target,fov:evaluate(keys.map(k=>k.fov??45))};
}
export const DIRECTOR_MOTIONS=['static','dolly-in','dolly-out','orbit','truck','crane','follow','handheld','sweep'] as const;
export type DirectorMotion=typeof DIRECTOR_MOTIONS[number];
export interface CinematicDirector {
 duration:number;motion:DirectorMotion;focus?:string;framing?:'wide'|'medium'|'close';
 /** World-space angle in degrees, 0 front, 180 behind. */
 azimuth?:number;intensity?:number;fov?:number;
}
export interface DirectorSubject {id:string;position:Vec3;height:number;width:number}
/** Physical world-space camera; no frame-by-frame state or random values. */
export function directedCameraAt(subjects:readonly DirectorSubject[],time:number,width:number,height:number,o:CinematicDirector):DirectedCamera{
 finite(time,'time',0,14400);finite(width,'width',1,7680);finite(height,'height',1,7680);
 if(!o||typeof o!=='object')throw new Error('Invalid camera director.');
 const duration=finite(o.duration,'duration',.1,14400);
 if(!DIRECTOR_MOTIONS.includes(o.motion))throw new Error('Invalid camera motion.');
 const framing=o.framing??'wide';if(!['wide','medium','close'].includes(framing))throw new Error('Invalid camera framing.');
 const intensity=finite(o.intensity??1,'intensity',0,1.5),azimuth=finite(o.azimuth??12,'azimuth',-180,180)*Math.PI/180;
 const fov=finite(o.fov??(framing==='close'?38:45),'field of view',20,80);
 if(!subjects.length||subjects.length>6||new Set(subjects.map(s=>s.id)).size!==subjects.length)throw new Error('Camera director requires 1 to 6 unique subjects.');
 for(const s of subjects){vector(s.position,'subject position');finite(s.height,'subject height',.01,20);finite(s.width,'subject width',.01,20);}
 const chosen=o.focus===undefined?subjects:subjects.filter(s=>s.id===o.focus);
 if(!chosen.length)throw new Error('Camera focus must name an existing actor.');
 const group=chosen.length>1,close=framing==='close'&&!group,medium=framing==='medium'&&!group;
 const minX=Math.min(...chosen.map(s=>s.position[0]-s.width/2)),maxX=Math.max(...chosen.map(s=>s.position[0]+s.width/2));
 const minZ=Math.min(...chosen.map(s=>s.position[2]-s.width/2)),maxZ=Math.max(...chosen.map(s=>s.position[2]+s.width/2));
 const minY=Math.min(...chosen.map(s=>s.position[1])),maxY=Math.max(...chosen.map(s=>s.position[1]+s.height));
 const h=maxY-minY,target:Vec3=[(minX+maxX)/2,minY+h*(close?.81:medium?.64:.5),(minZ+maxZ)/2];
 const half=Math.min(fov*Math.PI/360,Math.atan(Math.tan(fov*Math.PI/360)*width/height));
 const radius=Math.hypot((maxX-minX)/2,h/2,(maxZ-minZ)/2);
 // Close/medium intentionally crop; wide leaves margin for camera movement.
 const base=radius/Math.sin(half)*(close?.60:medium?.84:1.50);
 const u=clamp(time/duration,0,1),p=u*u*(3-2*u),span=p-.5;
 let angle=azimuth,dist=base,elevation=h*.12,lateral=0;
 switch(o.motion){
  case 'dolly-in':dist*=1+(.17-.36*p)*intensity;break;
  case 'dolly-out':dist*=1+(-.19+.36*p)*intensity;break;
  case 'orbit':angle+=span*1.30*intensity;break;
  case 'sweep':angle+=span*2.10*intensity;break;
  case 'truck':lateral=span*base*.72*intensity;break;
  case 'crane':elevation+=span*h*1.25*intensity;break;
  case 'follow':angle+=span*.36*intensity;lateral=span*base*.18*intensity;break;
  case 'handheld':lateral=(Math.sin(time*3.2)*.026+Math.sin(time*7.1)*.009)*base*intensity;elevation+=Math.cos(time*2.8)*h*.025*intensity;break;
 }
 const position:Vec3=[target[0]+Math.sin(angle)*dist+Math.cos(angle)*lateral,target[1]+elevation,target[2]+Math.cos(angle)*dist-Math.sin(angle)*lateral];
 validView(position,target);return {position,target,fov};
}