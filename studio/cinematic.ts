import {detailedStorySet3D} from './detailed-set3d';
import {drawDepthScene3D,type DepthLensOptions} from './depth3d';
import {facePerformanceAt} from './creative-performance';
import { groundedGait, type GroundedGaitOptions } from './character-motion';
import type {StudioCanvasContext} from './types';
import {characterMouth,drawTalkingMouth,type MouthPose} from './lip-sync';
import {box3D,sphere3D,drawMeshScene3D,project3D,type Mesh3D,type Object3D,type Vec3,type Camera3D} from './mesh3d';

export type CartoonAction='idle'|'walk'|'run'|'wave'|'jump'|'talk'|'point'|'sit';
export type CartoonEmotion='happy'|'sad'|'surprised'|'angry'|'curious'|'neutral';
export type CartoonPlace='forest'|'city'|'room'|'beach'|'space';
export type CartoonAnimal='rabbit'|'fox'|'cat'|'dog'|'bird'|'bear';
export interface MotionKey {at:number;value:number;ease?:'linear'|'smooth'|'hold'|'in'|'out'}
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const TAU=Math.PI*2;
const finite=(n:number,label:string,min=-100000,max=100000)=>{if(!Number.isFinite(n)||n<min||n>max)throw Error('Invalid '+label);return n;};
export function motionAt(keys:readonly MotionKey[],time:number):number{
 finite(time,'motion time');if(!keys.length||keys.length>1024)throw Error('Motion requires 1 to 1024 keys');
 for(let i=0;i<keys.length;i++){finite(keys[i].at,'motion time');finite(keys[i].value,'motion value');if(i&&keys[i].at<=keys[i-1].at)throw Error('Motion keys must be strictly ordered');}
 if(time<=keys[0].at)return keys[0].value;
 for(let i=1;i<keys.length;i++)if(time<keys[i].at){const a=keys[i-1],b=keys[i];let t=(time-a.at)/(b.at-a.at);switch(b.ease??'smooth'){case 'hold':t=0;break;case 'smooth':t=t*t*(3-2*t);break;case 'in':t=t*t;break;case 'out':t=1-(1-t)**2;}return lerp(a.value,b.value,t);}
 return keys[keys.length-1].value;
}
export function cinematicCameraAt(time:number,keys:readonly {at:number;position:Vec3;target:Vec3;fov?:number}[]):Camera3D{
 if(!keys.length)throw Error('Camera requires a key');
 const axis=(field:'position'|'target',a:number)=>motionAt(keys.map(k=>({at:k.at,value:k[field][a]})),time);
 return {position:[axis('position',0),axis('position',1),axis('position',2)],target:[axis('target',0),axis('target',1),axis('target',2)],fov:motionAt(keys.map(k=>({at:k.at,value:k.fov??45})),time)};
}
type Pose={bounce:number;stride:number;arm:number;left:number;right:number;head:number;blink:number;lean:number;lift:number};
export function cartoonPose(time:number,action:CartoonAction='idle',seed=0):Pose{
 finite(time,'animation time'); finite(seed,'animation seed');
 const running=action==='run',moving=running||action==='walk',p=time*TAU*(running?2.4:1.35)+seed*.15;
 const stride=moving?Math.sin(p)*(running?.83:.51):0;
 const jump=action==='jump'?Math.max(0,Math.sin(time*TAU*.85)):0;
 const wave=action==='wave',point=action==='point',talk=action==='talk';
 return {bounce:moving?(running?.095:.045)*(1-Math.cos(p*2)):jump*.65,
  stride,arm:moving?-stride*(running?1.1:.8):.06*Math.sin(time*2),
  left:wave?-1.12+.3*Math.sin(time*7):point?-1.05:talk?-.22+.14*Math.sin(time*4):0,
  right:talk?.16*Math.cos(time*4):0,head:.045*Math.sin(time*1.8+seed),
  blink:Math.max(.08,1-facePerformanceAt(time,seed).blink),lean:running?.12:moving?.035:0,lift:jump};
}
function ell(ctx:StudioCanvasContext,x:number,y:number,rx:number,ry:number,fill:unknown){if(rx<=0||ry<=0)return;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=fill;ctx.fill();}
function rr(ctx:StudioCanvasContext,x:number,y:number,w:number,h:number,r:number,fill:unknown){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);ctx.fillStyle=fill;ctx.fill();}
function path(ctx:StudioCanvasContext,fill:unknown,fn:()=>void){ctx.beginPath();fn();ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
function grad(ctx:StudioCanvasContext,x:number,y:number,w:number,h:number,a:string,b:string){const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g;}
function shine(ctx:StudioCanvasContext,x:number,y:number,rx:number,ry:number,base:string,shadow:string){const g=ctx.createRadialGradient(x-rx*.36,y-ry*.48,0,x,y,Math.max(rx,ry)*1.12);g.addColorStop(0,'#fff5e5');g.addColorStop(.22,base);g.addColorStop(1,shadow);ell(ctx,x,y,rx,ry,g);}
function line(ctx:StudioCanvasContext,a:number[],b:number[],color:string,width:number){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function shadeHex(hex:string,f:number){const m=/^#([0-9a-f]{6})$/i.exec(hex);if(!m)return hex;const n=parseInt(m[1],16);const a=[n>>16,n>>8&255,n&255].map(v=>Math.round(clamp(v*f,0,255)).toString(16).padStart(2,'0'));return '#'+a.join('');}
function cloud(ctx:StudioCanvasContext,x:number,y:number,s:number,c:string){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ell(ctx,0,3,58,19,c);ell(ctx,-30,-9,25,23,c);ell(ctx,2,-20,34,30,c);ell(ctx,34,-7,26,21,c);ctx.restore();}
function hill(ctx:StudioCanvasContext,w:number,h:number,base:number,amp:number,seed:number,fill:unknown){path(ctx,fill,()=>{ctx.moveTo(0,h);ctx.lineTo(0,base);for(let i=0;i<=32;i++){const x=i*w/32;ctx.lineTo(x,base+amp*(Math.sin(i*.27+seed)+.48*Math.sin(i*.61+seed)));}ctx.lineTo(w,h);});}
function tree(ctx:StudioCanvasContext,x:number,y:number,s:number,dark=false){
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);
 path(ctx,'#764337',()=>{ctx.moveTo(-10,0);ctx.lineTo(-6,-105);ctx.lineTo(7,-105);ctx.lineTo(14,0);});
 line(ctx,[0,-54],[-24,-83],'#764337',6);line(ctx,[0,-60],[22,-90],'#764337',5);
 const gs=grad(ctx,-50,-158,100,100,dark?'#4d8d62':'#88bd70',dark?'#174b42':'#287857');
 ell(ctx,-24,-97,43,47,gs);ell(ctx,26,-96,39,41,gs);ell(ctx,0,-136,46,53,gs);
 ell(ctx,-19,-158,14,7,dark?'#73a46a':'#c5e58e');ctx.restore();
}
export interface CartoonWorldOptions {place:CartoonPlace;time:number;day?:'day'|'sunset'|'night';cameraX?:number;zoom?:number;seed?:number}
export function drawCartoonWorld(ctx:StudioCanvasContext,width:number,height:number,o:CartoonWorldOptions):void{
 finite(width,'width',1,7680);finite(height,'height',1,7680);finite(o.time,'time');const w=640,h=360,cam=finite(o.cameraX??0,'camera',-10000,10000),z=finite(o.zoom??1,'zoom',.5,3),night=o.day==='night',sunset=o.day==='sunset',seed=o.seed??1;
 ctx.save();ctx.scale(width/w,height/h);ctx.translate(w/2,h/2);ctx.scale(z,z);ctx.translate(-w/2,-h/2);
 const sky=grad(ctx,0,0,0,300,night?'#16243d':sunset?'#624b88':'#75c7ec',night?'#53647f':sunset?'#f9b477':'#f8e8c6');
 ctx.fillStyle=sky;ctx.fillRect(-w,-h,w*3,h*3);
 if(o.place==='room'){
  ctx.fillStyle=grad(ctx,0,0,0,290,'#f3d7ad','#deb58c');ctx.fillRect(-w,-h,w*3,h*3);
  ctx.fillStyle='#a66e56';ctx.fillRect(-w,270,w*3,90+h);for(let i=-10;i<20;i++){line(ctx,[320+i*52,270],[320+i*94,360],'#8f5b46',1.5);}
  rr(ctx,48,45,185,142,12,'#90604c');rr(ctx,55,52,171,128,8,sky);line(ctx,[140,53],[140,180],'#f6e9cf',5);line(ctx,[56,115],[226,115],'#f6e9cf',5);
  rr(ctx,385,143,201,117,13,'#a66d54');rr(ctx,392,148,188,101,9,'#dbad85');
  rr(ctx,384,247,203,16,4,'#7f5649');rr(ctx,412,263,14,12,4,'#7f5649');rr(ctx,550,263,14,12,4,'#7f5649');
  for(let i=0;i<7;i++)rr(ctx,403+i*22,158+(i%3)*5,17,47-(i%3)*5,3,['#bf5c57','#438b82','#d4a34d'][i%3]);rr(ctx,405,213,162,30,4,'#bf8867');
  ell(ctx,266,296,139,25,'#c98276');ell(ctx,266,296,116,19,'#e4b0a0');
 }else if(o.place==='space'){
  ctx.fillStyle='#111831';ctx.fillRect(-w,-h,w*3,h*3);for(let i=0;i<92;i++){const x=((i*137+seed*11-cam*.22)%w+w)%w,y=(i*59%270);ell(ctx,x,y,i%9===0?1.9:.7,i%9===0?1.9:.7,'#fce9c4');}
  shine(ctx,486,76,68,68,'#b49ee8','#655391');hill(ctx,w,h,270,14,seed,'#404060');hill(ctx,w,h,294,11,seed+2,'#686780');
 }else{
  ell(ctx,night?500:480,night?65:76,night?27:43,night?27:43,night?'#f5edd6':sunset?'#ffe09b':'#fff7bd');if(!night)for(let i=0;i<4;i++)cloud(ctx,((i*207+70-o.time*3-cam*.16)%790+790)%790-70,55+i%2*45,.75+(i%3)*.27,'#fff6e7');
  if(o.place==='city'){
   for(let layer=0;layer<2;layer++)for(let i=-1;i<10;i++){const x=i*(layer?98:72)-cam*(layer?.35:.14)%72,ht=(layer?75:105)+((i*i*41+seed*7)%100),y=275-ht;
    rr(ctx,x,y,layer?83:63,ht,3,layer?['#8b7577','#608996','#ba947b'][Math.abs(i)%3]:'#779db1');
    if(layer)for(let row=0;row<Math.floor(ht/27)-1;row++)for(let col=0;col<3;col++)rr(ctx,x+9+col*22,y+13+row*25,12,14,2,night?'#ffd897':'#e9d5ae');}
   ctx.fillStyle='#c7b5a0';ctx.fillRect(-w,276,w*3,84+h);ctx.fillStyle='#767c85';ctx.fillRect(-w,300,w*3,60+h);
   for(let i=-1;i<9;i++)rr(ctx,i*88-cam%.88,328,45,4,2,'#f3e1bd');
  }else if(o.place==='beach'){
   hill(ctx,w,h,215,13,seed,'#559fba');ctx.fillStyle=grad(ctx,0,215,0,80,'#50b2bd','#9ae0cb');ctx.fillRect(-w,215,w*3,76);
   for(let i=0;i<6;i++){ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=2;ctx.beginPath();for(let j=0;j<=20;j++){const x=j*w/20,y=229+i*9+Math.sin(j*.7+o.time*2+i)*2;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
   hill(ctx,w,h,281,8,seed,'#f5d39c');
   tree(ctx,50,286,1.4);tree(ctx,617,292,1.3);
  }else{
   hill(ctx,w,h,184,30,seed,night?'#43536d':'#a1b7be');hill(ctx,w,h,232,24,seed+3,night?'#344c54':'#74ab8f');hill(ctx,w,h,260,17,seed+1,night?'#24453d':'#508e69');
   for(let i=0;i<8;i++)tree(ctx,((i*112+25-cam*.24)%850+850)%850-80,266,.75+(i%3)*.15,true);
   hill(ctx,w,h,285,8,seed+6,night?'#31574a':'#81b975');
   path(ctx,grad(ctx,0,270,0,90,'#efd8ac','#cea17b'),()=>{ctx.moveTo(310,286);ctx.bezierCurveTo(282,311,150,314,121,380);ctx.lineTo(523,380);ctx.bezierCurveTo(450,330,382,314,342,286);});
   for(let i=0;i<52;i++){const x=(i*89+17)%640,y=282+(i*47%78);if(x>170&&x<475&&y>310)continue;line(ctx,[x,y],[x+3,y-7],'#467a55',1.6);if(i%4===0){ell(ctx,x+3,y-9,3,3,'#f3b566');ell(ctx,x+7,y-9,3,3,'#f9e4a0');}}
   tree(ctx,15-cam*.5,360,1.5);tree(ctx,633-cam*.5,360,1.42);
  }
 }
 ctx.restore();
}
export interface CartoonActorOptions {locomotion?:GroundedGaitOptions;handTarget?:readonly [number,number];x:number;y:number;time:number;scale?:number;action?:CartoonAction;blendFrom?:CartoonAction;blendWeight?:number;emotion?:CartoonEmotion;facing?:1|-1;seed?:number;skin?:string;hair?:string;shirt?:string;pants?:string;shoe?:string;hairStyle?:'short'|'long'|'curly'|'cap';speaker?:string;mouth?:MouthPose}
export function drawCartoonActor(ctx:StudioCanvasContext,o:CartoonActorOptions):void{
 const s=finite(o.scale??1,'character scale',.05,20),p=o.blendFrom?blendedCartoonPose(o.time,o.blendFrom,o.action??'idle',o.blendWeight??1,o.seed??0):cartoonPose(o.time,o.action,o.seed??0),skin=o.skin??'#db9c75',hair=o.hair??'#372b35',shirt=o.shirt??'#e6a44f',pants=o.pants??'#355878',shoe=o.shoe??'#423f58',emo=o.emotion??'happy',mouth=o.mouth??characterMouth(ctx,o.speaker);
 const a=o.action??'idle',sit=a==='sit',bob=p.bounce*42,jump=p.lift*45,gait=o.locomotion?groundedGait(o.locomotion):null;
 ctx.save();ctx.translate(finite(o.x,'actor x'),finite(o.y,'actor y'));ctx.scale(s*(o.facing??1),s);
 ell(ctx,0,2,39+16*p.lift,7,'rgba(22,31,37,.22)');ctx.translate(0,-bob-jump);if(!gait)ctx.rotate(p.lean);
 const hipY=sit?-43:-63,headY=hipY-89;
 for(const d of [-1,1]){const q=d*p.stride,hip=[d*14,hipY],knee=[hip[0]+q*36,hipY+29],foot=[hip[0]+q*53,hipY+61-Math.max(0,-q)*15];if(gait){const f=gait[d===-1?0:1];foot[0]=f.offset*(o.facing??1)/s-1.5;foot[1]=-10+(bob+jump)-f.lift/s;knee[0]=(hip[0]+foot[0])*.5+(o.facing??1)*5;knee[1]=(hip[1]+foot[1])*.5;}else if(sit){knee[0]+=26;foot[0]+=28;foot[1]-=16;}line(ctx,hip,knee,shadeHex(pants,.83),21);line(ctx,knee,foot,pants,17);rr(ctx,foot[0]-13,foot[1]-4,29,14,7,shoe);rr(ctx,foot[0]-13,foot[1]+6,29,4,2,'#e6d6bd');}
 const arm=(d:number,front:boolean)=>{const shoulder=[d*28,hipY-52],ang=d*p.arm+(d===1?p.left:p.right),elbow=[shoulder[0]+d*(13+Math.sin(-ang)*26),shoulder[1]+27*Math.cos(ang)],hand=[elbow[0]+d*(7+Math.sin(-ang)*16),elbow[1]+23*Math.cos(ang)-Math.max(0,-ang)*25];if(front&&o.handTarget){const ik=solveCartoonGrip2D([shoulder[0],shoulder[1]],o.handTarget,32,27);elbow[0]=ik.elbow[0];elbow[1]=ik.elbow[1];hand[0]=ik.hand[0];hand[1]=ik.hand[1];}line(ctx,shoulder,elbow,shadeHex(shirt,front?.89:.73),18);line(ctx,elbow,hand,skin,13);shine(ctx,hand[0],hand[1],8,9,skin,shadeHex(skin,.75));};
 arm(-1,false);rr(ctx,-30,hipY-66,60,70,20,grad(ctx,-30,hipY-66,60,70,shadeHex(shirt,1.1),shadeHex(shirt,.69)));rr(ctx,-9,hipY-73,18,18,6,skin);
 // Shirt collar, pocket, seam and cuffs.
 path(ctx,'#f0dcbc',()=>{ctx.moveTo(-13,hipY-60);ctx.lineTo(0,hipY-49);ctx.lineTo(13,hipY-60);ctx.lineTo(9,hipY-66);ctx.lineTo(0,hipY-58);ctx.lineTo(-9,hipY-66);});
 rr(ctx,13,hipY-35,12,13,3,shadeHex(shirt,.82));line(ctx,[-21,hipY-4],[20,hipY-4],shadeHex(shirt,.85),2);arm(1,true);
 ctx.save();ctx.translate(0,headY);ctx.rotate(p.head);
 if(o.hairStyle==='long'){ell(ctx,0,3,37,45,hair);rr(ctx,-37,0,22,52,12,hair);rr(ctx,15,0,22,52,12,hair);}
 ell(ctx,-33,3,9,13,shadeHex(skin,.84));ell(ctx,33,3,9,13,shadeHex(skin,.84));shine(ctx,0,0,34,38,skin,shadeHex(skin,.79));
 path(ctx,hair,()=>{ctx.moveTo(-34,-4);ctx.bezierCurveTo(-46,-42,-14,-51,0,-40);ctx.bezierCurveTo(24,-52,42,-30,34,-5);ctx.bezierCurveTo(20,-12,21,-29,13,-26);ctx.quadraticCurveTo(-12,-8,-27,-15);ctx.lineTo(-34,-4);});
 if(o.hairStyle==='curly')for(let i=0;i<7;i++)ell(ctx,-27+i*9,-30-Math.sin(i*.5)*9,12,13,hair);
 if(o.hairStyle==='cap'){ell(ctx,0,-25,38,18,'#346a91');rr(ctx,-39,-24,83,9,4,'#254b6f');}
 const face=facePerformanceAt(o.time,o.seed??Math.round(o.x),emo,mouth.open),blink=Math.max(.08,1-face.blink),eyeH=(emo==='surprised'?10:7)*blink*(1-face.squint*.25);
 for(const d of [-1,1]){const x=d*13;ell(ctx,x,-1,9,eyeH,'#fffdfa');ell(ctx,x+2+face.gazeX*5,-1+face.gazeY*3,4.8,Math.max(.6,eyeH*.76),'#403544');ell(ctx,x+3+face.gazeX*5,-3+face.gazeY*3,1.7,Math.max(.4,blink*1.7),'#fff');const slope=emo==='angry'?d*4:emo==='sad'?-d*3:0;line(ctx,[x-7,-14+slope-face.browRaise*5],[x+7,-14-slope-face.browRaise*5],hair,2.8);ell(ctx,x+d*6,12,7,3,'rgba(193,91,83,.24)');}
 ell(ctx,2,7,4.8,3.6,shadeHex(skin,.87));
 if(mouth.open>.03)drawTalkingMouth(ctx,1,23,22,18,mouth);
 else if(emo==='surprised')ell(ctx,0,23,5,7,'#643542');
 else{ctx.beginPath();ctx.moveTo(-10,21);ctx.quadraticCurveTo(0,emo==='sad'||emo==='angry'?13:34,10,21);ctx.strokeStyle='#723a41';ctx.lineWidth=2.8;ctx.lineCap='round';ctx.stroke();}
 ctx.restore();ctx.restore();
}
export interface CartoonAnimalOptions {locomotion?:GroundedGaitOptions;kind:CartoonAnimal;x:number;y:number;time:number;scale?:number;action?:CartoonAction;facing?:1|-1;emotion?:CartoonEmotion;speaker?:string;mouth?:MouthPose}
const animalColor=(k:CartoonAnimal)=>({rabbit:'#cfbdb0',fox:'#d98243',cat:'#dda65c',dog:'#ae8063',bird:'#62aeb4',bear:'#986d52'}[k]);
export function drawCartoonAnimal(ctx:StudioCanvasContext,o:CartoonAnimalOptions):void{
 const p=cartoonPose(o.time,o.action),c=animalColor(o.kind),s=finite(o.scale??1,'animal scale',.05,20),m=o.mouth??characterMouth(ctx,o.speaker);
 ctx.save();ctx.translate(o.x,o.y);ctx.scale(s*(o.facing??1),s);ell(ctx,0,0,31,7,'rgba(17,30,35,.2)');ctx.translate(0,-p.bounce*40-p.lift*30);
 if(o.kind==='fox'||o.kind==='cat'||o.kind==='dog'){ctx.beginPath();ctx.moveTo(-18,-26);ctx.bezierCurveTo(-71,-8,-65,-65,-47,-59);ctx.strokeStyle=c;ctx.lineWidth=o.kind==='fox'?17:8;ctx.lineCap='round';ctx.stroke();}
 for(const d of [-1,1]){const step=p.stride*d*17,f=o.locomotion?groundedGait(o.locomotion)[d===-1?0:1]:null;ell(ctx,f?f.offset*(o.facing??1)/s:d*13+step,f?-7+p.bounce*40+p.lift*30-f.lift/s:-7,12,7,shadeHex(c,.8));}
 shine(ctx,0,-31,27,30,c,shadeHex(c,.7));ell(ctx,2,-25,16,18,'#f3e1cc');
 const h=-69,rabbit=o.kind==='rabbit',bird=o.kind==='bird',bear=o.kind==='bear';
 if(!bird)for(const d of [-1,1]){const x=d*19,ey=h-24;if(rabbit){ctx.save();ctx.translate(x,ey);ctx.rotate(d*(.17+.08*Math.sin(o.time*4)));ell(ctx,0,-14,10,27,c);ell(ctx,0,-14,5,19,'#d3939b');ctx.restore();}else if(bear||o.kind==='dog'){ell(ctx,x,ey,13,15,c);ell(ctx,x,ey,7,9,shadeHex(c,.8));}else{path(ctx,c,()=>{ctx.moveTo(x-13,ey+10);ctx.lineTo(x,ey-19);ctx.lineTo(x+13,ey+10);});path(ctx,'#e6a2a1',()=>{ctx.moveTo(x-6,ey+7);ctx.lineTo(x,ey-10);ctx.lineTo(x+6,ey+7);});}}
 shine(ctx,0,h,32,29,c,shadeHex(c,.72));ell(ctx,0,h+13,19,13,'#f8e5cb');
 for(const d of [-1,1]){ell(ctx,d*11,h-3,6,7*p.blink,'#fff7eb');ell(ctx,d*11+1,h-3,3.6,5*p.blink,'#392b3a');ell(ctx,d*11+2,h-5,1.2,1.2,'#fff');}
 if(bird){path(ctx,'#f0aa46',()=>{ctx.moveTo(-7,h+7);ctx.lineTo(14,h+15);ctx.lineTo(-7,h+21);});ell(ctx,-20,-33,11,18,shadeHex(c,.83));}else{ell(ctx,0,h+7,5.5,4,'#6e414b');if(m.open>.03)drawTalkingMouth(ctx,0,h+21,14,11,m);else{ctx.beginPath();ctx.moveTo(-8,h+18);ctx.quadraticCurveTo(0,h+25,8,h+18);ctx.lineWidth=2;ctx.strokeStyle='#70424b';ctx.stroke();}}
 ctx.restore();
}

// True XYZ geometry with procedural joints and controlled animation: no model downloads.
const globe=sphere3D(1,18,11),small=sphere3D(1,12,8),cube=box3D(1,1,1);
const vadd=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const obj=(mesh:Mesh3D,position:Vec3,scale:Vec3,color:string,rotation:Vec3=[0,0,0]):Object3D=>({mesh,position,scale,color,rotation,material:{roughness:.78,metalness:0,smooth:mesh===globe}});
export interface CartoonActor3DOptions {locomotion?:GroundedGaitOptions;position:Vec3;time:number;scale?:number;action?:CartoonAction;blendFrom?:CartoonAction;blendWeight?:number;handTarget?:Vec3;emotion?:CartoonEmotion;yaw?:number;seed?:number;skin?:string;hair?:string;shirt?:string;pants?:string;shoe?:string;hairStyle?:'short'|'long'|'curly'|'cap';mouth?:MouthPose}
export function cartoonActor3D(o:CartoonActor3DOptions):Object3D[]{
 const s=finite(o.scale??1,'3D character scale',.05,20),p=o.blendFrom?blendedCartoonPose(o.time,o.blendFrom,o.action??'idle',o.blendWeight??1,o.seed??0):cartoonPose(o.time,o.action,o.seed??0),yaw=finite(o.yaw??0,'yaw'),skin=o.skin??'#d4946a',hair=o.hair??'#332735',shirt=o.shirt??'#e6a44f',pants=o.pants??'#325472',shoe=o.shoe??'#493b55',e=o.emotion??'happy',m=o.mouth??{open:0,shape:'closed'},out:Object3D[]=[];
 const face=facePerformanceAt(o.time,o.seed??Math.round(o.position[0]*100),e,m.open),blink=Math.max(.08,1-face.blink);
 const pos=(q:Vec3):Vec3=>vadd(o.position,[(q[0]*Math.cos(yaw)+q[2]*Math.sin(yaw))*s,(q[1]+p.bounce)*s,(-q[0]*Math.sin(yaw)+q[2]*Math.cos(yaw))*s]);
 const ball=(q:Vec3,r:Vec3,c:string,detail=false,rot:Vec3=[0,0,0])=>out.push(obj(detail?globe:small,pos(q),[r[0]*s,r[1]*s,r[2]*s],c,[rot[0],rot[1]+yaw,rot[2]]));
 const limb=(a:Vec3,b:Vec3,r:number,c:string)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz),mid:Vec3=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];const pitch=Math.atan2(dz,Math.hypot(dx,dy)),roll=-Math.atan2(dx,dy);ball(mid,[r,len*.56+r*.32,r],c,false,[pitch,0,roll]);};
 const sit=o.action==='sit',hip=sit?.57:.91,head=hip+1.15;
 for(const d of [-1,1]){const q=p.stride*d;const a:Vec3=[d*.15,hip,0],b:[number,number,number]=[d*.16,hip-.39,sit?.36:q*.43],c:[number,number,number]=[d*.16,Math.max(.12,hip-.79+Math.max(0,-q)*.13),sit?.55:q*.64];if(o.locomotion){const f=groundedGait(o.locomotion)[d===-1?0:1],h=(o.locomotion.heading??0)-yaw;c[0]=d*.16*Math.cos(h)+Math.sin(h)*f.offset/s;c[1]=.13-p.bounce+f.lift/s;c[2]=-d*.16*Math.sin(h)+Math.cos(h)*f.offset/s-.095;b[0]=(a[0]+c[0])*.5;b[1]=(a[1]+c[1])*.5;b[2]=(a[2]+c[2])*.5+.10;}limb(a,b,.13,pants);limb(b,c,.115,pants);ball([c[0],c[1]-.035,c[2]+.095],[.15,.095,.25],shoe);}
 ball([0,hip+.30,0],[.36,.48,.25],shirt,true);ball([0,hip+.69,0],[.125,.17,.13],skin);ball([0,hip+.59,.19],[.19,.08,.07],'#f5e8cf');
 for(const d of [-1,1]){const handAngle=d===1?p.left:p.right,q=d*p.arm,a:Vec3=[d*.32,hip+.53,0],b:Vec3=[d*(.44+Math.sin(-handAngle)*.33),hip+.24+Math.max(0,-handAngle)*.27,q*.32],c:Vec3=[d*(.46+Math.sin(-handAngle)*.47),hip-.04+Math.max(0,-handAngle)*.62,q*.55+.03];const ik=d===1&&o.handTarget?solveTwoBoneIK(a,o.handTarget,.35,.33,[d,0,1]):null;const elbow=ik?.elbow??b,hand=ik?.hand??c;limb(a,elbow,.115,shirt);limb(elbow,hand,.085,skin);ball(hand,[.10,.12,.10],skin);}
 if(o.hairStyle==='long')ball([0,head-.10,-.11],[.40,.52,.33],hair,true);
 ball([0,head,0],[.365,.44,.335],skin,true);ball([0,head+.25,-.10],[.376,.255,.322],hair,true);
 if(o.hairStyle==='curly')for(let i=0;i<5;i++)ball([-.28+i*.14,head+.35,-.02],[.13,.13,.17],hair);
 if(o.hairStyle==='cap'){ball([0,head+.28,0],[.40,.17,.37],'#32658a');ball([0,head+.19,.24],[.42,.045,.31],'#284c71');}
 for(const d of [-1,1]){ball([d*.35,head-.015,0],[.09,.128,.085],skin);ball([d*.13,head+.045,.305],[.094,Math.max(.012,.103*blink*(1-face.squint*.25)),.044],'#fff8ed');ball([d*.13+.012+face.gazeX*.05,head+.045+face.gazeY*.04,.346],[.047,Math.max(.008,.064*blink),.023],'#3b2a39');ball([d*.13+.024+face.gazeX*.05,head+.073+face.gazeY*.04,.367],[.014,.018,.010],'#fff');ball([d*.13,head+.202+face.browRaise*.05,.297],[.102,.021,.03],hair,false,[0,0,e==='angry'?d*.23:e==='sad'?-d*.2:0]);}
 ball([0,head-.060,.334],[.052,.073,.066],skin);ball([0,head-.189,.311],[m.shape==='round'?.07:.113,Math.max(.018,Math.min(.14,m.open*.16+(e==='surprised'?.045:0))),.026],'#75404a');
 if(m.open>.45)ball([0,head-.159,.337],[.075,.022,.012],'#fff2e0');
 return out;
}
export interface CartoonAnimal3DOptions {locomotion?:GroundedGaitOptions;position:Vec3;kind:CartoonAnimal;time:number;action?:CartoonAction;scale?:number;yaw?:number;mouth?:MouthPose;color?:string;accent?:string;emotion?:CartoonEmotion}
export function cartoonAnimal3D(o:CartoonAnimal3DOptions):Object3D[]{
 const p=cartoonPose(o.time,o.action),s=finite(o.scale??1,'animal scale',.05,20),yaw=o.yaw??0,c=o.color??animalColor(o.kind),out:Object3D[]=[];
 const b=(x:number,y:number,z:number,rx:number,ry:number,rz:number,color:string)=>out.push(obj(small,vadd(o.position,[(x*Math.cos(yaw)+z*Math.sin(yaw))*s,(y+p.bounce)*s,(-x*Math.sin(yaw)+z*Math.cos(yaw))*s]),[rx*s,ry*s,rz*s],color,[0,yaw,0]));
 b(0,.40,0,.33,.39,.31,c);b(0,.38,.23,.22,.29,.10,o.accent??'#f1dbc1');b(0,.88,.05,.37,.34,.32,c);
 for(const d of [-1,1]){const f=o.locomotion?groundedGait(o.locomotion)[d===-1?0:1]:null,h=(o.locomotion?.heading??0)-yaw;b(f?d*.20*Math.cos(h)+Math.sin(h)*f.offset/s:d*.20,f?.lift!==undefined ? .10-p.bounce+f.lift/s : .10,f?-d*.20*Math.sin(h)+Math.cos(h)*f.offset/s:p.stride*d*.30,.16,.10,.22,c);b(d*.155,.92,.317,.078,.085,.04,'#fff6e5');b(d*.155,.92,.352,.036,.051,.020,'#382b3a');if(o.kind!=='bird'){b(d*.23,1.17+(o.kind==='rabbit'?.17:0),0,.12,o.kind==='rabbit'?.32:.16,.10,c);if(o.kind==='rabbit')b(d*.23,1.33,.075,.06,.24,.025,'#d38d99');}}
 b(0,.78,.35,.18,.13,.11,o.kind==='bird'?'#e6a23e':'#f2dfc8');b(0,.82,.44,.06,.04,.03,'#71454c');b(0,.69,.423,.07,Math.max(.015,(o.mouth?.open??0)*.09),.022,'#6f3845');
 if(o.kind==='fox'||o.kind==='cat'||o.kind==='dog')b(-.30,.28,-.35,.15,.22,.37,c);return out;
}
export function cone3D(radius=1,height=2,segments=18):Mesh3D{
 finite(radius,'cone radius',.001,10000);finite(height,'cone height',.001,10000);if(!Number.isInteger(segments)||segments<3||segments>48)throw Error('Invalid cone segments');
 const vertices:Vec3[]=[[0,height/2,0]],faces:number[][]=[];
 for(let i=0;i<segments;i++)vertices.push([Math.cos(TAU*i/segments)*radius,-height/2,Math.sin(TAU*i/segments)*radius]);
 for(let i=0;i<segments;i++)faces.push([0,1+(i+1)%segments,1+i]);faces.push(Array.from({length:segments},(_,i)=>i+1));return {vertices,faces};
}
const cone=cone3D(1,2,14);
export interface CartoonWorld3DOptions {place:CartoonPlace;time:number;seed?:number}
export function cartoonWorld3D(o:CartoonWorld3DOptions):Object3D[]{
 finite(o.time,'time');const out:Object3D[]=[];
 const put=(mesh:Mesh3D,q:Vec3,s:Vec3,c:string,rot:Vec3=[0,0,0])=>out.push(obj(mesh,q,s,c,rot));
 put(cube,[0,-.13,-1],[16,.2,13],o.place==='space'?'#686083':o.place==='beach'?'#dec18d':o.place==='room'?'#a27961':'#7fab72');
 if(o.place==='forest'||o.place==='beach'){
  put(cube,[0,-.017,-1],[3.6,.025,11],'#d4b391');
  for(let i=0;i<6;i++){const x=(i%2?1:-1)*(3.6+i%3*.44),z=-1.2-Math.floor(i/2)*2.1,hh=1.1+(i%3)*.27;put(cube,[x,.55,z],[.24,1.1,.24],'#8b5944');put(cone,[x,1.23+hh*.40,z],[.90,hh,.9],'#377a58');put(cone,[x,1.70+hh*.60,z],[.70,hh*.85,.70],'#58946a');}
  for(let i=0;i<5;i++)put(globe,[(i-2)*4.2,-.10,-6.5],[3.1,1.8+(i%2)*.6,2.5],'#689f79');
  for(let i=0;i<5;i++)put(small,[(i%2?1:-1)*(2.6+(i%3)*.5),.10,-.8-i*.87],[.43,.22,.35],'#5c8f60');
 }else if(o.place==='city'){
  put(cube,[0,-.006,-1],[4.2,.03,12],'#87858c');for(let i=0;i<6;i++){const x=(i%2?1:-1)*4.15,z=-1-Math.floor(i/2)*2.6,h=2.1+i%3*.8;put(cube,[x,h/2,z],[1.7,h,2.1],['#c7ac92','#789eac','#b48583'][i%3]);for(let j=0;j<2;j++)put(cube,[x,j*.85+.75,z+1.07],[.8,.34,.05],'#eed5a1');}
 }else if(o.place==='room'){
  put(cube,[0,2.1,-4],[16,4.2,.20],'#ddc09a');put(cube,[-5,1.5,-2],[.18,3,4],'#d0a784');put(cube,[3,.44,-2.1],[2,.87,.75],'#9e6956');put(cube,[3,.95,-2.1],[2.1,.15,.85],'#c59068');put(cube,[-2.6,1.9,-3.85],[2,1.45,.09],'#6caebc');
 }else{for(let i=0;i<8;i++)put(globe,[(i-4)*1.8,.02,-4-i%2],[.8,.55,.7],['#8274a2','#b5a0c7'][i%2]);}
 return out;
}

export interface CinematicCartoon3DOptions {
 world:CartoonWorld3DOptions; camera?:Camera3D; detail?:'simple'|'rich';
 actors?:readonly CartoonActor3DOptions[]; animals?:readonly CartoonAnimal3DOptions[];
 props?:readonly Object3D[]; shadowSubjects?:readonly {position:Vec3;scale:number}[]; day?:'day'|'sunset'|'night'; ambient?:number; backgroundBlur?:number; fog?:number; renderer?:'depth'|'legacy'; shadows?:boolean; lens?:DepthLensOptions;
}
export function drawCinematicCartoon3D(ctx:StudioCanvasContext,width:number,height:number,o:CinematicCartoon3DOptions):number{
 finite(width,'width',1,7680);finite(height,'height',1,7680);
 const camera=o.camera??{position:[3.5,2.7,8],target:[0,1.0,0],fov:42};
 const actors=o.actors??[],animals=o.animals??[],props=o.props??[];
 if(actors.length>4||animals.length>6||props.length>100)throw Error('Story stage actor or prop budget exceeded.');
 const w=o.renderer==='depth'&&o.detail==='rich'?detailedStorySet3D(o.world.place):cartoonWorld3D(o.world),night=o.day==='night',sunset=o.day==='sunset',space=o.world.place==='space',light={camera,ambient:o.ambient??(night?.35:.52),lightDirection:[-.7,.85,1] as Vec3,lighting:{fill:.52,rim:.48,fog:finite(o.fog??.10,'3D depth fog',0,1),fogColor:night?'#576985':sunset?'#edbc9d':'#b9d5cb'}};
 ctx.save();
 try{
  ctx.fillStyle=grad(ctx,0,0,0,height,night||space?'#172445':sunset?'#a177a0':'#86cce9',night||space?'#5a6a8e':sunset?'#f7d1a3':'#fcf2d1');ctx.fillRect(0,0,width,height);
  if(!space){const sx=width*.81,sy=height*.17,r=height*.08;const g=ctx.createRadialGradient(sx,sy,0,sx,sy,r*2.7);g.addColorStop(0,night?'rgba(251,244,220,.65)':'rgba(255,245,192,.9)');g.addColorStop(1,'rgba(255,245,200,0)');ell(ctx,sx,sy,r*2.7,r*2.7,g);ell(ctx,sx,sy,r,r,night?'#f7edda':'#fff1ba');}
  if(o.renderer==='depth'){
   if((o.backgroundBlur??0)>0)throw Error('Depth scene does not support background blur yet; use explicit legacy blur or native depth without blur.');
   const subjects=[...props,...actors.flatMap(cartoonActor3D),...animals.flatMap(cartoonAnimal3D)];
   const n=drawDepthScene3D(ctx,width,height,[...w,...subjects],{...light,shadows:o.shadows!==false,shadowStrength:.36,shadowResolution:768,lens:o.lens});
   const vin=ctx.createRadialGradient(width/2,height*.47,height*.18,width/2,height*.47,Math.hypot(width,height)*.54);vin.addColorStop(0,'rgba(10,18,25,0)');vin.addColorStop(.76,'rgba(10,18,25,0)');vin.addColorStop(1,'rgba(10,18,25,.19)');ctx.fillStyle=vin;ctx.fillRect(0,0,width,height);return n;
  }
  // Draw large ground surfaces separately to avoid painter ordering a long ground plane over feet.
  const planeCount=o.world.place==='forest'||o.world.place==='beach'||o.world.place==='city'?2:1;
  let n=drawMeshScene3D(ctx,width,height,w.slice(0,planeCount),light);
  for(const a of [...actors,...animals,...(o.shadowSubjects??[])]){
   const p=a.position,r=(a.scale??1)*.48;
   const center=project3D([p[0],p[1]+.015,p[2]],width,height,camera),edge=project3D([p[0]+r,p[1]+.015,p[2]],width,height,camera);
   if(!center||!edge)continue;
   const rx=Math.max(2,Math.abs(edge.x-center.x)*1.65),ry=Math.max(1,rx*.27);
   ctx.save();ctx.translate(center.x,center.y);ctx.scale(1,ry/rx);
   const g=ctx.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,'rgba(20,30,31,.44)');g.addColorStop(.5,'rgba(20,30,31,.18)');g.addColorStop(1,'rgba(20,30,31,0)');ell(ctx,0,0,rx,rx,g);ctx.restore();
  }
  // Scenery and animated subjects share the same perspective and depth ordering.
  const subjects=[...props,...actors.flatMap(cartoonActor3D),...animals.flatMap(cartoonAnimal3D)];
  const blur=finite(o.backgroundBlur??0,'background focus blur',0,8);
  if(blur>0&&'filter' in ctx){
   ctx.save();try{(ctx as StudioCanvasContext&{filter:string}).filter='blur('+blur+'px)';n+=drawMeshScene3D(ctx,width,height,w.slice(planeCount),light);}finally{ctx.restore();}
   n+=drawMeshScene3D(ctx,width,height,subjects,light);
  }else n+=drawMeshScene3D(ctx,width,height,[...w.slice(planeCount),...subjects],light);
  const vignette=ctx.createRadialGradient(width/2,height*.47,height*.18,width/2,height*.47,Math.hypot(width,height)*.54);
  vignette.addColorStop(0,'rgba(10,18,25,0)');vignette.addColorStop(.76,'rgba(10,18,25,0)');vignette.addColorStop(1,'rgba(10,18,25,.19)');ctx.fillStyle=vignette;ctx.fillRect(0,0,width,height);
  return n;
 }finally{ctx.restore();}
}

