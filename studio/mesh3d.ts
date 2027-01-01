import type {StudioCanvasContext} from './types';

export type Vec3 = readonly [number,number,number];
export type Mesh3D = {vertices:readonly Vec3[];faces:readonly (readonly number[])[]; normals?:readonly Vec3[]};
export type Material3D = {roughness?:number;metalness?:number;emissive?:number;opacity?:number;pbr?:boolean;smooth?:boolean};
export type Object3D = {mesh:Mesh3D; position?:Vec3; rotation?:Vec3; scale?:number|Vec3; color?:string; wireframe?:boolean; doubleSided?:boolean; material?:Material3D};
export type Camera3D = {position?:Vec3;target?:Vec3;up?:Vec3;fov?:number;near?:number;focalLengthMm?:number;sensorHeightMm?:number};
export type Scene3DOptions = {camera?:Camera3D;lightDirection?:Vec3;ambient?:number; lighting?:{fill?:number;rim?:number;fog?:number;fogColor?:string;exposure?:number;environment?:number}};
type Point2D={x:number;y:number;depth:number};
type Basis={position:Vec3;right:Vec3;up:Vec3;forward:Vec3;near:number;focal:number;cx:number;cy:number};
type Face={points:Point2D[];depth:number;fill:unknown;wireframe:boolean;opacity:number};
const add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a:Vec3,s:number):Vec3=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:Vec3):Vec3=>{const n=Math.hypot(...a);if(!Number.isFinite(n)||n<1e-10)throw new Error('Invalid 3D direction.');return mul(a,1/n);};
const checkVec=(v:Vec3):Vec3=>{if(v.length!==3||!v.every(Number.isFinite))throw new Error('Invalid 3D vector.');return v;};
const clamp=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x));

/** Axis-aligned native 3D box. Dimensions are world units, positive. */
export function box3D(width=2,height=2,depth=2):Mesh3D{
 if([width,height,depth].some(n=>!Number.isFinite(n)||n<=0))throw new Error('Invalid box dimensions.');
 const x=width/2,y=height/2,z=depth/2;
 return {vertices:[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]],
  faces:[[3,2,1,0],[4,5,6,7],[0,4,7,3],[5,1,2,6],[7,6,2,3],[0,1,5,4]]};
}
/** Closed, outward-facing low-poly sphere with configurable mesh resolution. */
export function sphere3D(radius=1,segments=16,rings=10):Mesh3D{
 if(!Number.isFinite(radius)||radius<=0||!Number.isInteger(segments)||segments<3||segments>64||!Number.isInteger(rings)||rings<2||rings>32)throw new Error('Invalid sphere dimensions or resolution.');
 const vertices:Vec3[]=[[0,radius,0]], faces:number[][]=[];
 for(let r=1;r<rings;r++){
  const p=Math.PI*r/rings;for(let s=0;s<segments;s++){
   const t=2*Math.PI*s/segments;vertices.push([radius*Math.sin(p)*Math.cos(t),radius*Math.cos(p),radius*Math.sin(p)*Math.sin(t)]);
  }
 }
 const bottom=vertices.length;vertices.push([0,-radius,0]);
 const idx=(r:number,s:number)=>1+(r-1)*segments+s%segments;
 const outward=(f:number[])=>{
  const a=vertices[f[0]],b=vertices[f[1]],c=vertices[f[2]];
  if(dot(cross(sub(b,a),sub(c,a)),a)<0)f.reverse();
  faces.push(f);
 };
 for(let s=0;s<segments;s++)outward([0,idx(1,s),idx(1,s+1)]);
 for(let r=1;r<rings-1;r++)for(let s=0;s<segments;s++)outward([idx(r,s),idx(r+1,s),idx(r+1,s+1),idx(r,s+1)]);
 for(let s=0;s<segments;s++)outward([idx(rings-1,s),bottom,idx(rings-1,s+1)]);
 return {vertices,faces,normals:vertices.map(v=>unit(v))};
}

