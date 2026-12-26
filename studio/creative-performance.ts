/** Reusable facial performance curves.
 * Adapted from the measured blink/gaze design of studioigor/3d-animator-skill (MIT);
 * copyright (c) 2026 studioigor. License: docs/third-party/3d-animator-skill-LICENSE.txt.
 * This implementation is stateless, seek-safe and requires no external runtime.
 */
import type {DialogueEmotion} from './emotion';
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
function rand(seed:number,index:number,salt:number){const n=Math.sin((Math.trunc(seed)+1)*13.726+(index+1)*73.153+salt*17.239)*43758.5453;return n-Math.floor(n);}
export type FacePerformance={blink:number;gazeX:number;gazeY:number;browRaise:number;browFrown:number;smile:number;squint:number;headTilt:number;breath:number};
export function facePerformanceAt(time:number,seed=0,emotion:DialogueEmotion='neutral',speech=0):FacePerformance{
 if(!Number.isFinite(time)||!Number.isFinite(seed)||!Number.isFinite(speech))throw Error('Invalid creative performance time or seed.');
 const t=Math.max(0,time),period=emotion==='surprised'?4.2:emotion==='sad'?3.1:3.6;
 let blink=0;
 for(const k of [Math.floor(t/period)-1,Math.floor(t/period),Math.floor(t/period)+1]){
  if(k<0)continue;const event=k*period+.32+rand(seed,k,1)*(period-.7),close=.049+rand(seed,k,2)*.008,hold=.012,open=.085+rand(seed,k,3)*.015,dt=t-event;
  const b=dt<0?0:dt<close?(dt/close)**2:dt<close+hold?1:dt<close+hold+open?1-smooth((dt-close-hold)/open):0;
  blink=Math.max(blink,b);
 }
 const hold=emotion==='curious'?1.24:1.65,k=Math.floor(t/hold),q=smooth((t-k*hold)/.13);
 const gaze=(salt:number)=>((rand(seed,k-1,salt)*(1-q)+rand(seed,k,salt)*q)*2-1)*.45;
 const smile=emotion==='happy'?.74:emotion==='neutral'?.12:emotion==='curious'?.16:0;
 const browRaise=emotion==='surprised'?.90:emotion==='curious'?.42:emotion==='happy'?.22:.10;
 const browFrown=emotion==='angry'?.90:emotion==='sad'?.65:emotion==='curious'?.15:0;
 const squint=emotion==='angry'?.42:emotion==='sad'?.30:emotion==='happy'?.15:0;
 const breath=.5+.5*Math.sin(t*1.7+rand(seed,0,7)*Math.PI*2);
 return {blink:clamp(blink),gazeX:gaze(4),gazeY:gaze(5)*.55,browRaise:clamp(browRaise+.1*clamp(speech)),browFrown,smile,squint,headTilt:clamp((emotion==='curious'?.26:0)+.14*Math.sin(t*1.14+seed*.1)+.06*clamp(speech),-1,1),breath};
}

