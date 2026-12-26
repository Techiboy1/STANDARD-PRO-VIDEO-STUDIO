import type {StudioCanvasContext} from './types';
import {box3D,sphere3D,type Object3D,type Vec3,type Mesh3D} from './mesh3d';
import {roundedRectPath} from './effects';
import {wrapText} from './text';
export type StudioProp='phone'|'laptop'|'chair'|'desk'|'car'|'tree'|'house'|'shop'|'parcel'|'lamp';
type Part={p:Vec3;s:Vec3;color:string;mesh?:Mesh3D};
const box=box3D(),sphere=sphere3D(1,10,7);
const b=(p:Vec3,s:Vec3,color:string,mesh?:Mesh3D):Part=>({p,s,color,mesh});
const PROPS:Record<StudioProp,Part[]>={
 phone:[b([0,0,0],[.45,.85,.07],'#172331'),b([0,0,.08],[.4,.72,.018],'#39b9d3'),b([0,-.78,.09],[.1,.025,.018],'#dce8ee')],
 laptop:[b([0,.08,.18],[.95,.06,.68],'#5c7588'),b([0,.72,-.45],[.95,.64,.055],'#1b2735'),b([0,.72,-.38],[.85,.54,.02],'#39b9d3'),b([0,.15,.15],[.68,.01,.35],'#28374b')],
 chair:[b([0,.85,0],[.5,.07,.5],'#a86a45'),b([0,1.35,-.44],[.5,.44,.07],'#a86a45'),...[-.36,.36].flatMap(x=>[-.36,.36].map(z=>b([x,.4,z],[.06,.4,.06],'#514039')))],
 desk:[b([0,1,0],[1.1,.08,.65],'#ba8659'),...[-.93,.93].flatMap(x=>[-.5,.5].map(z=>b([x,.5,z],[.075,.5,.075],'#374151')))],
 car:[b([0,.56,0],[.82,.28,1.42],'#e66f44'),b([0,.98,-.17],[.65,.22,.65],'#8ed7ff'),...[-.77,.77].flatMap(x=>[-.95,.95].map(z=>b([x,.28,z],[.22,.28,.28],'#172331',sphere))),b([0,.52,1.45],[.58,.085,.03],'#f7e8b3')],
 tree:[b([0,.65,0],[.14,.65,.14],'#835b3f'),b([0,1.75,0],[.75,.8,.75],'#438c63',sphere),b([-.42,1.55,.1],[.5,.55,.5],'#52a477',sphere)],
 house:[b([0,.7,0],[1,.7,.75],'#e4c5a2'),b([0,1.45,0],[1.12,.12,.83],'#b65345'),b([0,.42,.77],[.23,.42,.025],'#976043'),b([-.6,.88,.77],[.21,.2,.025],'#83d0f2'),b([.6,.88,.77],[.21,.2,.025],'#83d0f2')],
 shop:[b([0,.83,0],[1.25,.83,.65],'#dfd8cb'),b([0,1.68,.1],[1.33,.12,.75],'#22a699'),b([0,.46,.68],[.28,.46,.026],'#334155'),b([-.8,.82,.68],[.32,.38,.026],'#83c9df'),b([.8,.82,.68],[.32,.38,.026],'#83c9df'),b([0,1.38,.69],[.7,.13,.03],'#158b83')],
 parcel:[b([0,.48,0],[.52,.48,.47],'#bd8b56'),b([0,.97,0],[.1,.014,.47],'#e7cda3'),b([0,.48,.48],[.1,.48,.014],'#e7cda3')],
 lamp:[b([0,.05,0],[.37,.05,.37],'#555d68'),b([0,.8,0],[.055,.75,.055],'#525f70'),b([0,1.56,0],[.42,.25,.42],'#ffcd78',sphere)]
};
export function studioProp3D(kind:StudioProp,position:Vec3=[0,0,0],scale=1,yaw=0,color?:string):Object3D[]{
 if(!Object.hasOwn(PROPS,kind)||position.length!==3||!position.every(Number.isFinite)||!Number.isFinite(scale)||scale<=0||scale>20||!Number.isFinite(yaw))throw Error('Invalid Studio prop.');
 if(color!==undefined&&!/^#[0-9a-f]{6}$/i.test(color))throw Error('Invalid prop color.');
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return PROPS[kind].map((p,i)=>({mesh:p.mesh??box,position:[position[0]+(p.p[0]*c+p.p[2]*s)*scale,position[1]+p.p[1]*scale,position[2]+(-p.p[0]*s+p.p[2]*c)*scale],scale:[p.s[0]*scale,p.s[1]*scale,p.s[2]*scale],rotation:[0,yaw,0],color:i===0&&color?color:p.color}));
}
export type StudioBackdrop='office'|'store'|'classroom'|'kitchen'|'stage';
export function drawStudioBackdrop(ctx:StudioCanvasContext,w:number,h:number,kind:StudioBackdrop){
 if(!['office','store','classroom','kitchen','stage'].includes(kind)||w<=0||h<=0||!Number.isFinite(w+h))throw Error('Invalid Studio backdrop.');
 ctx.save();ctx.scale(w/640,h/360);const r=(x:number,y:number,a:number,b:number,col:string)=>{ctx.fillStyle=col;ctx.fillRect(x,y,a,b)};
 try{r(0,0,640,260,kind==='stage'?'#162037':'#d9e3e6');r(0,260,640,100,kind==='stage'?'#243151':'#9f876e');
 if(kind==='office'){r(36,28,226,145,'#85c4dd');r(44,36,210,129,'#bde5f0');r(144,36,9,129,'#e8f2f3');r(330,190,260,21,'#a36e47');r(350,208,12,80,'#344354');r(560,208,12,80,'#344354');r(410,115,100,65,'#24394a');r(418,123,84,49,'#63b6c4');}
 if(kind==='store'){for(let shelf=0;shelf<3;shelf++){r(54,66+shelf*65,530,10,'#866849');for(let n=0;n<9;n++){r(62+n*58,36+shelf*65,37,30,['#e38a54','#4cae99','#70a8ca','#dec163'][n%4]);r(68+n*58,43+shelf*65,25,11,'#ecf1e9')}}r(378,218,218,42,'#2c776e')}
 if(kind==='classroom'){r(150,25,340,132,'#345c50');r(163,38,314,106,'#285043');for(let x of [60,235,410]){r(x,204,150,23,'#c69b72');r(x+12,227,12,68,'#6d5947');r(x+126,227,12,68,'#6d5947')}}
 if(kind==='kitchen'){r(45,35,550,95,'#92b4b8');for(let x=55;x<590;x+=100){r(x,45,80,75,'#e7e9df');r(x+7,79,10,4,'#7c9d9e')}r(45,205,550,18,'#73665f');r(45,223,550,63,'#bfc8c2');r(410,170,125,33,'#304e51')}
 if(kind==='stage'){for(let x of [90,320,550]){const g=ctx.createRadialGradient(x,65,10,x,120,165);g.addColorStop(0,'rgba(140,224,255,0.45)');g.addColorStop(1,'rgba(140,224,255,0)');ctx.fillStyle=g;ctx.fillRect(x-165,0,330,280)}r(0,282,640,15,'#3a6170')}
 }finally{ctx.restore()}
}
export function drawStudioOverlay(ctx:StudioCanvasContext,o:{kind:'speech'|'lowerThird'|'callout';text:string;x:number;y:number;width:number;height:number;accent?:string;progress?:number}){
 if(!['speech','lowerThird','callout'].includes(o.kind)||typeof o.text!=='string'||o.text.length>500||![o.x,o.y,o.width,o.height].every(Number.isFinite)||o.width<40||o.height<20)throw Error('Invalid Studio overlay.');
 const a=o.accent??'#14b8a6';if(!/^#[0-9a-f]{6}$/i.test(a))throw Error('Invalid overlay color.');
 ctx.save();try{ctx.globalAlpha*=Math.min(1,Math.max(0,o.progress??1));ctx.fillStyle=o.kind==='speech'?'#f8fafc':'#142433';roundedRectPath(ctx,o.x,o.y,o.width,o.height,Math.min(16,o.height*.2));ctx.fill();if(o.kind==='speech'){ctx.beginPath();ctx.moveTo(o.x+20,o.y+o.height-1);ctx.lineTo(o.x+30,o.y+o.height+14);ctx.lineTo(o.x+45,o.y+o.height-1);ctx.fill()}else{ctx.fillStyle=a;ctx.fillRect(o.x,o.y,5,o.height)}const fs=Math.max(12,Math.min(34,o.height*.34));ctx.font='600 '+fs+'px sans-serif';ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle=o.kind==='speech'?'#142433':'#f8fafc';wrapText(ctx,o.text,o.width-24).slice(0,Math.max(1,Math.floor((o.height-14)/(fs*1.15)))).forEach((line,i)=>ctx.fillText(line,o.x+12,o.y+8+i*fs*1.15,o.width-24));}finally{ctx.restore()}
}