function cameraBasis(width:number,height:number,camera:Camera3D={}):Basis {
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw new Error('Invalid 3D canvas.');
 const position=checkVec(camera.position??[0,0,6]), target=checkVec(camera.target??[0,0,0]);
 const forward=unit(sub(target,position)),right=unit(cross(forward,checkVec(camera.up??[0,1,0]))),up=cross(right,forward);
 const lens=camera.focalLengthMm,sensor=camera.sensorHeightMm??24;
 if(lens!==undefined&&(!Number.isFinite(lens)||lens<8||lens>300||!Number.isFinite(sensor)||sensor<8||sensor>70))throw Error('Invalid focal length or sensor.');
 const fov=lens!==undefined?Math.atan(sensor/(2*lens))*360/Math.PI:camera.fov??45,near=camera.near??0.05;
 if(!Number.isFinite(fov)||fov<5||fov>150||!Number.isFinite(near)||near<=0)throw new Error('Invalid camera lens.');
 return {position,right,up,forward,near,focal:height/(2*Math.tan(fov*Math.PI/360)),cx:width/2,cy:height/2};
}
function cameraPoint(v:Vec3,b:Basis):Vec3{const p=sub(v,b.position);return [dot(p,b.right),dot(p,b.up),dot(p,b.forward)];}
function project(v:Vec3,b:Basis):Point2D{return {x:b.cx+b.focal*v[0]/v[2],y:b.cy-b.focal*v[1]/v[2],depth:v[2]};}
/** Projects a world coordinate using perspective. Null means behind the near plane. */
export function project3D(point:Vec3,width:number,height:number,camera:Camera3D={}):Point2D|null {
 const b=cameraBasis(width,height,camera),v=cameraPoint(checkVec(point),b);
 return v[2]<b.near?null:project(v,b);
}
function transform(v:Vec3,position:Vec3,rotation:Vec3,scale:Vec3):Vec3 {
 let x=v[0]*scale[0],y=v[1]*scale[1],z=v[2]*scale[2];
 const [rx,ry,rz]=rotation;
 [y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];
 [x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];
 [x,y]=[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)];
 return add([x,y,z],position);
}
function clipNear(poly:Vec3[],near:number):Vec3[]{
 const clipped:Vec3[]=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],ain=a[2]>=near,bin=b[2]>=near;
  if(ain)clipped.push(a);
  if(ain!==bin){const t=(near-a[2])/(b[2]-a[2]);clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near]);}
 }
 return clipped;
}
function shade(hex:string,light:number,highlight=0,fog=0,fogColor="#adc4d2"):string{
 const h=hex.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i);if(!h)throw new Error('3D object color must be hex, e.g. #14B8A6.');
 const s=h[1].length===3?h[1].split('').map(c=>c+c).join(''):h[1];const n=parseInt(s,16);
 const f=/^#[0-9a-f]{6}$/i.test(fogColor)?parseInt(fogColor.slice(1),16):0xadc4d2;
 const c=(v:number,b:number)=>Math.round(clamp((v*light+255*highlight)*(1-fog)+b*fog,0,255));
 return 'rgb('+c(n>>16,f>>16)+','+c(n>>8&255,f>>8&255)+','+c(n&255,f&255)+')';
}
/** Software mesh renderer: true XYZ geometry, XYZ rotation in radians, camera look-at, perspective, flat lighting, near clipping, and painter depth ordering. */
export function drawMeshScene3D(ctx:StudioCanvasContext,width:number,height:number,objects:readonly Object3D[],options:Scene3DOptions={}):number{
 if(objects.length>128)throw new Error('Too many 3D objects (maximum 128).');
 const basis=cameraBasis(width,height,options.camera),light=unit(checkVec(options.lightDirection??[-0.5,0.9,1])),ambient=options.ambient??0.3;
 if(!Number.isFinite(ambient)||ambient<0||ambient>1)throw new Error('Invalid ambient light.');
 const faces:Face[]=[];let vertices=0,faceCount=0;
 const lighting=options.lighting;
 const param=(n:number|undefined,f:number)=>{const v=n??f;if(!Number.isFinite(v)||v<0||v>1)throw Error('Invalid 3D material or lighting value.');return v;};
 const fill=param(lighting?.fill,0),rim=param(lighting?.rim,0),fog=param(lighting?.fog,0);
 const fillLight=unit([.82,.45,-.26]);
 for(const o of objects){
  vertices+=o.mesh.vertices.length;faceCount+=o.mesh.faces.length;
  if(vertices>50000||faceCount>50000)throw new Error('3D mesh budget exceeded.');
  const position=checkVec(o.position??[0,0,0]),rotation=checkVec(o.rotation??[0,0,0]);
  const scale=checkVec(typeof o.scale==='number'?[o.scale,o.scale,o.scale]:o.scale??[1,1,1]);
  if(scale.some(n=>n<=0))throw new Error('3D scale must be positive.');
  const world=o.mesh.vertices.map(v=>transform(checkVec(v),position,rotation,scale)),cam=world.map(v=>cameraPoint(v,basis));
  const material=o.material;
  const rough=param(material?.roughness,.8),metal=param(material?.metalness,0),emissive=param(material?.emissive,0),opacity=param(material?.opacity,1);
  const normals=material&&o.mesh.normals?.length===world.length?o.mesh.normals.map(v=>unit(transform([v[0]/scale[0],v[1]/scale[1],v[2]/scale[2]],[0,0,0],rotation,[1,1,1]))):undefined;
  for(const f of o.mesh.faces){
   if(f.length<3||f.length>64||f.some(i=>!Number.isInteger(i)||i<0||i>=world.length))throw new Error('Invalid mesh face.');
   const a=world[f[0]],b=world[f[1]],c=world[f[2]];
   const n0=cross(sub(b,a),sub(c,a));if(Math.hypot(...n0)<1e-10)continue;
   const n=unit(n0),front=dot(n,sub(basis.position,a));if(front<=0&&!o.doubleSided&&!o.wireframe)continue;
   const clipped=clipNear(f.map(i=>cam[i]),basis.near);if(clipped.length<3)continue;
   const pts=clipped.map(v=>project(v,basis)),depth=pts.reduce((s,p)=>s+p.depth,0)/pts.length;
   let surface=n;
   if(normals){const normal=f.reduce((sum,i)=>add(sum,normals[i]),[0,0,0] as Vec3);if(Math.hypot(...normal)>1e-9)surface=unit(normal);}
   if(front<0)surface=mul(surface,-1);
   let intensity=ambient+(1-ambient)*Math.max(0,dot(surface,light)),highlight=0,faceView:Vec3=mul(basis.forward,-1);
   if(material||lighting){
    const centroid=f.reduce((sum,i)=>add(sum,world[i]),[0,0,0] as Vec3),viewDelta=sub(basis.position,mul(centroid,1/f.length));
    const view=Math.hypot(...viewDelta)>1e-9?unit(viewDelta):mul(basis.forward,-1);faceView=view;
    const halfVector=add(light,view),h=Math.hypot(...halfVector)>1e-9?unit(halfVector):light;
    const spec=Math.pow(Math.max(0,dot(surface,h)),Math.max(3,64*(1-rough)));
    const edge=Math.pow(1-clamp(dot(surface,view),0,1),2.5);
    intensity=clamp(intensity+fill*.33*Math.max(0,dot(surface,fillLight))+rim*.32*edge+emissive*.65,0,1.4);
    highlight=(.035+.23*metal)*spec+rim*.075*edge;
   }
   const fogFactor=clamp(fog*depth*.045,0,.75),color=o.color??'#14B8A6';
   const surfaceColor=(normal:Vec3):string=>material?.pbr?shadePbrMaterial({color,normal,view:faceView,light,roughness:rough,metalness:metal,exposure:lighting?.exposure,environment:lighting?.environment,emissive,fill,rim}):shade(color,ambient+(1-ambient)*Math.max(0,dot(normal,light))+fill*.33*Math.max(0,dot(normal,fillLight)),highlight,fogFactor,lighting?.fogColor);
   let paint:unknown=material?.pbr?surfaceColor(surface):shade(color,intensity,highlight,fogFactor,lighting?.fogColor);
   // Vertex-normal shading interpolated across polygon in screen-space. Optional for expensive final shots.
   if(material?.smooth&&normals&&pts.length===f.length&&f.every(i=>cam[i][2]>=basis.near)){
    const values=f.map(i=>dot(normals[i],light));let low=0,high=0;for(let i=1;i<values.length;i++){if(values[i]<values[low])low=i;if(values[i]>values[high])high=i;}
    const pa=pts[low],pb=pts[high];if(low!==high&&Math.hypot(pa.x-pb.x,pa.y-pb.y)>.15){const ramp=ctx.createLinearGradient(pa.x,pa.y,pb.x,pb.y);ramp.addColorStop(0,surfaceColor(normals[f[low]]));ramp.addColorStop(1,surfaceColor(normals[f[high]]));paint=ramp;}
   }
   faces.push({points:pts,depth,fill:paint,wireframe:!!o.wireframe,opacity});
  }
 }
 faces.sort((a,b)=>b.depth-a.depth);
 ctx.save();
 try{
  ctx.globalAlpha=1;ctx.lineJoin='round';ctx.lineWidth=1;
  for(const f of faces){ctx.globalAlpha=f.opacity;ctx.beginPath();ctx.moveTo(f.points[0].x,f.points[0].y);for(const p of f.points.slice(1))ctx.lineTo(p.x,p.y);ctx.closePath();
   if(!f.wireframe){ctx.fillStyle=f.fill;ctx.fill();}ctx.strokeStyle=f.fill;ctx.stroke();
  }
 }finally{ctx.restore();}
 return faces.length;
}

