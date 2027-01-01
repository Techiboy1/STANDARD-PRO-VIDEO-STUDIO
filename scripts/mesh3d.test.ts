import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { box3D, sphere3D, project3D, drawMeshScene3D } from '../studio/mesh3d';
import type { StudioCanvasContext } from '../studio/types';

test('perspective projection shrinks more distant points and rejects near-plane violations',()=>{
 const camera={position:[0,0,6] as const,target:[0,0,0] as const};
 const near=project3D([1,0,3],800,600,camera)!;
 const far=project3D([1,0,0],800,600,camera)!;
 assert(near.x>far.x);
 assert.equal(project3D([1,0,7],800,600,camera),null);
 assert.equal(project3D([0,0,0],800,600,camera)?.x,400);
});
test('box and sphere primitives supply real three-dimensional vertices',()=>{
 const box=box3D(2,3,4);
 assert.equal(box.vertices.length,8);
 assert.equal(box.faces.length,6);
 assert.equal(Math.max(...box.vertices.map(v=>v[2])),2);
 const sphere=sphere3D(2,12,8);
 assert(sphere.faces.length>50);
 for(const v of sphere.vertices) assert(Math.abs(Math.hypot(...v)-2)<1e-9);
});
test('canvas renders deterministic lit mesh with change on 3D rotation',()=>{
 const canvas=createCanvas(240,160), ctx=canvas.getContext('2d');
 const mesh=box3D();
 const render=(r:number)=>{
  ctx.clearRect(0,0,240,160);
  const faces=drawMeshScene3D(ctx as unknown as StudioCanvasContext,240,160,[{mesh,color:'#19b5a6',rotation:[0.25,r,0.1]}]);
  assert(faces>0);
  const pixels=ctx.getImageData(0,0,240,160).data;
  assert(pixels.some((v,i)=>i%4===3&&v>0));
  return Buffer.from(pixels);
 };
 assert.deepEqual(render(0.5),render(0.5));
 assert.notDeepEqual(render(0.5),render(1.1));
});

test('PBR fill and rim lights actually illuminate shadow-facing materials',async()=>{
 const {shadePbrMaterial}=await import('../studio/mesh3d');
 const common={color:'#ad8260',normal:[0,0,1] as const,view:[0.93,0,.37] as const,light:[0,0,-1] as const,roughness:.6,metalness:0,environment:0};
 const channels=(s:string)=>s.slice(4,-1).split(',').map(Number);
 const dark=channels(shadePbrMaterial(common)),lit=channels(shadePbrMaterial({...common,fill:1,rim:1} as any));
 assert(lit[0]>dark[0]+15&&lit[1]>dark[1]+10,'fill and rim should lift shadows without changing mesh');
});
