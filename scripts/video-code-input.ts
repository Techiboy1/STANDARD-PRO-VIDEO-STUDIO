import {readMotionBlock} from '../studio/motion-graph';
type Files=Record<'project.config.ts'|'scenes.ts'|'subtitles.ts',string>;
const names=['project.config.ts','scenes.ts','subtitles.ts'] as const;
const unwrap=(s:string)=>{const match=s.trim().match(/^\x60\x60\x60(?:ts|typescript|js|javascript|json)?\s*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i);return match?match[1]:s;};
export function normalizeVideoCode(files:Files,slug:string):Files {
 const output={...files};for(const name of names)output[name]=unwrap(output[name]);
 const source=output['scenes.ts'];
 if(source.trimStart().startsWith('{')){
  let bundle:unknown;try{bundle=JSON.parse(source);}catch{throw new Error('Invalid video JSON. Paste the complete code bundle.');}
  if(!bundle||typeof bundle!=='object'||Array.isArray(bundle)||Object.keys(bundle).length!==3||!names.every(n=>typeof (bundle as Files)[n]==='string'))throw new Error('Video JSON must contain project.config.ts, scenes.ts and subtitles.ts.');
  return Object.fromEntries(names.map(n=>[n,unwrap((bundle as Files)[n])])) as Files;
 }
 if(!/\bexport\s+(?:const|let|var)\s+projectConfig\b/.test(source))return output;
 // Detect the documented named exports; esbuild validates actual syntax and exports before saving.
 const exported=new Set(Array.from(source.matchAll(/\bexport\s+(?:const|let|var)\s+(projectConfig|scenes|subtitles)\b/g),m=>m[1]));
 if(!exported.has('projectConfig'))return output;
 if(!exported.has('scenes'))throw Error('Complete video code must export projectConfig and scenes; subtitles is optional.');
 const tracks=readMotionBlock(source);
 const graph=tracks.length>0;
 return {'project.config.ts':"import { projectConfig as videoConfig"+(graph?", studioMotionTracks":"")+" } from './scenes.ts';\nexport const projectConfig={...videoConfig,"+(graph?"motionTracks:studioMotionTracks,":"")+"id:"+JSON.stringify(slug)+"};\n",'scenes.ts':source,'subtitles.ts':exported.has('subtitles')?"export { subtitles } from './scenes.ts';\n":'export const subtitles=[];\n'};
}