/** Linear-space Cook-Torrance GGX direct lighting, Schlick Fresnel, Smith visibility,
 * and a bounded analytic sky/ground environment rather than real HDRI or ray tracing. */
export interface PbrShadingInput{color:string;normal:Vec3;view:Vec3;light:Vec3;roughness:number;metalness:number;exposure?:number;environment?:number;emissive?:number;fill?:number;rim?:number}
export function shadePbrMaterial(input:PbrShadingInput):string{
 const m=/^#([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(input.color);if(!m)throw Error('PBR base color must be hexadecimal.');
 const h=m[1].length===3?m[1].split('').map(x=>x+x).join(''):m[1],rgb=parseInt(h,16);
 const n=unit(checkVec(input.normal)),v=unit(checkVec(input.view)),l=unit(checkVec(input.light)),hv=add(l,v),half=Math.hypot(...hv)>1e-8?unit(hv):n;
 const rough=clamp(input.roughness,.10,1),metal=clamp(input.metalness,0,1),exposure=clamp(input.exposure??1,.1,4),environment=clamp(input.environment??.7,0,4),emissive=clamp(input.emissive??0,0,1);
 if(![rough,metal,exposure,environment,emissive].every(Number.isFinite))throw Error('Invalid material parameters.');
 const fill=clamp(input.fill??0,0,1),rim=clamp(input.rim??0,0,1);
 if(![fill,rim].every(Number.isFinite))throw Error('Invalid PBR secondary lighting.');
 const secondary=Math.max(0,dot(n,unit([.82,.45,.26])))*fill*.40,edge=rim*(1-Math.max(0,dot(n,v)))**2.5*.36;
 const nl=Math.max(0,dot(n,l)),nv=Math.max(.001,dot(n,v)),nh=Math.max(0,dot(n,half)),vh=Math.max(0,dot(v,half)),a=rough*rough,a2=a*a;
 const d=a2/(Math.PI*Math.max(1e-6,(nh*nh*(a2-1)+1)**2)),k=(rough+1)**2/8,g=(x:number)=>x/(x*(1-k)+k);
 const visibility=g(nv)*g(nl),reflected=sub(mul(n,2*nv),v),sky=clamp(reflected[1]*.5+.5,0,1);
 const linear=(x:number)=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4};
 const colors=[rgb>>16,rgb>>8&255,rgb&255].map(linear);
 const output=colors.map((base,i)=>{
  const f0=.04*(1-metal)+base*metal,f=f0+(1-f0)*(1-vh)**5,diffuse=(1-f)*(1-metal)*base/Math.PI;
  const spec=d*visibility*f/Math.max(.004,4*nv*Math.max(.001,nl));
  const environmentColor=[.95,1.04,1.12][i]*sky+[.68,.55,.46][i]*(1-sky);
  const lighting=(diffuse+spec)*nl*2.6+environment*environmentColor*(base*(1-metal)*.43+f0*(.30+(1-rough)*.70))+base*emissive+base*(1-metal)*secondary+f0*(secondary*.4+edge)+base*(1-metal)*edge*.6;
  const x=Math.max(0,lighting*exposure),mapped=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1);
  return Math.round(255*(mapped<=.0031308?12.92*mapped:1.055*mapped**(1/2.4)-.055));
 });
 return 'rgb('+output.join(',')+')';
}

