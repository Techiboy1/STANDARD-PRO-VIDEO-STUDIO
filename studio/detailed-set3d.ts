/** Original, batched, fully local native story environments. Geometry is
 * grouped by material so detailed scenes stay within the 128-object budget. */
import {box3D,roundedBox3D,sphere3D,type Mesh3D,type Object3D,type Vec3} from './mesh3d';
import type {CartoonPlace} from './cinematic';
type Batch={vertices:Vec3[];faces:number[][];normals:Vec3[]};
const box=box3D(1,1,1),bevel=roundedBox3D(1,1,1,.12,4),foliage=sphere3D(1,12,8),shrub=sphere3D(1,10,6);
const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=(a:Vec3):Vec3=>{const l=Math.max(1e-8,Math.hypot(...a));return [a[0]/l,a[1]/l,a[2]/l]};
const cache=new Map<CartoonPlace,Object3D[]>();
export function detailedStorySet3D(place:CartoonPlace):Object3D[]{
 const saved=cache.get(place);if(saved)return saved;
 const mats=new Map<string,Batch>();
 const add=(mesh:Mesh3D,p:Vec3,s:Vec3,color:string)=>{
  let b=mats.get(color);if(!b){b={vertices:[],faces:[],normals:[]};mats.set(color,b)}
  if(mesh.normals){const start=b.vertices.length;for(let i=0;i<mesh.vertices.length;i++){const v=mesh.vertices[i],n=mesh.normals[i];b.vertices.push([p[0]+v[0]*s[0],p[1]+v[1]*s[1],p[2]+v[2]*s[2]]);b.normals.push(unit([n[0]/s[0],n[1]/s[1],n[2]/s[2]]))}for(const f of mesh.faces)b.faces.push(f.map(i=>i+start))}
  else for(const f of mesh.faces){const start=b.vertices.length,vs=f.map(i=>{const v=mesh.vertices[i];return [p[0]+v[0]*s[0],p[1]+v[1]*s[1],p[2]+v[2]*s[2]] as Vec3});const n=unit(cross(sub(vs[1],vs[0]),sub(vs[2],vs[0])));b.vertices.push(...vs);for(let j=0;j<vs.length;j++)b.normals.push(n);b.faces.push(vs.map((_,i)=>start+i))}
 };
 const cube=(p:Vec3,s:Vec3,c:string,rounded=false)=>add(rounded?bevel:box,p,s,c);
 const tree=(x:number,z:number,k:number)=>{cube([x,.63*k,z],[.18*k,1.3*k,.18*k],'#82624b',true);for(let j=0;j<6;j++){const a=j*2.399;add(foliage,[x+Math.cos(a)*.43*k,(1.48+j%3*.23)*k,z+Math.sin(a)*.34*k],[.65*k,.60*k,.55*k],['#4f8457','#65965d','#80ad65'][j%3]);}};
 if(place==='city'||place==='forest'||place==='beach'){
  const street=place==='city';cube([0,-.15,-1],[16,.25,13],street?'#9a9b8b':place==='beach'?'#ddbc85':'#87a26b');
  // Rounded stone slabs, irregular palette and staggered joints.
  const stone=street?['#c8b59c','#d3c4a9','#b7a68d','#c0bbae']:['#c3ae86','#d0bb90','#b9a27c','#bfc1a0'];
  for(let row=0;row<10;row++)for(let j=0;j<9;j++){const x=(j-4)*.63+(row%2)*.21,z=2.6-row*.64;if(!street&&Math.abs(x)>1.9)continue;cube([x,-.02,z],[.61,.08,.62],stone[(row*7+j*3)%4],true)}
  if(street){
   const walls=['#cda383','#e3c4a2','#bfc3a5'],roofs=['#936451','#a26958','#826a60'];
   for(let i=0;i<3;i++){const x=(i-1)*3.25,h=3.3+i%2*.5;cube([x,h*.5,-4.1],[3.1,h,1.3],walls[i],true);cube([x,h+.1,-4.1],[3.25,.25,1.55],roofs[i],true);
    cube([x,.72,-3.40],[.76,1.42,.10],'#6c5547',true);cube([x,.76,-3.335],[.61,1.28,.05],'#526e73',true);
    for(const dx of [-.93,.93])for(const y of [1.0,2.45]){cube([x+dx,y,-3.38],[.72,.83,.12],'#83715e',true);cube([x+dx,y,-3.295],[.57,.68,.045],'#7d9ea8',true);cube([x+dx,y,-3.26],[.055,.66,.035],'#e4d5bc');cube([x+dx,y,-3.26],[.55,.055,.035],'#e4d5bc')}
    cube([x,1.58,-3.10],[2.65,.16,.55],['#a95152','#447b83','#779557'][i],true);for(let j=0;j<7;j++)cube([x-1.1+j*.36,1.56,-2.79],[.135,.19,.06],'#e9d4a9',true);
    cube([x,2.0,-3.35],[2.74,.11,.10],roofs[i]);
   }
   for(const x of [-2.7,2.7]){cube([x,.11,-1.65],[.40,.24,.40],'#946e55',true);add(shrub,[x,.44,-1.65],[.33,.33,.33],'#6e9d65');cube([x,1.10,-2.05],[.08,2.2,.08],'#586d6d');add(shrub,[x,2.2,-2.05],[.15,.2,.15],'#e5c98c')}
  }else{
   for(const [x,z,k] of [[-3.6,-1.9,1.25],[3.4,-2.2,1.35],[-2.3,-4.8,1.55],[1.8,-5.1,1.6],[-5,-5.8,1.8],[5,-5.8,1.7]])tree(x,z,k);
   for(let j=0;j<13;j++){const d=j%2?-1:1,x=d*(2.15+(j%3)*.45),z=-2.6+(j%7)*.64;add(shrub,[x,.19,z],[.39,.31,.32],['#5f8e56','#77a161','#92b36c'][j%3])}
   for(let j=0;j<11;j++){const x=(j-5)*1.6;add(foliage,[x,.45,-7.0],[2.2,1.03+(j%3)*.22,1.6],'#7aa27b')}
  }
 }else if(place==='room'){
  cube([0,-.12,-1],[13,.24,10],'#b9906c');for(let j=0;j<12;j++)cube([(j-5.5)*1.05,.008,-.5],[1.03,.025,8.8],j%2?'#c99d78':'#b9906b');
  cube([0,2.1,-4.4],[12,4.3,.25],'#e3c8a4');cube([-2.4,2.28,-4.21],[2,1.5,.11],'#987762',true);cube([-2.4,2.28,-4.13],[1.78,1.29,.04],'#82b4ca',true);cube([-2.4,2.28,-4.08],[.09,1.2,.045],'#eee1ca');cube([-2.4,2.28,-4.08],[1.7,.08,.045],'#eee1ca');
  cube([2.6,.62,-3.2],[2.3,1.2,.65],'#b47f62',true);for(let j=0;j<6;j++)cube([1.72+j*.29,.8,-2.82],[.24,.66-j%2*.11,.22],['#637e99','#c07863','#d5b166'][j%3],true);cube([2.6,.78,-2.85],[2.2,.07,.55],'#e0b083');
 }else{
  cube([0,-.13,-1],[16,.25,13],'#77678b');for(let j=0;j<16;j++)add(shrub,[(j%2?-1:1)*(2+j%5*.4),.1,-j*.35],[.45,.32,.38],j%2?'#aa9bb4':'#81768f')
 }
 const result=[...mats].map(([color,mesh]):Object3D=>({mesh,color,material:{smooth:true,roughness:.82}}));cache.set(place,result);return result;
}

