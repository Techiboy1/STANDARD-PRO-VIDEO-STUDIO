import {blenderEncodingArgs} from './render-settings';
import fs from 'node:fs';import {verifiedLibraryRig,libraryRigStatus,creditLibraryFrames} from './character-library';import path from 'node:path';import os from 'node:os';import {spawn} from 'node:child_process';import {ASSETS_DIR,ROOT_DIR,resolveSafePath} from './project-loader';import {localTool} from './local-tools';import {validateBlenderShot,shotDimensions,blenderProgressEstimate,shotDialogueCues} from '../studio/blender-shot';import {assertAtlasBudget} from '../studio/blender-clip';import {projectBlenderPixels,saveBlenderAtlas} from './blender-assets';import {generateSpeech,readSpeechLipSync} from './speech';
export function blenderExecutable(){const p=resolveSafePath(ROOT_DIR,'engine-packs','blender','blender.exe');return fs.existsSync(p)&&fs.statSync(p).isFile()?p:null;}
let progress:{stage:string;total:number;started:number;renderStart:number;dir:string;completed:number}|null=null;
function snapshot(){
 if(!progress)return null;const p=progress;
 if(p.stage==='render'){
  try{const names=fs.readdirSync(p.dir).filter(n=>/^frame_[0-9]{5}\.png$/.test(n)).sort();
   let count=names.length;if(count){const f=fs.openSync(path.join(p.dir,names[count-1]),'r');try{const b=Buffer.alloc(12),size=fs.fstatSync(f).size;if(size<12||fs.readSync(f,b,0,12,size-12)!==12||b.toString('ascii',4,8)!=='IEND')count--;}finally{fs.closeSync(f)}}p.completed=count;
  }catch{}
 }
 return {stage:p.stage,...blenderProgressEstimate(p.completed,p.total,(Date.now()-(p.stage==='render'?p.renderStart:p.started))/1000)};
}
export function blenderStatus(){return {available:!!blenderExecutable(),engine:'Blender CPU Cycles',recommendedRamGb:8,progress:snapshot(),libraryRigs:libraryRigStatus()};}
function run(exe:string,args:string[],signal:AbortSignal,timeout:number):Promise<void>{
 return new Promise((resolve,reject)=>{
 if(signal.aborted)return reject(Error('Cancelled.'));
 const env:NodeJS.ProcessEnv={};for(const [k,v] of Object.entries(process.env))if(['path','systemroot','windir','temp','tmp','userprofile','localappdata','appdata','comspec','pathext','programfiles','programfiles(x86)'].includes(k.toLowerCase()))env[k]=v;
 const p=spawn(exe,args,{shell:false,windowsHide:true,env,stdio:['ignore','ignore','pipe']});let stderr='',failure='';
 const cancel=()=>{failure='Cancelled.';p.kill()};const t=setTimeout(()=>{failure='Render time limit reached. Try a lower sample count or resolution.';p.kill()},timeout);
 signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();
 p.stderr.on('data',c=>stderr=(stderr+c).slice(-2000));
 const finish=()=>{clearTimeout(t);signal.removeEventListener('abort',cancel)};
 p.once('error',e=>{finish();reject(e)});p.once('close',code=>{finish();if(code===0&&!failure)resolve();else reject(Error(failure||('Blender/export process failed: '+(stderr.trim().slice(-300)||code))))});
 });
}
export async function renderBlenderShot(input:unknown,signal:AbortSignal,atlasSlug?:string){
 const spec=validateBlenderShot(input),exe=blenderExecutable();if(!exe)throw Error('Optional Blender pack is not installed.');
 if(atlasSlug){if(spec.mode!=='clip')throw Error('Choose clip output to add moving Blender frames.');const [w,h]=shotDimensions(spec.resolution,spec.aspectRatio);assertAtlasBudget(w,h,spec.seconds*spec.fps,projectBlenderPixels(atlasSlug));}
 const library=spec.shape==='character'?verifiedLibraryRig(spec.libraryRig):null;const professional=spec.shape==='library-cast'&&spec.libraryCast?Object.fromEntries([...new Set(spec.libraryCast.map(a=>a.rig))].map(id=>[id,verifiedLibraryRig(id).file])):null;const cues=shotDialogueCues(spec);
 const base=fs.realpathSync(os.tmpdir()),dir=fs.mkdtempSync(path.join(base,'spvs-blender-'));
 const work=fs.realpathSync(dir);if(path.dirname(work)!==base||!path.basename(work).startsWith('spvs-blender-'))throw Error('Invalid temporary folder.');
 try{
  const job={stage:cues.length?'speech':'render',total:spec.mode==='still'?1:spec.seconds*spec.fps,started:Date.now(),renderStart:Date.now(),dir:work,completed:0};progress=job;
  const file=path.join(work,'shot.json');
 const speech=cues.length?await generateSpeech(spec.seconds,cues,signal):null;
 if(cues.length&&!speech)throw Error('The requested talking shot has no generated voice.');
 const track=speech?await readSpeechLipSync(speech,signal):null;
 fs.writeFileSync(file,JSON.stringify({...spec,...(library?{_rigSource:library.file}:{}),...(professional?{_rigSources:professional}:{}),...(track?{_mouthFrames:Array.from(track.frames)}:{})}));
 job.stage='render';job.renderStart=Date.now();
 await run(exe,['--background','--factory-startup','--disable-autoexec','--python-exit-code','2','--python',resolveSafePath(ROOT_DIR,'scripts',professional?'blender-professional-cast.py':library?'blender-library-shot.py':'blender-shot.py'),'--',file,work],signal,25*60*1000);
 job.completed=job.total;job.stage='encoding';
 if(library||professional)await creditLibraryFrames(work,job.total,professional?Object.keys(professional):spec.libraryRig,signal);
 const [w,h]=shotDimensions(spec.resolution,spec.aspectRatio);
 const contactReport=professional?JSON.parse(fs.readFileSync(path.join(work,'cast-contact.json'),'utf8')):undefined;const speechReport=professional?JSON.parse(fs.readFileSync(path.join(work,'cast-speech.json'),'utf8')):undefined;
 if(spec.mode==='still'){
 const bytes=fs.readFileSync(path.join(work,'frame_00001.png'));
 if(bytes.length<33||bytes.length>40*1024*1024||bytes.readUInt32BE(16)!==w||bytes.readUInt32BE(20)!==h)throw Error('Blender produced an invalid still.');
 return {bytes,type:'image/png',filename:'blender-shot.png',manifest:undefined,dialogue:undefined,contactReport,speechReport};
 }
 const mp4=path.join(work,'shot.mp4');
 await run(localTool('ffmpeg'),['-y','-framerate',String(spec.fps),'-i',path.join(work,'frame_%05d.png'),...(speech?['-i',resolveSafePath(ASSETS_DIR,'audio',speech),'-map','0:v:0','-map','1:a:0','-c:a','aac','-b:a','128k','-t',String(spec.seconds)]:[]),...blenderEncodingArgs(spec.quality),'-pix_fmt','yuv420p','-movflags','+faststart','-frames:v',String(spec.seconds*spec.fps),mp4],signal,4*60*1000);
 // Verify exact video and, for talking shots, matching audio streams.
 const {execFileSync}=await import('node:child_process');const json=JSON.parse(execFileSync(localTool('ffprobe'),['-v','error','-show_streams','-of','json',mp4],{windowsHide:true,timeout:20000,encoding:'utf8',maxBuffer:128*1024}));
 const s=json.streams.find((x:any)=>x.codec_type==='video');if(!s||s.width!==w||s.height!==h||s.r_frame_rate!==spec.fps+'/1'||Number(s.nb_frames)!==spec.seconds*spec.fps||s.codec_name!=='h264')throw Error('Blender shot export verification failed.');
 if(speech&&!json.streams.some((x:any)=>x.codec_type==='audio'&&Math.abs(Number(x.duration)-spec.seconds)<.1))throw Error('Talking shot audio verification failed.');
 const bytes=fs.readFileSync(mp4);if(!bytes.length||bytes.length>100*1024*1024)throw Error('Blender clip exceeds the output limit.');
 job.stage=atlasSlug?'asset packing':'verification';
 const manifest=atlasSlug?await saveBlenderAtlas(atlasSlug,work,w,h,spec.fps,spec.seconds*spec.fps,signal):undefined;
 return {bytes,type:'video/mp4',filename:'blender-shot.mp4',manifest,dialogue:speech&&cues.length?{file:speech,duration:spec.seconds,cue:cues[0],cues,alignment:track?.alignment}:undefined,contactReport,speechReport};
 }finally{progress=null;if(fs.realpathSync(work)===work&&path.dirname(work)===base&&path.basename(work).startsWith('spvs-blender-'))fs.rmSync(work,{recursive:true,force:true});}
}





