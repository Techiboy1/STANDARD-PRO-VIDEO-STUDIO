import fs from 'node:fs';
import crypto from 'node:crypto';
import {ASSETS_DIR,PROJECTS_DIR,ROOT_DIR,resolveSafePath,compileProjectCode} from './project-loader';
import {normalizeVideoCode} from './video-code-input';
import {readCinematicSkillPlan,replaceCinematicSkillAssets,makeCinematicSkillAssets,type CinematicSkillResult,type CinematicSkillShot} from '../studio/cinematic-skill';
import {assertAtlasBudget,validateBlenderClipManifest,atlasPixels,atlasLayout} from '../studio/blender-clip';
import {shotDimensions,shotDialogueCues} from '../studio/blender-shot';
import {listBlenderAssets,projectBlenderPixels} from './blender-assets';
import {renderBlenderShot} from './blender-engine';
type Files=Record<'project.config.ts'|'scenes.ts'|'subtitles.ts',string>;
type CachedShot={manifest:CinematicSkillResult['manifest'];dialogue?:{file:string;duration:number}};
type Cache=Record<string,CachedShot>;
const names=['project.config.ts','scenes.ts','subtitles.ts'] as const;
export function hasCinematicSkill(files:unknown):boolean{
 return !!files&&typeof files==='object'&&typeof (files as Files)['scenes.ts']==='string'&&(files as Files)['scenes.ts'].includes('STUDIO_CINEMATIC_SHOTS_BEGIN');
}
function cachePath(slug:string){return resolveSafePath(PROJECTS_DIR,slug,'.cinematic-skill-cache.json');}
function getCache(slug:string):Cache{
 const file=cachePath(slug);if(!fs.existsSync(file))return Object.create(null);
 if(fs.statSync(file).size>450000)throw Error('Cinematic cache metadata is oversized.');
 const raw=JSON.parse(fs.readFileSync(file,'utf8'));if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid cinematic cache.');
 const c:Cache=Object.create(null);for(const [key,value] of Object.entries(raw)){if(!/^[a-f0-9]{64}$/.test(key)||!value||typeof value!=='object')throw Error('Invalid cinematic cache entry.');const v=value as CachedShot;c[key]={manifest:validateBlenderClipManifest(v.manifest),...(v.dialogue?{dialogue:v.dialogue}:{})};}
 return c;
}
function saveCache(slug:string,cache:Cache){
 const file=cachePath(slug),temp=resolveSafePath(PROJECTS_DIR,slug,'.cinematic-cache-'+crypto.randomUUID()+'.tmp');try{fs.writeFileSync(temp,JSON.stringify(cache),{flag:'wx'});fs.renameSync(temp,file);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
}
function identity(p:CinematicSkillShot){
 const manifest=resolveSafePath(ROOT_DIR,'voice-runtime','aligned-models','alignment-manifest.json');
 const pack=fs.existsSync(manifest)?fs.readFileSync(manifest):Buffer.from('no-alignment');
 const h=crypto.createHash('sha256').update('cinematic-skill-v1\n').update(JSON.stringify(p.shot)).update(pack);for(const f of [['scripts','blender-shot.py'],['scripts','blender-library-shot.py'],['scripts','blender-professional-cast.py'],['scripts','blender-engine.ts'],['scripts','render-settings.ts'],['studio','professional-cast.ts'],['scripts','character-library.ts'],['studio','blender-shot.ts'],['studio','blender-scene.ts'],['studio','creative-performance.ts']])h.update(fs.readFileSync(resolveSafePath(ROOT_DIR,...f)));return h.digest('hex');
}
export async function prepareCinematicSkillCode(slug:string,input:unknown,make:boolean,signal:AbortSignal,onDiagnostics?:(report:{id:string;contacts:unknown;speech:unknown})=>void):Promise<Files>{
 if(!input||typeof input!=='object'||Object.keys(input).length!==3||!names.every(n=>typeof (input as Files)[n]==='string')||names.reduce((n,k)=>n+Buffer.byteLength((input as Files)[k]),0)>450000)throw Error('All three code files are required (450 KB combined limit).');
 const files=normalizeVideoCode(input as Files,slug),plan=readCinematicSkillPlan(files['scenes.ts']);
 if(!plan)return files;
 // Validate actual TypeScript syntax/unknown imports before any resource-intensive Blender work.
 await compileProjectCode(slug,files);
 if(!make)return files;
 const cache=getCache(slug),initialImages=new Set(listBlenderAssets(slug).map(a=>a.name));
 const available=(p:CinematicSkillShot,key:string)=>{
  const c=cache[key];if(!c||!c.manifest.pages.every(n=>initialImages.has(n)))return undefined;
  if(shotDialogueCues(p.shot).length){
   if(!c.dialogue||!/^speech-[a-f0-9]{64}\.wav$/.test(c.dialogue.file)||c.dialogue.duration!==p.shot.seconds)return undefined;
   const f=resolveSafePath(ASSETS_DIR,'audio',c.dialogue.file);if(!fs.existsSync(f)||fs.statSync(f).size!==Math.round(p.shot.seconds*24000)*2+44)return undefined;
  }else if(c.dialogue)return undefined;
  return c;
 };
 let budget=projectBlenderPixels(slug),pageCount=initialImages.size;const pending=new Set<string>();
 for(const p of plan){const key=identity(p);if(available(p,key)||pending.has(key))continue;const [w,h]=shotDimensions(p.shot.resolution,p.shot.aspectRatio);const count=p.shot.seconds*p.shot.fps;assertAtlasBudget(w,h,count,budget);budget+=atlasPixels(w,h,count);pageCount+=Math.ceil(count/atlasLayout(w,h).perPage);if(pageCount>1536)throw Error('Cinematic plan exceeds the project generated-page limit.');pending.add(key);}
 const results:CinematicSkillResult[]=[];const fresh=new Map<string,CachedShot>();
 for(const p of plan){
  if(signal.aborted)throw Error('Cinematic preparation cancelled.');
  const key=identity(p);let result=fresh.get(key)??available(p,key);
  if(!result){const r=await renderBlenderShot(p.shot,signal,slug);if(!r.manifest)throw Error('Blender did not produce its project frames.');if(onDiagnostics)onDiagnostics({id:p.id,contacts:r.contactReport,speech:r.speechReport});result={manifest:r.manifest,...(r.dialogue?{dialogue:{file:r.dialogue.file,duration:r.dialogue.duration}}:{})};fresh.set(key,result);cache[key]=result;saveCache(slug,cache);}
  results.push({id:p.id,...result});
 }
 files['scenes.ts']=replaceCinematicSkillAssets(files['scenes.ts'],makeCinematicSkillAssets(plan,results));
 if(names.reduce((n,k)=>n+Buffer.byteLength(files[k]),0)>450000)throw Error('Prepared cinematic video code exceeds 450 KB.');
 return files;
}



