import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import * as api from '../studio';
import type {StudioCanvasContext} from '../studio/types';
const s=api as typeof api & Record<string,any>;
const context=(w=640,h=360)=>{const ca=createCanvas(w,h);return {ca,ctx:ca.getContext('2d') as unknown as StudioCanvasContext,pixels:()=>Buffer.from(ca.data())};};
test('motion keyframes give deterministic interpolated values and clamp endpoints',()=>{
 assert.equal(typeof s.motionAt,'function');
 const k:readonly api.MotionKey[]=[{at:0,value:0},{at:2,value:8,ease:'linear'}];
 assert.equal(s.motionAt(k,-1),0);assert.equal(s.motionAt(k,1),4);assert.equal(s.motionAt(k,3),8);
 assert.throws(()=>s.motionAt([{at:1,value:2},{at:0,value:1}],0));
});
test('2D story characters and worlds render differently on action, emotion and place',()=>{
 assert.equal(typeof s.drawCartoonActor,'function');assert.equal(typeof s.drawCartoonWorld,'function');
 const r=(action:api.CartoonAction,emotion:api.CartoonEmotion,place:api.CartoonPlace,t:number)=>{const {ctx,pixels}=context();s.drawCartoonWorld(ctx,640,360,{place,time:t});s.drawCartoonActor(ctx,{x:320,y:310,scale:1.1,time:t,action,emotion,speaker:'A',mouth:{open:.55,shape:'round'}});return pixels();};
 assert.deepEqual(r('walk','happy','forest',.1),r('walk','happy','forest',.1));
 assert.notDeepEqual(r('walk','happy','forest',.1),r('walk','happy','forest',.6));
 assert.notDeepEqual(r('idle','happy','forest',0),r('idle','sad','forest',0));
 assert.notDeepEqual(r('idle','happy','forest',0),r('idle','happy','city',0));
});
test('3D actors expose articulated geometry, named mouth pose, and deterministic scene movement',()=>{
 assert.equal(typeof s.cartoonActor3D,'function');assert.equal(typeof s.cartoonWorld3D,'function');
 const actor=(t:number,open:number)=>s.cartoonActor3D({position:[0,0,0],time:t,action:'walk',mouth:{open,shape:open?'round':'closed'}});
 const a=actor(.1,0),b=actor(.65,0);assert(a.length>20);assert.notDeepEqual(a.map((x:any)=>x.position),b.map((x:any)=>x.position));assert.notDeepEqual(actor(.1,.8),a);
 const {ctx,pixels}=context();const world=s.cartoonWorld3D({place:'forest',time:.2});
 assert(world.length>8);assert(world.length+a.length<=128);assert(s.drawMeshScene3D(ctx,640,360,[...world,...a],{camera:{position:[4,3,9],target:[0,1.2,0]},ambient:.5})>30);
 assert(pixels().some((v,i)=>i%4===3&&v>0));
});
test('procedural animals and richer lighting work without external assets',()=>{
 assert.equal(typeof s.drawCartoonAnimal,'function');assert.equal(typeof s.cartoonAnimal3D,'function');
 const {ctx,pixels}=context();s.drawCartoonAnimal(ctx,{x:320,y:280,time:.3,kind:'rabbit',action:'jump',scale:1.3});assert(pixels().some((v,i)=>i%4===3&&v>0));
 assert(s.cartoonAnimal3D({position:[0,0,0],kind:'fox',time:0,action:'walk'}).length>10);
 const r=(advanced:boolean)=>{const {ctx,pixels}=context();s.drawMeshScene3D(ctx,640,360,[{mesh:s.sphere3D(1,24,16),color:'#ff9955',...(advanced?{material:{roughness:.3,metalness:.1}}:{})}],advanced?{ambient:.36,lighting:{fill:.35,rim:.4,fog:0}}:{});return pixels();};
 assert.notDeepEqual(r(false),r(true));
});
test('cinematic 3D story stage casts contact shadows and moves camera between authored keyframes',()=>{
 assert.equal(typeof s.drawCinematicCartoon3D,'function');
 const r=(t:number)=>{const {ctx,pixels}=context();const cam=s.cinematicCameraAt(t,[{at:0,position:[3,2.7,8],target:[0,1,0]},{at:2,position:[-2,2.3,5.5],target:[0,1.1,0]}]);s.drawCinematicCartoon3D(ctx,640,360,{world:{place:'forest',time:t},camera:cam,actors:[{position:[-.8,0,0],time:t,action:'walk'},{position:[.8,0,-.2],time:t,action:'wave'}],animals:[{position:[0,0,1],kind:'rabbit',time:t,action:'jump'}]});return pixels();};
 assert.deepEqual(r(.2),r(.2));assert.notDeepEqual(r(.2),r(1.5));
});
test('two bone IK preserves segment lengths and clamps unreachable targets',()=>{
 assert.equal(typeof s.solveTwoBoneIK,'function');
 const rig=s.solveTwoBoneIK([0,0,0],[1,1,0],1,1,[0,0,1]);
 const dist=(a:readonly number[],b:readonly number[])=>Math.hypot(...a.map((x,i)=>x-b[i]));
 assert(Math.abs(dist([0,0,0],rig.elbow)-1)<1e-7);assert(Math.abs(dist(rig.elbow,rig.hand)-1)<1e-7);assert(dist(rig.hand,[1,1,0])<1e-6);
 const far=s.solveTwoBoneIK([0,0,0],[20,0,0],1,1,[0,1,0]);assert(dist(far.hand,[0,0,0])<=2);
});
test('motion blending and focal length actually change poses and projection',()=>{
 assert.equal(typeof s.blendedCartoonPose,'function');
 const a=s.cartoonPose(.45,'walk'),b=s.cartoonPose(.45,'wave');
 assert.deepEqual(s.blendedCartoonPose(.45,'walk','wave',0),a);assert.deepEqual(s.blendedCartoonPose(.45,'walk','wave',1),b);
 const wide=s.project3D([1,0,0],640,360,{focalLengthMm:24})!,tight=s.project3D([1,0,0],640,360,{focalLengthMm:75})!;
 assert(tight.x>wide.x);
});
test('bounded OBJ mesh import handles vertex and face indices without external access',()=>{
 assert.equal(typeof s.parseObjMesh,'function');
 const model=s.parseObjMesh('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3');
 assert.equal(model.vertices.length,3);assert.deepEqual(model.faces,[[0,1,2]]);
 assert.throws(()=>s.parseObjMesh('v 0 0 0\nf 999 2 3'));assert.throws(()=>s.parseObjMesh('mtllib ../../private.mtl\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3'));
});

