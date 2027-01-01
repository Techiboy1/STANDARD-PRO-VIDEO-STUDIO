import {directedCameraAt,type CinematicDirector,type DirectedCamera} from './camera-director';
import type {DepthLensOptions} from './depth3d';
import {drawCartoonWorld,cartoonActor3D,cartoonAnimal3D,drawCinematicCartoon3D,motionAt,cartoonPose,type CartoonAction,type CartoonEmotion,type CartoonPlace,type MotionKey} from './cinematic';
import {groundedGait} from './character-motion';
import {facePerformanceAt} from './creative-performance';
import {drawTalkingMouth,type MouthPose} from './lip-sync';
import type {StudioCanvasContext,SceneDefinition} from './types';
import {sphere3D,box3D,roundedBox3D,type Mesh3D,type Object3D,type Vec3,type Camera3D} from './mesh3d';
export type StoryKind='human'|'cat'|'dog'|'rabbit'|'fox'|'bear'|'crow'|'parrot'|'pigeon'|'chick'|'robot';
export type StoryAction=CartoonAction|'hug'|'react'|'hop';
export interface StoryCharacter {id:string;kind:StoryKind;color:string;accent?:string;skin?:string;hair?:string;hairStyle?:'short'|'long'|'curly'|'cap';seed?:number}
export interface StoryActor {character:StoryCharacter;x:number;y:number;scale?:number;facing?:1|-1;action?:StoryAction;emotion?:CartoonEmotion;keys?:readonly {at:number;x?:number;y?:number;scale?:number;action?:StoryAction;emotion?:CartoonEmotion;facing?:1|-1;ease?:MotionKey['ease']}[]}
export interface StoryStageOptions {place:CartoonPlace;time:number;day?:'day'|'sunset'|'night';style?:'cel'|'shaded';camera?:{x?:number;zoom?:number};actors:readonly StoryActor[];mouthForSpeaker?:(id:string)=>MouthPose;emotionForSpeaker?:(id:string,fallback?:CartoonEmotion)=>CartoonEmotion}
const kinds:StoryKind[]=['human','cat','dog','rabbit','fox','bear','crow','parrot','pigeon','chick','robot'];
const actions:StoryAction[]=['idle','walk','run','wave','jump','talk','point','sit','hug','react','hop'];
const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v));
const finite=(v:number,min:number,max:number,label:string)=>{if(!Number.isFinite(v)||v<min||v>max)throw Error('Invalid story '+label);return v};
function shade(c:string,f:number){if(!/^#[0-9a-f]{6}$/i.test(c))throw Error('Character colors must be six-digit hex.');const n=parseInt(c.slice(1),16);return '#'+[n>>16,n>>8&255,n&255].map(v=>Math.round(clamp(v*f,0,255)).toString(16).padStart(2,'0')).join('')}
function hash(s:string){return [...s].reduce((v,x)=>(v*31+x.charCodeAt(0))%10007,0)}
function validate(actor:StoryActor){const c=actor.character;if(!c||!kinds.includes(c.kind)||typeof c.id!=='string'||!c.id.trim()||c.id.length>48)throw Error('Invalid story character ID or kind.');shade(c.color,1);for(const color of [c.accent,c.hair,c.skin])if(color)shade(color,1);finite(actor.x,-2000,2000,'x');finite(actor.y,-1000,2000,'y');finite(actor.scale??1,.2,4,'scale');if(!actions.includes(actor.action??'idle'))throw Error('Unknown story action.');const keys=actor.keys??[];if(keys.length>128)throw Error('Too many story actor keyframes.');for(let i=0;i<keys.length;i++){const k=keys[i];finite(k.at,0,14400,'key time');if(i&&k.at<=keys[i-1].at)throw Error('Story actor keys must be ordered.');if(k.x!==undefined)finite(k.x,-2000,2000,'key x');if(k.y!==undefined)finite(k.y,-1000,2000,'key y');if(k.scale!==undefined)finite(k.scale,.2,4,'key scale');if(k.action&&!actions.includes(k.action))throw Error('Unknown story key action.');}}
export function storyActorAt(a:StoryActor,t:number){validate(a);finite(t,0,14400,'time');const keys=a.keys??[];const axis=(f:'x'|'y'|'scale',initial:number)=>{const points=keys.filter(k=>k[f]!==undefined).map(k=>({at:k.at,value:k[f]!,ease:k.ease}));if(!points.length||points[0].at>0)points.unshift({at:0,value:initial,ease:'linear'});return motionAt(points,t)};let action=a.action??'idle',emotion=a.emotion??'neutral',facing=a.facing??1;let lastActionTime=0,origin=a.x;for(const k of keys){if(k.at>t)break;if(k.action&&k.action!==action){action=k.action;lastActionTime=k.at;origin=axisAtX(k.at)}if(k.emotion)emotion=k.emotion;if(k.facing)facing=k.facing}function axisAtX(time:number){const p=keys.filter(k=>k.x!==undefined).map(k=>({at:k.at,value:k.x!,ease:k.ease}));if(!p.length||p[0].at>0)p.unshift({at:0,value:a.x,ease:'linear'});return motionAt(p,time)}return {x:axis('x',a.x),y:axis('y',a.y),scale:axis('scale',a.scale??1),action,emotion,facing,local:t-lastActionTime,distance:axis('x',a.x)-origin}}
type P=ReturnType<typeof storyActorAt>;
const oval=(c:StudioCanvasContext,x:number,y:number,rx:number,ry:number,fill:unknown,outline=true)=>{c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,2*Math.PI);c.fillStyle=fill;c.fill();if(outline){c.strokeStyle='#29323e';c.lineWidth=1.6;c.stroke()}};
function shape(c:StudioCanvasContext,fill:unknown,fn:()=>void,outline=true){c.beginPath();fn();c.closePath();c.fillStyle=fill;c.fill();if(outline){c.strokeStyle='#29323e';c.lineJoin='round';c.lineWidth=1.8;c.stroke()}}
function stroke(c:StudioCanvasContext,x:number,y:number,x2:number,y2:number,co:string,w:number){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=w;c.strokeStyle=co;c.lineCap='round';c.stroke()}
function capsule(c:StudioCanvasContext,x:number,y:number,x2:number,y2:number,r:number,co:string){const dx=x2-x,dy=y2-y,len=Math.max(.001,Math.hypot(dx,dy)),nx=-dy/len*r,ny=dx/len*r;shape(c,co,()=>{c.moveTo(x+nx,y+ny);c.lineTo(x2+nx,y2+ny);c.quadraticCurveTo(x2+dx/len*r,y2+dy/len*r,x2-nx,y2-ny);c.lineTo(x-nx,y-ny);c.quadraticCurveTo(x-dx/len*r,y-dy/len*r,x+nx,y+ny)});}
function fill(c:StudioCanvasContext,color:string,x:number,y:number,r:number,style:'cel'|'shaded'){if(style==='cel')return color;const g=c.createRadialGradient(x-r*.35,y-r*.35,0,x,y,r*1.2);g.addColorStop(0,shade(color,1.23));g.addColorStop(.65,color);g.addColorStop(1,shade(color,.65));return g}
const isBird=(kind:StoryKind)=>['crow','parrot','pigeon','chick'].includes(kind);
function paintCharacter(c:StudioCanvasContext,ch:StoryCharacter,p:P,t:number,m:MouthPose,emotion:CartoonEmotion,style:'cel'|'shaded'){
 const bird=isBird(ch.kind),human=ch.kind==='human',robot=ch.kind==='robot',color=ch.color,accent=ch.accent??(bird?ch.kind==='crow'?'#536982':ch.kind==='parrot'?'#f8cf58':ch.kind==='pigeon'?'#d8c8e2':'#fce5a1':'#f4dfc3'),skin=ch.skin??'#f3c798',hair=ch.hair??'#47322e',seed=ch.seed??hash(ch.id);
 const moving=p.action==='walk'||p.action==='run',stride=p.action==='run'?65:43,gait=moving?groundedGait({distance:p.distance,stride:p.scale*stride,lift:p.scale*(p.action==='run'?13:8)}):null;
 const jump=p.action==='hop'||p.action==='jump'?Math.sin(Math.PI*clamp(p.local))*24:0;
 const face=facePerformanceAt(t,seed,emotion,m.open),bob=moving?Math.abs(Math.sin(p.distance/(p.scale*stride)*Math.PI*2))*3:Math.sin(t*2.2+seed)*.8;
 c.save();c.translate(p.x,p.y);c.scale(p.scale*p.facing,p.scale);oval(c,0,1,24,5,'rgba(32,41,35,.18)',false);c.translate(0,-jump-bob);
 const bodyY=human?-47:-33,headY=human?-102:-72,headR=human?32:33;
 if(!human&&!bird&&!robot){c.save();c.translate(-22,bodyY+6);c.rotate(Math.sin(t*3)*.2);shape(c,color,()=>{c.moveTo(0,0);c.bezierCurveTo(-40,11,-48,-27,-30,-35);c.bezierCurveTo(-37,-14,-20,-7,0,-8)});c.restore()}
 if(bird){for(let i=0;i<4;i++){c.save();c.translate(-19+i*3,bodyY+9);c.rotate(-.7+i*.15);oval(c,0,17,5.5,20,shade(color,.67+i*.07));c.restore()}}
 for(let i=0;i<2;i++){const d=i?1:-1,f=gait?.[i],fx=f?f.offset*p.facing/p.scale:d*11,fy=-6+jump+bob-(f?f.lift/p.scale:0);capsule(c,d*10,bodyY+18,fx,fy,bird?2.5:5,bird?'#9d6740':shade(human?'#425674':color,.72));oval(c,fx+4,fy+1,bird?9:12,bird?4:6,bird?(ch.kind==='crow'?'#69717e':'#eb9c43'):'#314557')}
 const arm=(side:number)=>{c.save();c.translate(side*21,bodyY-8);let a=.14*Math.sin(t*2+side);if(moving)a=side*.7*Math.sin(p.distance/(p.scale*stride)*Math.PI*2);if(p.action==='wave'&&side===1)a=-1.5+.3*Math.sin(t*8);if(p.action==='point'&&side===1)a=-1.1;if(p.action==='hug')a=side*-.85;if(p.action==='talk')a=side*.25*Math.sin(t*4);c.rotate(a);if(bird){shape(c,fill(c,shade(color,.78),0,9,22,style),()=>{c.moveTo(0,-9);c.bezierCurveTo(14,-1,14,27,0,33);c.bezierCurveTo(-11,20,-11,0,0,-9)});for(let j=0;j<3;j++)stroke(c,1-j*3,13,3-j*3,26,shade(color,.57),1.3)}else{capsule(c,0,0,side*7,19,6.5,shade(color,.84));capsule(c,side*7,18,side*10,32,5,human?skin:color);oval(c,side*10,32,7,7,human?skin:color);if(human)stroke(c,side*10-2,32,side*10+1,35,shade(skin,.78),1.1)}c.restore()};
 arm(-1);oval(c,0,bodyY,human?25:27,human?29:30,fill(c,color,0,bodyY,36,style));if(bird){oval(c,3,bodyY+2,18,22,fill(c,accent,2,bodyY,24,style));if(style==='shaded')for(let row=0;row<4;row++)for(let j=0;j<4;j++){const x=(j-1.5)*6+(row%2)*2;oval(c,x,bodyY-10+row*6,3.7,3.5,shade(accent,row%2?.92:1.06),false)}}else if(human){shape(c,'#f7f2df',()=>{c.moveTo(-10,bodyY-22);c.lineTo(0,bodyY-13);c.lineTo(10,bodyY-22)});stroke(c,-18,bodyY+21,18,bodyY+21,shade(color,.75),1.7)}else oval(c,0,bodyY+2,16,19,accent);arm(1);
 c.save();c.translate(0,headY);c.rotate(face.headTilt*.12);const headColor=human?skin:color;
 if(human&&ch.hairStyle==='long')oval(c,0,8,37,40,hair);
 if(!bird&&!human&&!robot){for(const d of [-1,1]){if(ch.kind==='rabbit'){c.save();c.translate(d*17,-25);c.rotate(d*.18);oval(c,0,-14,10,26,color);oval(c,0,-14,4.5,18,'#e9b2b6',false);c.restore()}else if(ch.kind==='cat'||ch.kind==='fox')shape(c,color,()=>{c.moveTo(d*13,-19);c.lineTo(d*31,-42);c.lineTo(d*35,-9)});else oval(c,d*29,-19,12,ch.kind==='dog'?21:13,shade(color,.82))}}
 oval(c,0,0,headR,robot?30:31,fill(c,headColor,0,0,37,style));
 if(human){for(const d of [-1,1])oval(c,d*31,4,6,9,skin);shape(c,hair,()=>{c.moveTo(-31,-4);c.bezierCurveTo(-39,-38,14,-43,31,-19);c.lineTo(31,-5);c.quadraticCurveTo(12,-17,11,-25);c.quadraticCurveTo(-8,-7,-31,-4)});if(ch.hairStyle==='curly')for(let j=0;j<6;j++)oval(c,-24+j*9,-27-Math.sin(j*.63)*3,9,9,hair,false);if(ch.hairStyle==='cap')oval(c,0,-24,33,11,color)}
 if(bird&&ch.kind!=='crow')for(let j=0;j<3;j++){c.save();c.translate(-5+j*6,-28);c.rotate(-.28+j*.25);oval(c,0,-6,4.5,10,accent);c.restore()}
 const eyeWidth=human?8.5:10.5,eyeH=Math.max(1.2,(emotion==='surprised'?12:9)*(1-face.blink)*(1-face.squint*.21));
 for(const d of [-1,1]){const x=d*13;oval(c,x,-2,eyeWidth,eyeH,'#fffdf6');if(eyeH>2){oval(c,x+face.gazeX*4+1,-2+face.gazeY*2,4.5,Math.min(6,eyeH*.76),'#26323d',false);oval(c,x+face.gazeX*4+2.5,-4+face.gazeY*2,1.4,1.4,'#fff',false)}const slope=(emotion==='angry'?d*4:emotion==='sad'?-d*3:0);stroke(c,x-7,-15+slope-face.browRaise*4,x+7,-15-slope-face.browRaise*4,human?hair:shade(color,.52),2.6);if(emotion==='happy'||emotion==='sad')oval(c,x+d*5,10,6,3,'rgba(239,121,112,.28)',false)}
 if(bird){const bill=ch.kind==='crow'?'#35485c':ch.kind==='pigeon'?'#a887a0':'#ffa743',g=Math.max(0,m.open)*11;if(m.open>.05)oval(c,1,15+g*.3,9,3+g*.48,'#602c35');shape(c,bill,()=>{c.moveTo(-10,9);c.quadraticCurveTo(8,5,ch.kind==='crow'?23:16,12);c.quadraticCurveTo(8,16,-8,15)});shape(c,shade(bill,.83),()=>{c.moveTo(-8,15+g*.8);c.lineTo(ch.kind==='crow'?18:12,16+g*.8);c.quadraticCurveTo(4,24+g*.56,-8,15+g*.8)})}
 else {if(!human&&!robot)oval(c,0,9,5,4,'#4f3540');else if(human)oval(c,0,7,4,4,shade(skin,.88),false);if(m.open>.025)drawTalkingMouth(c,0,19,19,14,m);else{c.beginPath();c.moveTo(-9,18);c.quadraticCurveTo(0,emotion==='sad'||emotion==='angry'?12:29,9,18);c.strokeStyle='#723c43';c.lineWidth=2.5;c.stroke()}}
 c.restore();c.restore();
}
function townStage(c:StudioCanvasContext,width:number,height:number,time:number,pan:number,zoom:number,day?:'day'|'sunset'|'night'){
 c.save();try{c.scale(width/640,height/360);const night=day==='night',warm=day==='sunset';const sky=c.createLinearGradient(0,0,0,240);sky.addColorStop(0,night?'#263c63':warm?'#e4a4ad':'#7fccec');sky.addColorStop(1,night?'#7880a5':warm?'#f8d5a4':'#e3f2e6');c.fillStyle=sky;c.fillRect(0,0,640,360);
 c.translate(320,180);c.scale(zoom,zoom);c.translate(-320-pan*.35,-180);for(let i=0;i<5;i++){const x=((i*170+time*3)%910)-100;oval(c,x,38+i%2*19,43,13,night?'#b1bfd4':'#fff8df',false);oval(c,x-12,29+i%2*19,22,18,night?'#b1bfd4':'#fff8df',false)}
 for(let i=-3;i<9;i++){let x=i*110+10;const w=107,h=135+(i%3+3)%3*20,y=253-h;const colors=['#d3ab87','#e2c49d','#a6bfb8','#c9b1b1'],base=colors[(i+12)%4];c.fillStyle=shade(base,.88);c.fillRect(x+3,y+3,w,h);shape(c,base,()=>{c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w,253);c.lineTo(x,253)},false);shape(c,shade(base,.68),()=>{c.moveTo(x-4,y);c.lineTo(x+w+4,y);c.lineTo(x+w-10,y-17);c.lineTo(x+8,y-17)},false);
 for(let row=0;row<2;row++)for(let j=0;j<3;j++){const px=x+13+j*29,py=y+15+row*34;c.fillStyle='#766f6b';c.fillRect(px,py,18,24);c.fillStyle=night?'#f7d18c':'#7196a6';c.fillRect(px+2,py+2,14,20);stroke(c,px+9,py+3,px+9,py+21,'#e8d5bb',1.3);stroke(c,px+2,py+12,px+16,py+12,'#e8d5bb',1.3)}
 c.fillStyle='#886b55';c.fillRect(x+9,216,w-18,34);c.fillStyle=night?'#b2baab':'#70959a';c.fillRect(x+13,220,35,26);c.fillRect(x+52,220,40,26);const awning=['#bc5f5b','#547e9d','#6e9c79','#c58c52'][(i+12)%4];shape(c,awning,()=>{c.moveTo(x+5,208);c.lineTo(x+w-5,208);c.lineTo(x+w+1,219);c.lineTo(x-1,219)},false);for(let j=0;j<5;j++){c.fillStyle=j%2?'#f4dfba':awning;c.fillRect(x+1+j*21,214,20,5)}}
 c.fillStyle='#a6aa9b';c.fillRect(-500,252,1700,15);c.fillStyle='#d7c9ae';c.fillRect(-500,267,1700,93);for(let row=0;row<5;row++){const y=268+row*21;stroke(c,-500,y,1200,y,'#b4aa97',1);for(let j=-9;j<18;j++){const x=j*72+row%2*36;stroke(c,x,y,x+5,y+21,'#b4aa97',1)}}
 for(const x of [74,570]){stroke(c,x,248,x,171,'#586b66',4);oval(c,x,169,8,10,night?'#ffe4a6':'#a7bfaf');c.fillStyle='#9f7c62';c.fillRect(x-15,240,30,15);oval(c,x,236,21,10,'#79a86f',false)}
 }finally{c.restore()}
}
export function drawStoryStage2D(ctx:StudioCanvasContext,width:number,height:number,o:StoryStageOptions){
 if(o.actors.length>8||new Set(o.actors.map(a=>a.character.id)).size!==o.actors.length)throw Error('Use at most eight unique named story actors.');const zoom=finite(o.camera?.zoom??1,.65,2.5,'camera zoom'),x=finite(o.camera?.x??0,-640,640,'camera pan');
 if(o.place==='city')townStage(ctx,width,height,o.time,x,zoom,o.day);else drawCartoonWorld(ctx,width,height,{place:o.place,time:o.time,day:o.day,zoom,cameraX:x});
 ctx.save();try{ctx.scale(width/640,height/360);ctx.translate(320,180);ctx.scale(zoom,zoom);ctx.translate(-320-x,-180);const actors=o.actors.map(a=>({a,p:storyActorAt(a,o.time)})).sort((a,b)=>a.p.y-b.p.y);for(const {a,p} of actors){const id=a.character.id;paintCharacter(ctx,a.character,p,o.time,o.mouthForSpeaker?.(id)??{open:0,shape:'closed'},o.emotionForSpeaker?.(id,p.emotion)??p.emotion,o.style??'cel')}}finally{ctx.restore()}
}
const bodyMesh=sphere3D(1,28,18),detailMesh=sphere3D(1,16,10);
function featherChestMesh():Mesh3D{
 const source=sphere3D(1,8,5),vertices:Vec3[]=[],normals:Vec3[]=[],faces:number[][]=[];
 for(let row=0;row<5;row++)for(let j=0;j<5;j++){
  const x=(j-2)*.11+(row%2)*.045,y=.35+row*.105;
  const q=1-(x/.34)**2-((y-.58)/.41)**2;if(q<.15)continue;
  const z=.27+.16*Math.sqrt(q)+.012,offset=vertices.length,sx=.064,sy=.078,sz=.020;
  for(const v of source.vertices)vertices.push([x+v[0]*sx,y+v[1]*sy,z+v[2]*sz]);
  for(const n of source.normals!){const k=[n[0]/sx,n[1]/sy,n[2]/sz] as Vec3,l=Math.hypot(...k);normals.push([k[0]/l,k[1]/l,k[2]/l])}
  for(const f of source.faces)faces.push(f.map(i=>i+offset))
 }
 return{vertices,faces,normals}
}
const featherChest=featherChestMesh();
export function storyBird3D(ch:StoryCharacter,position:Vec3,scale:number,yaw:number,t:number,emotion:CartoonEmotion,mouth:MouthPose,action:StoryAction='idle',distance=0):Object3D[]{
 const out:Object3D[]=[],color=ch.color,accent=ch.accent??(ch.kind==='crow'?'#52657a':ch.kind==='parrot'?'#ebca54':'#e7d3a9'),bill=ch.kind==='crow'?'#34495d':ch.kind==='pigeon'?'#9c8296':'#eea042',face=facePerformanceAt(t,ch.seed??hash(ch.id),emotion,mouth.open);
 const pose=cartoonPose(t,(action==='hop'?'jump':action==='hug'||action==='react'?'idle':action) as CartoonAction),gait=(action==='walk'||action==='run')?groundedGait({distance,stride:.65*scale,lift:.12*scale}):null;
 const add=(p:Vec3,r:Vec3,c:string,detail=false,rot:Vec3=[0,0,0])=>out.push({mesh:detail?bodyMesh:detailMesh,position:[position[0]+(p[0]*Math.cos(yaw)+p[2]*Math.sin(yaw))*scale,position[1]+(p[1]+pose.bounce)*scale,position[2]+(-p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw))*scale],scale:[r[0]*scale,r[1]*scale,r[2]*scale],rotation:[rot[0],rot[1]+yaw,rot[2]],color:c,material:{roughness:.55,metalness:0,smooth:true}});
 add([0,.59,0],[.48,.56,.4],color,true);add([0,.58,.27],[.34,.41,.16],accent,true);add([0,1.23,.06],[.45,.42,.39],color,true);
 out.push({mesh:featherChest,position:[position[0],position[1]+pose.bounce*scale,position[2]],scale,rotation:[0,yaw,0],color:shade(accent,.98),material:{smooth:true,roughness:.68}});
 if(ch.kind==='parrot'||ch.kind==='chick'){for(let j=0;j<3;j++)add([(j-1)*.085,1.60,.015],[.045,.145,.055],shade(accent,j===1?1.12:.9),false,[.12,0,(j-1)*.24])}
 
 
 for(const d of [-1,1]){const i=d===-1?0:1,f=gait?.[i],lift=f?f.lift/scale:0,forward=f?f.offset/scale:0;add([d*.21,.13+lift-pose.bounce,forward],[.13,.10,.22],bill);add([d*.23,.30+lift*.5-pose.bounce*.5,forward*.4],[.06,.16,.055],bill);add([d*.37,.67,.018],[.13,.34,.23],shade(color,.70),true,[0,0,d*(action==='wave'?.65+.3*Math.sin(t*8):action==='hug'?.6:.16)]);for(let j=0;j<3;j++)add([d*(.37+j*.024),.54-j*.065,.07],[.052,.14,.16],shade(color,.74+j*.07));const blink=Math.max(.08,1-face.blink);add([d*.18,1.28,.37],[.12,.135*blink,.055],'#fff5db',true);add([d*.18+.016+face.gazeX*.04,1.28+face.gazeY*.03,.42],[.055,.073*blink,.028],'#283544');add([d*.18+.026,1.31,.445],[.015,.019,.009],'#ffffff');add([d*.18,1.46+face.browRaise*.035,.35],[.13,.026,.036],shade(color,.52),false,[0,0,emotion==='angry'?d*.2:0])}
 add([0,1.14,.46],[.15,.075,ch.kind==='crow'?.21:.14],bill,true);add([0,1.07-mouth.open*.075,.43],[.135,.045,.12],shade(bill,.8));if(mouth.open>.04)add([0,1.09-mouth.open*.04,.44],[.095,.03+mouth.open*.043,.075],'#5f2830');
 for(let i=0;i<4;i++)add([(i-1.5)*.09,.46,-.34],[.095,.10,.28],shade(color,.72+i*.06),false,[.28,0,0]);return out;
}
const robotMesh=roundedBox3D(1,1,1,.12,4);
function storyRobot3D(ch:StoryCharacter,position:Vec3,s:number,yaw:number,t:number,m:MouthPose,action:StoryAction):Object3D[]{
 const out:Object3D[]=[],accent=ch.accent??'#71d6ec';
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,roll=0)=>out.push({mesh:robotMesh,position:[position[0]+(x*Math.cos(yaw)+z*Math.sin(yaw))*s,position[1]+y*s,position[2]+(-x*Math.sin(yaw)+z*Math.cos(yaw))*s],scale:[w*s,h*s,d*s],rotation:[0,yaw,roll],color:c,material:{roughness:.32,metalness:.45,pbr:true}});
 box(0,.71,0,.62,.68,.43,ch.color);box(0,1.35,0,.71,.49,.49,ch.color);box(0,1.38,.255,.53,.23,.04,'#172c3b');box(0,1.23,.28,.22,.018+m.open*.10,.025,accent);for(const d of [-1,1]){box(d*.15,1.40,.288,.09,.09,.03,accent);box(d*.18,.22,0,.22,.39,.27,shade(ch.color,.69));box(d*.40,.70,0,.18,.46,.23,ch.color,d===1&&action==='wave'?-1.0+.24*Math.sin(t*8):d*.12)}return out;
}
export interface StoryStage3DOptions extends StoryStageOptions {camera3D?:Camera3D;director?:CinematicDirector;fog?:number;renderer?:'depth'|'legacy';shadows?:boolean;detail?:'simple'|'rich';lens?:DepthLensOptions|false}
/** Director and renderer share the same story actor keyframes and world coordinates. */
export function storyCameraAt(actors:readonly StoryActor[],time:number,width:number,height:number,director:CinematicDirector,place?:CartoonPlace):DirectedCamera{
 const subjects=actors.map(a=>{
  const p=storyActorAt(a,time),kind=a.character.kind;
  const h=kind==='human'?2.65:kind==='robot'?1.65:isBird(kind)?1.85:1.75;
  return {id:a.character.id,position:[(p.x-320)/90,0,(p.y-270)/70] as Vec3,height:h*p.scale,width:(kind==='human'?1.3:1.1)*p.scale};
 });
  const camera=directedCameraAt(subjects,time,width,height,director);
 // City facade/room back wall is physically behind the playing area. Keep
 // automatic shots on the actor side of that plane; compensate with real FOV.
 // Explicit camera3D remains unrestricted, and other obstacles are authored.
 if((place==='city'||place==='room')&&camera.position[2]<-2.55){
  const wall=-2.55,target=camera.target;
  if(target[2]<=wall+.25)throw Error('Camera focus is too close to the backdrop for a rear shot. Move the actor or choose a side angle.');
  const fraction=(target[2]-wall)/(target[2]-camera.position[2]);
  const fov=2*Math.atan(Math.tan(camera.fov*Math.PI/360)/fraction)*180/Math.PI;
  if(fov>145)throw Error('Rear shot cannot fit this framing beside the backdrop. Choose a side angle or smaller cast.');
  return {...camera,position:[target[0]+(camera.position[0]-target[0])*fraction,target[1]+(camera.position[1]-target[1])*fraction,wall],fov};
 }
 return camera;
}
export function drawStoryStage3D(ctx:StudioCanvasContext,width:number,height:number,o:StoryStage3DOptions){
 if(o.camera3D&&o.director)throw Error('Choose either an explicit camera3D or a cinematic director, not both.');
 if(o.actors.length>6||new Set(o.actors.map(a=>a.character.id)).size!==o.actors.length)throw Error('Use at most six unique native 3D actors.');
 const props:Object3D[]=[],humans:any[]=[],animals:any[]=[],shadowSubjects:{position:Vec3;scale:number}[]=[];
 for(const a of o.actors){const p=storyActorAt(a,o.time),ch=a.character,m=o.mouthForSpeaker?.(ch.id)??{open:0,shape:'closed'},emotion=o.emotionForSpeaker?.(ch.id,p.emotion)??p.emotion;const position:Vec3=[(p.x-320)/90,0,(p.y-270)/70],yaw=p.facing===1?.40:-.40;const action=(p.action==='hop'?'jump':p.action==='hug'||p.action==='react'?'idle':p.action) as CartoonAction;
 if(isBird(ch.kind)){props.push(...storyBird3D(ch,position,p.scale,yaw,o.time,emotion,m,p.action,p.distance/90));shadowSubjects.push({position,scale:p.scale});}else if(ch.kind==='robot'){props.push(...storyRobot3D(ch,position,p.scale,yaw,o.time,m,p.action));shadowSubjects.push({position,scale:p.scale});}else if(ch.kind==='human')humans.push({position,time:o.time,scale:p.scale,yaw,action,emotion,mouth:m,skin:ch.skin,shirt:ch.color,hair:ch.hair,hairStyle:ch.hairStyle,seed:ch.seed??hash(ch.id),locomotion:p.action==='walk'||p.action==='run'?{distance:p.distance/90,stride:.65,lift:.12,heading:Math.PI/2}:undefined});else animals.push({position,kind:ch.kind,time:o.time,scale:p.scale,action,yaw,mouth:m,color:ch.color,accent:ch.accent,emotion})}
 // Native mesh renderer groups its authored stage and character geometry in a single depth sort.
 return drawCinematicCartoon3D(ctx,width,height,{world:{place:o.place,time:o.time},camera:o.director?storyCameraAt(o.actors,o.time,width,height,o.director,o.place):o.camera3D,actors:humans,animals,props,shadowSubjects,day:o.day,fog:o.fog,renderer:o.renderer??'depth',shadows:o.shadows,detail:o.detail??'rich',lens:o.lens===false?undefined:o.lens??(o.director?.framing==='close'?{strength:.8}:undefined)});
}