// Rounded hard-surface cuboid with curved normals and true beveled geometry.
// All faces are tessellated; duplicate seam vertices carry identical normals.
export function roundedBox3D(width=1,height=1,depth=1,radius=.10,steps=4):Mesh3D{
 if(![width,height,depth,radius].every(Number.isFinite)||Math.min(width,height,depth)<=0||radius<=0||radius>=Math.min(width,height,depth)/2||!Number.isInteger(steps)||steps<2||steps>12)throw Error('Invalid rounded box dimensions.');
 const h:Vec3=[width/2,height/2,depth/2],inner:Vec3=[h[0]-radius,h[1]-radius,h[2]-radius],vertices:Vec3[]=[],normals:Vec3[]=[],faces:number[][]=[];
 for(let axis=0;axis<3;axis++)for(const dir of [-1,1]){const u=(axis+1)%3,v=(axis+2)%3,start=vertices.length;
  for(let y=0;y<=steps;y++)for(let x=0;x<=steps;x++){
   // Sample beveled edge bands and the flat center rather than wasting points across the flat surface.
   const p=[0,0,0];p[axis]=dir*h[axis];const coord=(i:number,a:number)=>{const t=i/steps;return t<=.25?-h[a]+radius*(t/.25):t>=.75?inner[a]+radius*((t-.75)/.25):-inner[a]+2*inner[a]*((t-.25)/.5)};p[u]=coord(x,u);p[v]=coord(y,v);
   const q:Vec3=[clamp(p[0],-inner[0],inner[0]),clamp(p[1],-inner[1],inner[1]),clamp(p[2],-inner[2],inner[2])],n=unit(sub(p as unknown as Vec3,q));normals.push(n);vertices.push(add(q,mul(n,radius)));
  }
  for(let y=0;y<steps;y++)for(let x=0;x<steps;x++){const a=start+y*(steps+1)+x,b=a+1,c=b+steps+1,d=a+steps+1,f=[a,b,c,d];const n=cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a]));if(dot(n,normals[a])<0)f.reverse();faces.push(f)}
 }
 return{vertices,faces,normals}
}

