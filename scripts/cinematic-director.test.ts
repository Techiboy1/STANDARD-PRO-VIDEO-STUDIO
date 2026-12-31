import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import * as studio from '../studio';
const api=studio as typeof studio & Record<string,any>;
const actor:studio.StoryActor={character:{id:'Hero',kind:'human',color:'#246c95'},x:240,y:270,action:'walk',keys:[{at:0,x:240},{at:4,x:400,ease:'linear'}]};
const opts:studio.CinematicDirector={duration:4,motion:'dolly-in',focus:'Hero',framing:'medium'};
const distance=(a:readonly number[],b:readonly number[])=>Math.hypot(...a.map((x,i)=>x-b[i]));
test('continuous rail maintains speed at an interior matched key instead of stopping',()=>{
 const keys:studio.CinematicRailKey[]=[{at:0,position:[-2,2,8],target:[0,1,0],fov:45},{at:2,position:[0,2,6],target:[0,1,0],fov:45},{at:4,position:[2,2,4],target:[0,1,0],fov:45}];
 const a=api.cinematicRailAt(1.99,keys),b=api.cinematicRailAt(2.01,keys);
 assert(distance(a.position,b.position)>.02);
 assert.deepEqual(api.cinematicRailAt(0,keys).position,keys[0].position);
 assert.deepEqual(api.cinematicRailAt(4,keys).position,keys[2].position);
 assert.throws(()=>api.cinematicRailAt(1,[keys[1],keys[0]]),/ordered/);
});
test('director follows moving actor and dolly changes actual distance rather than digital zoom',()=>{
 const a=api.storyCameraAt([actor],0,640,360,opts),b=api.storyCameraAt([actor],4,640,360,opts);
 assert(b.target[0]>a.target[0]+1.5);
 assert(distance(b.position,b.target)<distance(a.position,a.target)*.85);
 assert.equal(a.fov,b.fov);
 for(const c of [a,b]){const pt=studio.project3D(c.target,640,360,c)!;assert(Math.abs(pt.x-320)<1e-7);assert(Math.abs(pt.y-180)<1e-7);}
 assert.deepEqual(api.storyCameraAt([actor],1.37,640,360,opts),api.storyCameraAt([actor],1.37,640,360,opts));
});
test('orbit, crane, truck and pull back create distinct physical camera trajectories',()=>{
 const stable:studio.StoryActor={...actor,action:'idle',keys:[]};
 for(const motion of ['orbit','crane','truck','dolly-out','handheld','follow'] as const){
  const o={...opts,motion};
  const a=api.storyCameraAt([stable],.2,640,360,o),b=api.storyCameraAt([stable],3.8,640,360,o);
  assert(distance(a.position,b.position)>.015,motion);
  assert(a.position.every(Number.isFinite)&&b.position.every(Number.isFinite));
 }
});
test('vertical wide framing fits both characters and validates named focus and conflicts',()=>{
 const other:studio.StoryActor={...actor,character:{...actor.character,id:'Friend'},x:490,keys:[]};
 const cam=api.storyCameraAt([actor,other],0,360,640,{duration:4,motion:'orbit',framing:'wide'});
 for(const p of [[(actor.x-320)/90,0,0],[(other.x-320)/90,2,0]] as studio.Vec3[]){
  const q=studio.project3D(p,360,640,cam)!;assert(q.x>0&&q.x<360&&q.y>0&&q.y<640);
 }
 assert.throws(()=>api.storyCameraAt([actor],0,640,360,{...opts,focus:'Unknown'}),/focus/i);
 assert.throws(()=>api.storyCameraAt([actor],0,640,360,{...opts,duration:0}),/duration/i);
 assert.throws(()=>api.storyCameraAt([actor],0,640,360,{...opts,motion:'bad' as studio.DirectorMotion}),/motion/i);
 const c=createCanvas(320,180);
 assert.throws(()=>api.drawStoryStage3D(c.getContext('2d') as any,320,180,{place:'city',time:0,actors:[actor],camera3D:{},director:opts}),/camera/i);
});
test('director drives real depth renderer and deterministic out-of-order frames',()=>{
 const render=(time:number,director:any)=>{const c=createCanvas(320,180);api.drawStoryStage3D(c.getContext('2d') as any,320,180,{place:'city',time,actors:[actor],detail:'simple',director});return Buffer.from(c.data());};
 const orbit={...opts,motion:'orbit'};
 const a=render(.5,orbit),b=render(3,orbit);
 assert.notDeepEqual(a,b);assert.deepEqual(a,render(.5,orbit));assert.notDeepEqual(a,render(.5,{...opts,motion:'dolly-out'}));
});
test('rear city and room director shots stay in front of the solid backdrop and widen the lens',()=>{
 const other:studio.StoryActor={...actor,character:{...actor.character,id:'Friend'},x:440,keys:[]};
 const cast=[actor,other],o:studio.CinematicDirector={duration:4,motion:'crane',framing:'wide',azimuth:155};
 const raw=api.storyCameraAt(cast,2,640,360,o),city=api.storyCameraAt(cast,2,640,360,o,'city'),room=api.storyCameraAt(cast,2,640,360,o,'room');
 assert(raw.position[2]<-3);
 assert(city.position[2]>=-2.55&&room.position[2]>=-2.55);
 assert(city.fov>raw.fov&&room.fov>raw.fov);
 assert.deepEqual(city.target,raw.target);
 const a=studio.project3D(raw.target,640,360,city)!;assert(Math.abs(a.x-320)<.00001);
});