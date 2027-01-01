/** Offline CPU rasterizer. Opaque triangle depth testing, perspective-correct
 * interpolated vertex lighting, near-plane clipping and directional shadow map.
 * Uses a bounded reusable RGBA/depth surface; works identically in the worker
 * preview and native export. No WebGL, network or external package. */
import {shadePbrMaterial,type Vec3,type Object3D,type Scene3DOptions} from './mesh3d';
import type {StudioCanvasContext} from './types';
/** Bounded screen-space optical defocus; focus distance in camera-space world units. */
export interface DepthLensOptions {focusDistance?:number;strength?:number;maxBlur?:number}
export interface DepthSceneOptions extends Scene3DOptions {shadows?:boolean;shadowStrength?:number;shadowResolution?:256|512|768;lens?:DepthLensOptions;}
type V=Vec3;type RGB=readonly[number,number,number];
const add=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a:V,s:number):V=>[a[0]*s,a[1]*s,a[2]*s],dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n)),len=(v:V)=>Math.hypot(v[0],v[1],v[2]);
function valid(v:V):V{if(v.length!==3||!v.every(Number.isFinite))throw Error('Invalid depth mesh vector.');return v}
function unit(v:V):V{const l=len(v);if(l<1e-10||!Number.isFinite(l))throw Error('Invalid depth direction.');return mul(v,1/l)}
function mix(a:V,b:V,t:number):V{return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
function color(c:string):RGB{const s=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);if(!s)throw Error('Depth materials require hex colors.');const n=parseInt(s[1].length===3?s[1].split('').map(x=>x+x).join(''):s[1],16);return [n>>16,n>>8&255,n&255]}
function param(n:number|undefined,d:number,a=0,b=1){const v=n??d;if(!Number.isFinite(v)||v<a||v>b)throw Error('Invalid depth renderer material/light parameter.');return v}
type Surface={width:number;height:number;canvas:any;ctx:any;image:{data:Uint8ClampedArray};z:Float32Array;shadow:Float32Array;shadowRes:number;lensScratch?:Uint8ClampedArray};
const surfaces=new WeakMap<object,Surface>();
function surface(ctx:StudioCanvasContext,w:number,h:number,sh:number):Surface{
 const current=surfaces.get(ctx as object);if(current&&current.width===w&&current.height===h&&current.shadowRes===sh)return current;
 const parent=(ctx as StudioCanvasContext&{canvas?:any}).canvas;if(!parent)throw Error('Depth renderer needs a local Canvas surface.');
 let canvas:any;try{canvas=new parent.constructor(w,h)}catch{if(parent.ownerDocument){canvas=parent.ownerDocument.createElement('canvas');canvas.width=w;canvas.height=h}else throw Error('Canvas cannot allocate the native depth surface.')}
 const c=canvas.getContext('2d');if(!c||typeof c.createImageData!=='function'||typeof c.putImageData!=='function'||!ctx.drawImage)throw Error('Pixel depth rendering is unsupported on this canvas.');
 const result={width:w,height:h,canvas,ctx:c,image:c.createImageData(w,h),z:new Float32Array(w*h),shadow:new Float32Array(sh*sh),shadowRes:sh};surfaces.set(ctx as object,result);return result;
}
type T={w:V;normal:V};type Triangle={a:T;b:T;c:T;object:Object3D;frontNormal:V;};
function rotate(v:V,r:V):V{let [x,y,z]=v;const [a,b,c]=r;[y,z]=[y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];[x,z]=[x*Math.cos(b)+z*Math.sin(b),-x*Math.sin(b)+z*Math.cos(b)];[x,y]=[x*Math.cos(c)-y*Math.sin(c),x*Math.sin(c)+y*Math.cos(c)];return [x,y,z]}
function geometry(objects:readonly Object3D[]):Triangle[]{
 if(objects.length>128)throw Error('Depth scene supports at most 128 opaque objects.');let nv=0,nf=0,nt=0;const triangles:Triangle[]=[];
 for(const o of objects){
  if(o.wireframe||param(o.material?.opacity,1)!==1)throw Error('Depth renderer supports opaque solid materials only. Use legacy painter for transparent or wireframe scenes.');
  const p=valid(o.position??[0,0,0]),r=valid(o.rotation??[0,0,0]),s=valid(typeof o.scale==='number'?[o.scale,o.scale,o.scale]:o.scale??[1,1,1]);if(s.some(v=>v<=0||v>1e5))throw Error('Depth mesh requires positive bounded scale.');
  nv+=o.mesh.vertices.length;nf+=o.mesh.faces.length;if(nv>50000||nf>50000)throw Error('Depth mesh budget exceeded.');
  color(o.color??'#14b8a6');for(const v of [o.material?.roughness,o.material?.metalness,o.material?.emissive])if(v!==undefined)param(v,0);
  const world=o.mesh.vertices.map(v=>{valid(v);return add(rotate([v[0]*s[0],v[1]*s[1],v[2]*s[2]],r),p)});
  const smooth=o.material?.smooth&&o.mesh.normals?.length===world.length?o.mesh.normals.map(v=>unit(rotate([v[0]/s[0],v[1]/s[1],v[2]/s[2]],r))):undefined;
  for(const f of o.mesh.faces){if(f.length<3||f.length>64||f.some(i=>!Number.isInteger(i)||i<0||i>=world.length))throw Error('Invalid depth mesh face.');for(let k=1;k<f.length-1;k++){const ids=[f[0],f[k],f[k+1]],a=world[ids[0]],b=world[ids[1]],c=world[ids[2]],normal=cross(sub(b,a),sub(c,a));if(len(normal)<1e-9)continue;if(++nt>100000)throw Error('Depth triangle budget exceeded.');const n=unit(normal),vertex=(i:number):T=>({w:world[i],normal:smooth?.[i]??n});triangles.push({a:vertex(ids[0]),b:vertex(ids[1]),c:vertex(ids[2]),object:o,frontNormal:n})}}
 }return triangles;
}
type Vertex={x:number;y:number;z:number;rgb:RGB;sx:number;sy:number;sz:number};
type Screen={x:number;y:number;z:number;r:number;g:number;b:number;sx:number;sy:number;sz:number;iz:number};
const edge=(ax:number,ay:number,bx:number,by:number,x:number,y:number)=>(x-ax)*(by-ay)-(y-ay)*(bx-ax);
function scan(a:{x:number;y:number},b:{x:number;y:number},c:{x:number;y:number},w:number,h:number,pixel:(i:number,l0:number,l1:number,l2:number)=>void){
 const area=edge(b.x,b.y,c.x,c.y,a.x,a.y);if(!Number.isFinite(area)||Math.abs(area)<1e-8)return;
 const xmin=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)-.5)),xmax=Math.min(w-1,Math.floor(Math.max(a.x,b.x,c.x)-.5)),ymin=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)-.5)),ymax=Math.min(h-1,Math.floor(Math.max(a.y,b.y,c.y)-.5));if(xmin>xmax||ymin>ymax)return;
 const inv=1/area,dx0=(c.y-b.y)*inv,dx1=(a.y-c.y)*inv,dy0=-(c.x-b.x)*inv,dy1=-(a.x-c.x)*inv;
 let row0=edge(b.x,b.y,c.x,c.y,xmin+.5,ymin+.5)*inv,row1=edge(c.x,c.y,a.x,a.y,xmin+.5,ymin+.5)*inv;
 for(let y=ymin;y<=ymax;y++){let l0=row0,l1=row1;for(let x=xmin;x<=xmax;x++){const l2=1-l0-l1;if(l0>=-1e-7&&l1>=-1e-7&&l2>=-1e-7)pixel(y*w+x,l0,l1,l2);l0+=dx0;l1+=dx1}row0+=dy0;row1+=dy1}
}
function shadowMap(tris:Triangle[],l:V,s:Surface,enabled:boolean){
 if(!enabled||!tris.length)return null;
 const right=unit(cross(Math.abs(l[1])>.95?[1,0,0]:[0,1,0],l)),up=unit(cross(l,right));
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const t of tris)for(const v of [t.a,t.b,t.c]){const x=dot(v.w,right),y=dot(v.w,up);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
 const sh=s.shadowRes,span=Math.max(maxX-minX,maxY-minY,.1)*1.03,centerX=(minX+maxX)/2,centerY=(minY+maxY)/2,scale=(sh-2)/span;
 const lookup=(v:V)=>({x:(dot(v,right)-centerX)*scale+sh/2,y:(dot(v,up)-centerY)*scale+sh/2,z:-dot(v,l)});
 const depth=s.shadow;depth.fill(Infinity);
 for(const tr of tris){const a=lookup(tr.a.w),b=lookup(tr.b.w),c=lookup(tr.c.w);scan(a,b,c,sh,sh,(i,x,y,z)=>{const d=a.z*x+b.z*y+c.z*z;if(d<depth[i])depth[i]=d})}
 return {lookup,depth,sh,bias:Math.max(.012,span/sh*.85)};
}
function nearClip(v:Vertex[],near:number):Vertex[]{const out:Vertex[]=[];for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],ai=a.z>=near,bi=b.z>=near;if(ai)out.push(a);if(ai!==bi){const t=(near-a.z)/(b.z-a.z),lerp=(x:number,y:number)=>x+(y-x)*t;out.push({x:lerp(a.x,b.x),y:lerp(a.y,b.y),z:near,rgb:mix(a.rgb,b.rgb,t),sx:lerp(a.sx,b.sx),sy:lerp(a.sy,b.sy),sz:lerp(a.sz,b.sz)})}}return out}
// Sample only the same depth layer, so a sharp foreground silhouette cannot
// smear into distant scenery. Preserve coverage and use one reusable scratch
// buffer (4 bytes per pixel). This is optical-style defocus, not ray tracing.
function applyDepthLens(s:Surface,focus:number|undefined,fallback:number,strength:number,maxBlur:number){
 if(strength===0||maxBlur===0)return;
 const {width:w,height:h,z,image}=s,rgba=image.data;
 if(focus===undefined){
  // Focus on the visible surface at the optical axis rather than the
  // internal center of a model, which would leave eyes and lips blurred.
  const depths:number[]=[];const cx=Math.floor(w/2),cy=Math.floor(h/2);
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   const x=cx+dx,y=cy+dy;if(x<0||x>=w||y<0||y>=h)continue;
   const d=z[y*w+x];if(Number.isFinite(d))depths.push(d);
  }
  depths.sort((a,b)=>a-b);focus=depths.length?depths[Math.floor(depths.length/2)]:fallback;
 }
 const src=s.lensScratch??(s.lensScratch=new Uint8ClampedArray(rgba.length));
 // Separable triangular kernel prevents visible multi-image ghosting.
 // Two passes use the same scratch surface; only out-of-focus pixels cost taps.
 for(const horizontal of [true,false]){
  src.set(rgba);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,d=z[i];if(!Number.isFinite(d))continue;
   const r=Math.min(maxBlur,Math.round(Math.max(0,Math.abs(1-focus/d)-.12)*maxBlur*3*strength));if(r<1)continue;
   const n=i*4,tolerance=Math.max(.025,d*.12),center=r+1;
   let red=src[n]*center,green=src[n+1]*center,blue=src[n+2]*center,weight=center;
   for(let k=-r;k<=r;k++){
    if(k===0)continue;
    const px=horizontal?x+k:x,py=horizontal?y:y+k;if(px<0||px>=w||py<0||py>=h)continue;
    const j=py*w+px;if(!Number.isFinite(z[j])||Math.abs(z[j]-d)>tolerance)continue;
    const o=j*4,v=center-Math.abs(k);red+=src[o]*v;green+=src[o+1]*v;blue+=src[o+2]*v;weight+=v;
   }
   rgba[n]=red/weight;rgba[n+1]=green/weight;rgba[n+2]=blue/weight;
  }
 }
}
export function drawDepthScene3D(ctx:StudioCanvasContext,width:number,height:number,objects:readonly Object3D[],o:DepthSceneOptions={}):number{
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid depth scene size.');
 const context=ctx as StudioCanvasContext&{canvas?:{width:number;height:number};getTransform?:()=>{a:number;b:number;c:number;d:number}};const matrix=context.getTransform?.(),parent=context.canvas;const sx=matrix?Math.hypot(matrix.a,matrix.b):Math.min(1,(parent?.width??width)/width),sy=matrix?Math.hypot(matrix.c,matrix.d):Math.min(1,(parent?.height??height)/height);const w=Math.max(1,Math.round(width*sx)),h=Math.max(1,Math.round(height*sy));if(w*h>8_400_000||w>4096||h>4096)throw Error('Native depth surface exceeds 4K pixel budget.');const sh=o.shadowResolution??512;if(![256,512,768].includes(sh))throw Error('Invalid shadow map resolution.');
 const cam=o.camera??{},pos=valid(cam.position??[0,0,6]),target=valid(cam.target??[0,0,0]),forward=unit(sub(target,pos)),right=unit(cross(forward,valid(cam.up??[0,1,0]))),up=cross(right,forward),near=param(cam.near,.05,.001,20),fov=cam.focalLengthMm!==undefined?2*Math.atan(param(cam.sensorHeightMm,24,8,70)/(2*param(cam.focalLengthMm,35,8,300)))*180/Math.PI:param(cam.fov,45,5,150),focal=h/(2*Math.tan(fov*Math.PI/360));
 const light=unit(valid(o.lightDirection??[-.5,.9,1])),fillLight=unit([.82,.45,-.26]),ambient=param(o.ambient,.32),fill=param(o.lighting?.fill,.24),rim=param(o.lighting?.rim,.22),fog=param(o.lighting?.fog,0),fogColor=color(o.lighting?.fogColor??'#adc4d2'),strength=param(o.shadowStrength,.42);
 const lens=o.lens;
 if(lens&&(lens.focusDistance!==undefined&&(!Number.isFinite(lens.focusDistance)||lens.focusDistance<=0||lens.focusDistance>100000)||lens.maxBlur!==undefined&&(!Number.isInteger(lens.maxBlur)||lens.maxBlur<0||lens.maxBlur>12)||lens.strength!==undefined&&(!Number.isFinite(lens.strength)||lens.strength<0||lens.strength>1)))throw Error('Invalid cinematic lens focus, blur or strength.');
 const focus=lens?.focusDistance,lensStrength=lens?param(lens.strength,.72):0,maxBlur=lens?param(lens.maxBlur,Math.max(2,Math.min(8,Math.round(h/180))),0,12):0;
 const s=surface(ctx,w,h,sh),zbuf=s.z,rgba=s.image.data;zbuf.fill(Infinity);rgba.fill(0);
 const tris=geometry(objects),shadow=shadowMap(tris,light,s,o.shadows!==false&&strength>0);let count=0;
 const toScreen=(a:Vertex):Screen=>{const iz=1/a.z;return {x:w/2+focal*a.x*iz,y:h/2-focal*a.y*iz,z:a.z,iz,r:a.rgb[0]*iz,g:a.rgb[1]*iz,b:a.rgb[2]*iz,sx:a.sx*iz,sy:a.sy*iz,sz:a.sz*iz}};
 for(const t of tris){
  const front=dot(t.frontNormal,sub(pos,t.a.w));if(front<=0&&!t.object.doubleSided)continue;
  const base=color(t.object.color??'#14b8a6'),m=t.object.material,rough=m?.roughness??.7,metal=m?.metalness??0,emit=m?.emissive??0;
  const transform=(v:T):Vertex=>{
   const world=v.w,n=front<0?mul(v.normal,-1):v.normal,q=sub(world,pos),cz=dot(q,forward),viewDelta=sub(pos,world),view=len(viewDelta)>1e-9?unit(viewDelta):mul(forward,-1),hv=add(light,view),half=len(hv)>1e-9?unit(hv):light;
   const diffuse=Math.max(0,dot(n,light)),edgeLight=(1-clamp(dot(n,view)))**2.5,shine=Math.max(0,dot(n,half))**Math.max(3,64*(1-rough)),brightness=clamp(ambient+(1-ambient)*diffuse+fill*.25*Math.max(0,dot(n,fillLight))+rim*.24*edgeLight+emit*.6,0,1.4),spec=(.035+.2*metal)*shine+rim*.06*edgeLight;
   const rgb:RGB=m?.pbr?shadePbrMaterial({color:t.object.color??'#14b8a6',normal:n,view,light,roughness:rough,metalness:metal,exposure:o.lighting?.exposure,environment:o.lighting?.environment,emissive:emit,fill,rim}).slice(4,-1).split(',').map(Number) as unknown as RGB:[clamp(base[0]*brightness+255*spec,0,255),clamp(base[1]*brightness+255*spec,0,255),clamp(base[2]*brightness+255*spec,0,255)];
   const f=clamp(fog*cz*.045,0,.75),lp=shadow?.lookup(add(world,mul(n,shadow?shadow.bias*2.8:0)));return{x:dot(q,right),y:dot(q,up),z:cz,rgb:mix(rgb,fogColor,f),sx:lp?.x??0,sy:lp?.y??0,sz:lp?.z??0}
  };
  const clipped=nearClip([transform(t.a),transform(t.b),transform(t.c)],near);if(clipped.length<3)continue;
  for(let j=1;j<clipped.length-1;j++){const a=toScreen(clipped[0]),b=toScreen(clipped[j]),c=toScreen(clipped[j+1]);count++;
   scan(a,b,c,w,h,(i,l0,l1,l2)=>{
    const invz=a.iz*l0+b.iz*l1+c.iz*l2;if(invz<=0)return;const depth=1/invz;if(depth>=zbuf[i])return;zbuf[i]=depth;let k=1;
    if(shadow){const sx=(a.sx*l0+b.sx*l1+c.sx*l2)*depth,sy=(a.sy*l0+b.sy*l1+c.sy*l2)*depth,sz=(a.sz*l0+b.sz*l1+c.sz*l2)*depth,ix=Math.floor(sx),iy=Math.floor(sy);if(ix>=1&&iy>=1&&ix<sh-1&&iy<sh-1){const row=iy*sh+ix,fx=sx-ix,fy=sy-iy,bias=shadow.bias*1.25;const a0=sz>shadow.depth[row]+bias?1:0,a1=sz>shadow.depth[row+1]+bias?1:0,b0=sz>shadow.depth[row+sh]+bias?1:0,b1=sz>shadow.depth[row+sh+1]+bias?1:0;const blocked=(a0*(1-fx)+a1*fx)*(1-fy)+(b0*(1-fx)+b1*fx)*fy;k=1-strength*blocked}}
    const n=i*4;rgba[n]=(a.r*l0+b.r*l1+c.r*l2)*depth*k;rgba[n+1]=(a.g*l0+b.g*l1+c.g*l2)*depth*k;rgba[n+2]=(a.b*l0+b.b*l1+c.b*l2)*depth*k;rgba[n+3]=255;
   })
  }
 }
 if(lens)applyDepthLens(s,focus,len(sub(target,pos)),lensStrength,maxBlur);
 s.ctx.putImageData(s.image,0,0);ctx.drawImage!(s.canvas,0,0,width,height);return count
}

