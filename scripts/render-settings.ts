import {powerThreads,parsePerformanceMode,type PerformanceMode} from '../studio/performance';
export type RenderCodec='h264'|'hevc';
export function parseRenderCodec(v:unknown):RenderCodec{if(v===undefined||v==='h264')return 'h264';if(v==='hevc')return 'hevc';throw Error('Choose H.264 or H.265/HEVC.');}
export function encodingArgs(preset:'draft'|'balanced'|'high',codec:RenderCodec='h264',mode:PerformanceMode='balanced'):string[]{
 const c=parseRenderCodec(codec),speed=preset==='draft'?'ultrafast':preset==='high'?'slow':'veryfast',crf=preset==='draft'?'28':preset==='high'?'18':'22';
 const threads=powerThreads(parsePerformanceMode(mode));
 return c==='h264'?['-c:v','libx264','-preset',speed,'-crf',crf,'-threads',String(threads)]:['-c:v','libx265','-preset',speed,'-crf',crf,'-tag:v','hvc1','-x265-params','pools='+Math.max(1,threads/2)+':frame-threads='+Math.max(1,threads/2),'-threads',String(threads)];
}
export function renderSamplingScale(width:number,height:number,preset:'draft'|'balanced'|'high'):number{return preset==='high'&&width*height<=1920*1080?1.5:1;}

/** Encode the actual Blender render according to its quality preset, at two CPU threads. */
export function blenderEncodingArgs(quality:'draft'|'balanced'|'high'):string[]{if(!['draft','balanced','high'].includes(quality))throw Error('Invalid Blender encoding quality.');return ['-c:v','libx264','-threads','2','-preset',quality==='high'?'medium':'fast','-crf',quality==='high'?'16':quality==='balanced'?'20':'23'];}