test('cinematic layer compositor honors order, time and opacity; practical effects change pixels',()=>{
 assert.equal(typeof s.drawCinematicLayers,'function');assert.equal(typeof s.drawCinematicParticles,'function');assert.equal(typeof s.gradeCinematicFrame,'function');
 const {ctx,pixels}=context(120,80);
 s.drawCinematicLayers(ctx,1,[{id:'top',order:2,opacity:.5,render:(c:StudioCanvasContext)=>{c.fillStyle='#0000ff';c.fillRect(0,0,120,80)}},{id:'bottom',order:1,render:(c:StudioCanvasContext)=>{c.fillStyle='#ff0000';c.fillRect(0,0,120,80)}}]);
 const before=pixels();assert(before[0]>0&&before[2]>0);
 s.drawCinematicParticles(ctx,120,80,{kind:'fireflies',time:1,count:20});s.gradeCinematicFrame(ctx,120,80,{preset:'warm',strength:.7});assert.notDeepEqual(pixels(),before);
});

test('physically-inspired GGX material shading supports linear HDR exposure and reflection response',()=>{
 assert.equal(typeof s.shadePbrMaterial,'function');
 const base:api.PbrShadingInput={color:'#c9a65f',normal:[0,0,1],view:[0,0,1],light:[0,0,1],roughness:.35,metalness:.8,exposure:1,environment:1};
 const a=s.shadePbrMaterial(base),b=s.shadePbrMaterial({...base,exposure:2}),c=s.shadePbrMaterial({...base,metalness:0,roughness:.95});
 assert.notEqual(a,b);assert.notEqual(a,c);assert.match(a,/^rgb\(\d+,\d+,\d+\)$/);
});
