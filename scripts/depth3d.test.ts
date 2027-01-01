import test from 'node:test';import assert from 'node:assert/strict';import {createCanvas} from '@napi-rs/canvas';import {box3D,sphere3D,type Object3D,type Mesh3D} from '../studio/mesh3d';import {drawDepthScene3D} from '../studio/depth3d';
const camera={position:[0,0,5] as const,target:[0,0,0] as const,fov:45};const opts={camera,ambient:1,shadows:false,lighting:{fill:0,rim:0}};
test('opaque intersecting faces use real per-pixel depth and are order-independent',()=>{const meshA:Mesh3D={vertices:[[-2,-1,1],[2,-1,-1],[2,1,-1],[-2,1,1]],faces:[[0,1,2,3]]};const meshB:Mesh3D={vertices:[[-2,-1,-1],[2,-1,1],[2,1,1],[-2,1,-1]],faces:[[0,1,2,3]]};const a:Object3D={mesh:meshA,color:'#e02020',doubleSided:true},b:Object3D={mesh:meshB,color:'#2050e0',doubleSided:true};const c=createCanvas(200,120),ctx=c.getContext('2d');const render=(objects:Object3D[])=>{ctx.clearRect(0,0,200,120);drawDepthScene3D(ctx as any,200,120,objects,opts);return ctx.getImageData(0,0,200,120).data};const x=render([a,b]),y=render([b,a]);const at=(d:Uint8ClampedArray,i:number)=>Array.from(d.slice((60*200+i)*4,(60*200+i)*4+4));assert(at(x,70)[0]>at(x,70)[2]);assert(at(x,130)[2]>at(x,130)[0]);assert.deepEqual(at(x,70),at(y,70));assert.deepEqual(at(x,130),at(y,130));});
test('smooth shaded depth sphere and directional shadow map change real pixels',()=>{const c=createCanvas(240,160),ctx=c.getContext('2d');const objects:Object3D[]=[{mesh:box3D(8,.15,8),position:[0,-1,0],color:'#b2a58c'},{mesh:sphere3D(1,20,14),position:[0,0,0],material:{smooth:true,roughness:.55},color:'#cb7746'}];const base={camera:{position:[3,3,6] as const,target:[0,-.3,0] as const,fov:45},lightDirection:[-1,2,1] as const,ambient:.32};const render=(shadows:boolean)=>{ctx.clearRect(0,0,240,160);return (drawDepthScene3D(ctx as any,240,160,objects,{...base,shadows}),Buffer.from(ctx.getImageData(0,0,240,160).data))};const no=render(false),yes=render(true);let dark=0;for(let i=0;i<yes.length;i+=4)if(yes[i+3]&&no[i]-yes[i]>8)dark++;assert(dark>100,'actual cast shadow pixels '+dark);});
test('near-plane clipping, alpha composition and unsupported material fail clearly',()=>{const c=createCanvas(120,90),ctx=c.getContext('2d');ctx.fillStyle='#ffcc22';ctx.fillRect(0,0,120,90);const object:Object3D={mesh:box3D(1,1,1),position:[0,0,4.6],color:'#009988',doubleSided:true};assert(drawDepthScene3D(ctx as any,120,90,[object],opts)>0);const a=ctx.getImageData(0,0,120,90).data;assert(a.some(x=>x!==0));assert.throws(()=>drawDepthScene3D(ctx as any,120,90,[{...object,material:{opacity:.4}}],opts),/opaque/);});

test('depth surface respects a scaled inset canvas transform and leaves background outside untouched',()=>{const c=createCanvas(320,200),ctx=c.getContext('2d');ctx.fillStyle='#aa5511';ctx.fillRect(0,0,320,200);ctx.save();ctx.translate(80,40);ctx.scale(.5,.5);drawDepthScene3D(ctx as any,240,160,[{mesh:box3D(2,2,2),color:'#2b77cc'}],opts);ctx.restore();const outside=ctx.getImageData(20,20,1,1).data,inside=ctx.getImageData(140,80,1,1).data;assert.deepEqual([...outside],[170,85,17,255]);assert(inside[2]>inside[0]);});

test('cinematic lens softens out-of-focus geometry without softening the focal subject or alpha edges',()=>{
 const c=createCanvas(480,320),ctx=c.getContext('2d');
 const quad=(x:number,y:number,z:number,w:number,h:number):Mesh3D=>({vertices:[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],faces:[[0,1,2,3]]});
 const objects:Object3D[]=[{mesh:quad(-.55,-.55,1,1.1,1.1),color:'#e55c31'}];
 for(let k=0;k<24;k++)objects.push({mesh:quad(-3+k*.25,-1.8,-2,.25,3.6),color:k%2?'#f2f2f2':'#151515'});
 const render=(lens?:unknown)=>{ctx.clearRect(0,0,480,320);drawDepthScene3D(ctx as any,480,320,objects,{...opts,...(lens?{lens}:{} as any)});return Buffer.from(ctx.getImageData(0,0,480,320).data)};
 const base=render(),soft=render({focusDistance:4,strength:1,maxBlur:8});
 assert.notDeepEqual(soft,base,'lens must change actual out-of-focus pixels');
 const pixel=(b:Buffer,x:number,y:number)=>[...b.subarray((y*480+x)*4,(y*480+x)*4+4)];
 assert.deepEqual(pixel(base,240,160),pixel(soft,240,160),'focal subject remains crisp');
 for(let i=3;i<base.length;i+=4)assert.equal(soft[i],base[i],'coverage must remain unchanged');
 let before=0,after=0;
 for(let x=90;x<170;x++){before+=(pixel(base,x,160)[0]-pixel(base,x+1,160)[0])**2;after+=(pixel(soft,x,160)[0]-pixel(soft,x+1,160)[0])**2;}
 assert(after<before*.9,`background edge energy ${before} -> ${after}`);
 assert.deepEqual(pixel(base,240,160),pixel(render({strength:1,maxBlur:8}),240,160),"auto focus preserves visible foreground");
 assert.deepEqual(soft,render({focusDistance:4,strength:1,maxBlur:8}),'deterministic lens');
 assert.throws(()=>render({focusDistance:-1,strength:1,maxBlur:8}),/lens|focus/i);
 assert.throws(()=>render({focusDistance:4,strength:1,maxBlur:99}),/lens|blur/i);
});
