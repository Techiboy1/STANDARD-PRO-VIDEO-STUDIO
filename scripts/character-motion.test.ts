import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import type { StudioCanvasContext } from '../studio/types';
import { groundedGait, jumpArc } from '../studio/character-motion';
import { cartoonActor3D, drawCartoonActor, solveCartoonGrip2D } from '../studio/cinematic';
test('planted feet remain fixed as root moves forward and reverses',()=>{
 for(const direction of [-1,1]) {
  let last=groundedGait({distance:0,stride:80,lift:20});
  for(let i=1;i<800;i++){
   const d=i*.37*direction,next=groundedGait({distance:d,stride:80,lift:20});
   assert.ok(next.some(f=>f.planted));
   next.forEach((f,k)=>{
    if(f.planted&&last[k].planted) assert.ok(Math.abs(f.world-last[k].world)<1e-8);
    if(f.planted)assert.equal(f.lift,0);
    assert.ok(f.lift>=0);
   });last=next;
  }
 }
});
test('gait deterministic at arbitrary seek times, safe at stop and parameter validation',()=>{
 const options={distance:17,stride:80,lift:20};assert.deepEqual(groundedGait(options),groundedGait(options));
 const stop=groundedGait({...options,settle:1});assert.ok(stop.every(f=>f.lift===0));
 assert.throws(()=>groundedGait({...options,stride:0}));assert.throws(()=>groundedGait({...options,distance:NaN}));
});
test('jump arc lands exactly and never lifts outside interval',()=>{
 assert.equal(jumpArc(-.1,1,30),0);assert.equal(jumpArc(0,1,30),0);assert.equal(jumpArc(.5,1,30),30);assert.equal(jumpArc(1,1,30),0);assert.equal(jumpArc(1.2,1,30),0);
});
test('3D shoe contact holds through path movement and turns',()=>{
 for(const yaw of [0,Math.PI]){
  const shoe='#123456';
  const a=cartoonActor3D({position:[0,0,0],time:0,action:'walk',yaw,shoe,locomotion:{distance:0,stride:1,lift:.2}});
  const b=cartoonActor3D({position:[0,0,.1],time:.01,action:'walk',yaw,shoe,locomotion:{distance:.1,stride:1,lift:.2}});
  const af=a.filter(x=>x.color===shoe),bf=b.filter(x=>x.color===shoe);
  assert.equal(af.length,2);assert.equal(bf.length,2);
  assert.ok(Math.abs(af[0].position![2]-bf[0].position![2])<1e-8);
  assert.ok(Math.abs(bf[0].position![1]-.095)<1e-8);
 }
});
 
test('planted 3D shoe center stays fixed through a changing body yaw',()=>{
 const shoe='#123456';
 const a=cartoonActor3D({position:[0,0,0],time:0,action:'walk',yaw:0,shoe,locomotion:{distance:0,stride:1,lift:.2}}).filter(o=>o.color===shoe)[0].position!;
 const b=cartoonActor3D({position:[0,0,.12],time:.2,action:'walk',yaw:Math.PI*.6,shoe,locomotion:{distance:.12,stride:1,lift:.2}}).filter(o=>o.color===shoe)[0].position!;
 assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<1e-8);
});
test('2D contact shoe pixels hold leftmost position during stance and facing reversal',()=>{
 const frame=(x:number,face:1|-1,time:number)=>{
  const ctx=createCanvas(320,320).getContext('2d');drawCartoonActor(ctx as unknown as StudioCanvasContext,{x,y:260,time,action:'walk',facing:face,shoe:'#ff00ff',locomotion:{distance:x,stride:80,lift:20}});
  const pixels=ctx.getImageData(0,250,320,10).data;const hits:number[]=[];
  for(let y=0;y<10;y++) for(let i=0;i<320;i++){const j=(y*320+i)*4;if(pixels[j]>230&&pixels[j+1]<20&&pixels[j+2]>230&&pixels[j+3]>220)hits.push(i);}
  assert.ok(hits.length>0);return [Math.min(...hits),Math.max(...hits)];
 };
 const a=frame(160,1,0),b=frame(166,1,.1),c=frame(166,-1,.1); assert.deepEqual(a,b); assert.deepEqual(b,c);
});
test('authored 2D gripping target is reached with fixed bone lengths, unreachable target is marked',()=>{
 const grip=solveCartoonGrip2D([28,-115],[55,-80],32,27);
 assert.equal(grip.clamped,false);
 assert.ok(Math.hypot(grip.hand[0]-55,grip.hand[1]+80)<1e-8);
 assert.ok(Math.abs(Math.hypot(grip.elbow[0]-28,grip.elbow[1]+115)-32)<1e-8);
 assert.ok(Math.abs(Math.hypot(grip.hand[0]-grip.elbow[0],grip.hand[1]-grip.elbow[1])-27)<1e-8);
 assert.equal(solveCartoonGrip2D([0,0],[500,0],32,27).clamped,true);
});