export function blendedCartoonPose(time:number,from:CartoonAction,to:CartoonAction,weight:number,seed=0):Pose{
 const a=cartoonPose(time,from,seed),b=cartoonPose(time,to,seed),t=clamp(finite(weight,'blend weight'));
 if(t===0)return a;if(t===1)return b;return Object.fromEntries(Object.keys(a).map(k=>[k,lerp(a[k as keyof Pose],b[k as keyof Pose],t)])) as Pose;
}
const vsub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const vmul=(a:Vec3,s:number):Vec3=>[a[0]*s,a[1]*s,a[2]*s];
const vdot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Two-bone IK: triangle solution with explicit elbow pole, no iteration or physics dependency.
export function solveTwoBoneIK(origin:Vec3,target:Vec3,upper:number,lower:number,pole:Vec3=[0,0,1]):{elbow:Vec3;hand:Vec3;clamped:boolean}{
 for(const v of [origin,target,pole])if(v.length!==3||!v.every(Number.isFinite))throw Error('IK vectors must be finite XYZ coordinates.');
 finite(upper,'upper bone',.001,10000);finite(lower,'lower bone',.001,10000);
 const delta=vsub(target,origin),distance=Math.hypot(...delta),dir=distance>1e-9?vmul(delta,1/distance):[1,0,0] as Vec3;
 const d=clamp(distance,Math.abs(upper-lower)+1e-8,upper+lower-1e-8);
 let side=vsub(pole,vmul(dir,vdot(pole,dir)));if(Math.hypot(...side)<1e-8){const p:Vec3=Math.abs(dir[1])<.9?[0,1,0]:[0,0,1];side=vsub(p,vmul(dir,vdot(p,dir)));}
 side=vmul(side,1/Math.hypot(...side));const along=(upper*upper-lower*lower+d*d)/(2*d),height=Math.sqrt(Math.max(0,upper*upper-along*along));
 return {elbow:vadd(origin,vadd(vmul(dir,along),vmul(side,height))),hand:vadd(origin,vmul(dir,d)),clamped:Math.abs(d-distance)>1e-6};
}
/** Reach a prop anchor in actor-local coordinates. Callers can inspect clamped for unreachable grips. */
export function solveCartoonGrip2D(origin:readonly[number,number],target:readonly[number,number],upper=32,lower=27):{elbow:readonly[number,number];hand:readonly[number,number];clamped:boolean}{
 const ik=solveTwoBoneIK([origin[0],origin[1],0],[target[0],target[1],0],upper,lower,[0,1,0]);
 return {elbow:[ik.elbow[0],ik.elbow[1]],hand:[ik.hand[0],ik.hand[1]],clamped:ik.clamped};
}
export function parseObjMesh(text:string):Mesh3D{
 if(typeof text!=='string'||text.length>500_000)throw Error('OBJ exceeds 500 KB geometry budget.');
 const vertices:Vec3[]=[],faces:number[][]=[];
 for(const line of text.split(/\r?\n/)){
  const t=line.trim();if(!t||t.startsWith('#'))continue;const [op,...p]=t.split(/\s+/);
  if(op==='v'){if(p.length!==3)throw Error('OBJ vertex must have XYZ coordinates.');const v=p.map(Number);if(!v.every(n=>Number.isFinite(n)&&Math.abs(n)<=10000)||vertices.length>=10000)throw Error('Invalid OBJ vertex or budget.');vertices.push(v as unknown as Vec3);}
  else if(op==='f'){if(p.length<3||p.length>64||faces.length>=10000)throw Error('Invalid OBJ face or budget.');const f=p.map(v=>{const i=Number(v.split('/')[0]);const n=i<0?vertices.length+i:i-1;if(!Number.isInteger(i)||!i||n<0||n>=vertices.length)throw Error('OBJ face index out of range.');return n;});faces.push(f);}
  else if(['o','g','s','vt','vn','usemtl'].includes(op))continue;
  else throw Error('Unsupported OBJ directive: '+op+'. External material files are not loaded.');
 }
 if(!vertices.length||!faces.length)throw Error('OBJ must contain vertices and faces.');
 return {vertices,faces};
}
export function cameraPreset3D(preset:'wide'|'portrait'|'close'|'overhead',target:Vec3=[0,1,0]):Camera3D{
 const values:Record<string,{offset:Vec3;focalLengthMm:number}>={wide:{offset:[4,2,9],focalLengthMm:28},portrait:{offset:[1.2,1.1,6],focalLengthMm:50},close:{offset:[.4,.45,3.4],focalLengthMm:55},overhead:{offset:[0,8,3],focalLengthMm:35}};
 const v=values[preset];if(!v)throw Error('Unknown camera preset.');return {position:vadd(target,v.offset),target,focalLengthMm:v.focalLengthMm};
}

