/** Deterministic, seek-safe biped motion. Distance is signed travel along a straight authored path,
 * in world units; negative/reversed travel retraces the same contacts. For a new path, author a
 * new distance origin and heading. This is kinematic contact, not a physics simulation. */
export interface GroundedGaitOptions {
 distance:number; stride:number; lift:number; stance?:number; settle?:number;
 /** Heading of the travel axis (radians, 3D +Z when zero); independent of body yaw. */
 heading?:number;
}
export interface GroundedFoot { offset:number; world:number; lift:number; planted:boolean; phase:number }
const requireFinite=(v:number,label:string,min:number,max:number)=>{
 if(!Number.isFinite(v)||v<min||v>max)throw new RangeError(`${label} must be within ${min}–${max}`);
 return v;
};
const smooth=(t:number)=>t*t*(3-2*t);
export function groundedGait(o:GroundedGaitOptions):[GroundedFoot,GroundedFoot] {
 const distance=requireFinite(o.distance,'Distance',-1e9,1e9);
 const stride=requireFinite(o.stride,'Stride',1e-5,1e6);
 const lift=requireFinite(o.lift,'Lift',0,1e6),stance=requireFinite(o.stance??.58,'Stance ratio',.5,.9);
 const settle=requireFinite(o.settle??0,'Settle weight',0,1);
 const foot=(shift:number):GroundedFoot=>{
  const cycle=distance/stride+shift;
  const step=Math.floor(cycle),phase=cycle-step;
  const start=(step-shift)*stride + stride*stance/2;
  const planted=phase<=stance;
  const swing=planted?0:(phase-stance)/(1-stance);
  const world=start+stride*smooth(swing);
  return {world,offset:world-distance,lift:lift*Math.sin(Math.PI*swing)**2*(1-settle),planted,phase};
 };
 return [foot(0),foot(.5)];
}
/** Authored jump height with exact zero at takeoff/landing and peak midway. */
export function jumpArc(elapsed:number,duration:number,height:number):number {
 requireFinite(elapsed,'Jump elapsed',-1e9,1e9);requireFinite(duration,'Jump duration',1e-5,1e9);requireFinite(height,'Jump height',0,1e6);
 if(elapsed<=0||elapsed>=duration)return 0;
 const u=elapsed/duration;return 4*height*u*(1-u);
}
