export const PERFORMANCE_MODES=['eco','balanced','detail'] as const;
export type PerformanceMode=typeof PERFORMANCE_MODES[number];
export function parsePerformanceMode(value:unknown):PerformanceMode{
 if(value===undefined)return 'balanced';
 if(value==='eco'||value==='balanced'||value==='detail')return value;
 throw Error('Choose Eco, Balanced or Detail performance mode.');
}
export function previewSize(width:number,height:number,mode:PerformanceMode='balanced'){
 const max={eco:640,balanced:960,detail:1280}[parsePerformanceMode(mode)];
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid preview dimensions.');
 const s=Math.min(1,max/Math.max(width,height));
 return {width:Math.max(1,Math.round(width*s)),height:Math.max(1,Math.round(height*s))};
}
export function previewRate(mode:PerformanceMode,fps:number){return Math.min(fps,mode==='eco'?15:mode==='balanced'?30:60);}
export function powerThreads(mode:PerformanceMode){return {eco:2,balanced:4,detail:8}[parsePerformanceMode(mode)];}
export function savedPerformanceMode():PerformanceMode{try{return parsePerformanceMode(localStorage.getItem('spvs-performance')??undefined)}catch{return 'balanced'}}
export function savePerformanceMode(mode:PerformanceMode){try{localStorage.setItem('spvs-performance',mode)}catch{}}
