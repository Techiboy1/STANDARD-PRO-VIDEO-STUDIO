import {MAX_DURATION} from './voice-settings';
export const RATIOS = ['16:9','9:16','1:1','4:5'] as const;
export const QUALITIES = ['HD','Full HD','4K'] as const;
export const STYLES = ['2D','3D','3D-look (2.5D)'] as const;
export type VideoSettings = {title:string; style:typeof STYLES[number]; quality:typeof QUALITIES[number]; ratio:typeof RATIOS[number]; duration:number; fps:number};
export function videoDimensions(quality:VideoSettings['quality'],ratio:VideoSettings['ratio']) {
  const long=quality==='HD'?1280:quality==='Full HD'?1920:3840;
  switch(ratio){
    case '16:9': return {width:long,height:long*9/16};
    case '9:16': return {width:long*9/16,height:long};
    case '1:1': return {width:long,height:long};
    case '4:5': return {width:long*4/5,height:long};
  }
}
export function parseVideoSettings(value:unknown):VideoSettings {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid video settings.');
  const raw=value as Partial<VideoSettings>;
  const onlyStarter=Object.keys(raw).every(k=>k==='title'||k==='fps');
  const v:Partial<VideoSettings>=onlyStarter?{style:'2D',quality:'Full HD',ratio:'16:9',duration:15,...raw}:raw;
  const title=typeof v.title==='string'?v.title.trim():'';
  if(!title||title.length>120||/[\x00-\x1f]/.test(title))throw new Error('Enter a video title of 1–120 characters.');
  if(!STYLES.includes(v.style as VideoSettings['style'])||!QUALITIES.includes(v.quality as VideoSettings['quality'])||
      !RATIOS.includes(v.ratio as VideoSettings['ratio'])||typeof v.duration!=='number'||!Number.isInteger(v.duration)||v.duration<1||v.duration>MAX_DURATION||
      typeof v.fps!=='number'||!Number.isInteger(v.fps)||v.fps<10||v.fps>60)throw new Error('Invalid style, quality, ratio, duration or FPS.');
  return {title,style:v.style!,quality:v.quality!,ratio:v.ratio!,duration:v.duration,fps:v.fps};
}
export function makeGuidedConfig(slug:string,settings:VideoSettings) {
  const {width,height}=videoDimensions(settings.quality,settings.ratio);
  return {id:slug,title:settings.title,description:'Guided local video project',category:settings.style,
    width,height,aspectRatio:settings.ratio,fps:settings.fps,durationSeconds:settings.duration,backgroundColor:'#101215',
    palette:{primary:'#14B8A6',secondary:'#5EEAD4',accent:'#F59E0B',surface:'#1C2025',text:'#F1F5F9',muted:'#AAB5BF'},
    audio:{musicMood:'none',musicVolume:0,masterVolume:0},sfx:[],subtitles:{enabled:false,position:'bottom'},
    renderPreset:settings.quality==='4K'?'high':'balanced',template:'guided'};
}