export type CinematicLayer={id:string;order:number;start?:number;end?:number;opacity?:number;blend?:'source-over'|'screen'|'multiply'|'overlay'|'soft-light';render:(ctx:StudioCanvasContext,time:number)=>void};
export function drawCinematicLayers(ctx:StudioCanvasContext,time:number,layers:readonly CinematicLayer[]):void{
 finite(time,'layer time');if(layers.length>128)throw Error('At most 128 composited layers.');
 for(const layer of [...layers].sort((a,b)=>a.order-b.order)){finite(layer.order,'layer order');if(time<(layer.start??-Infinity)||time>=(layer.end??Infinity))continue;ctx.save();try{ctx.globalAlpha*=clamp(finite(layer.opacity??1,'layer opacity',0,1));ctx.globalCompositeOperation=layer.blend??'source-over';layer.render(ctx,time);}finally{ctx.restore();}}
}
export interface CinematicParticlesOptions{kind:'rain'|'snow'|'dust'|'fireflies'|'sparks';time:number;count?:number;seed?:number;strength?:number}
export function drawCinematicParticles(ctx:StudioCanvasContext,width:number,height:number,o:CinematicParticlesOptions):void{
 finite(width,'particle width',1,7680);finite(height,'particle height',1,7680);finite(o.time,'particle time');const count=Math.floor(finite(o.count??75,'particle count',0,500)),seed=o.seed??1,alpha=finite(o.strength??.65,'particle alpha',0,1),u=height/360;
 const rand=(i:number,n:number)=>{const x=Math.sin((i+1)*127.1+(n+seed)*311.7)*43758.5453;return x-Math.floor(x);};
 const wrap=(v:number,n:number)=>((v%n)+n)%n;
 ctx.save();try{for(let i=0;i<count;i++){const phase=rand(i,3)*TAU,t=o.time,x=wrap(rand(i,1)*width+t*(o.kind==='rain'?-44:6)*u+Math.sin(t*.9+phase)*8*u,width),y=wrap(rand(i,2)*height+t*(o.kind==='rain'?260:o.kind==='snow'?28:o.kind==='sparks'?-65:3)*u,height),r=(.65+rand(i,4)*1.65)*u;ctx.globalAlpha=alpha*(o.kind==='fireflies'?.25+.75*(Math.sin(t*2+phase)*.5+.5):.35+rand(i,6)*.65);
 if(o.kind==='rain'){line(ctx,[x,y],[x-4*u,y+14*u],'#bdd7ef',u*.85);}
 else if(o.kind==='fireflies'||o.kind==='sparks'){const g=ctx.createRadialGradient(x,y,0,x,y,r*5);g.addColorStop(0,'#fff8ad');g.addColorStop(.18,'#ffe79d');g.addColorStop(1,'rgba(255,200,80,0)');ell(ctx,x,y,r*5,r*5,g);}
 else ell(ctx,x,y,r,r,o.kind==='snow'?'#fffdf5':'#ecd9a6');}}finally{ctx.restore();}
}
export function gradeCinematicFrame(ctx:StudioCanvasContext,width:number,height:number,o:{preset:'warm'|'cool'|'night'|'film'|'soft';strength?:number;vignette?:number;fog?:number}):void{
 const strength=finite(o.strength??.6,'grade strength',0,1);ctx.save();try{
 const colors={warm:'#e8a76c',cool:'#8ca8c9',night:'#4a5c8c',film:'#d5b69b',soft:'#ead6c5'};
 ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=strength*.48;ctx.fillStyle=colors[o.preset];ctx.fillRect(0,0,width,height);
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
 if(o.fog){const g=ctx.createLinearGradient(0,height*.3,0,height);g.addColorStop(0,'rgba(220,231,234,0)');g.addColorStop(.74,'rgba(220,231,234,'+finite(o.fog,'fog',0,1)*.3+')');g.addColorStop(1,'rgba(220,231,234,0)');ctx.fillStyle=g;ctx.fillRect(0,0,width,height);}
 const v=finite(o.vignette??.20,'vignette',0,1);if(v){const g=ctx.createRadialGradient(width/2,height/2,height*.25,width/2,height/2,Math.hypot(width,height)*.53);g.addColorStop(0,'rgba(8,12,22,0)');g.addColorStop(1,'rgba(8,12,22,'+v+')');ctx.fillStyle=g;ctx.fillRect(0,0,width,height);}
 }finally{ctx.restore();}
}
export function materialPreset3D(preset:'matte'|'gloss'|'metal'|'glow'):import('./mesh3d').Material3D{
 switch(preset){case 'matte':return {roughness:.9,metalness:0,pbr:true,smooth:true};case 'gloss':return {roughness:.18,metalness:.05,pbr:true,smooth:true};case 'metal':return {roughness:.25,metalness:.85,pbr:true,smooth:true};case 'glow':return {roughness:.7,emissive:.65,pbr:true,smooth:true};default:throw Error('Unknown material preset');}
}


