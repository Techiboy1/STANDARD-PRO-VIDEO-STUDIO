import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {encodeWav,synthesizeProjectAudio} from '../studio/audio';
import type {ProjectConfig,SubtitleCue} from '../studio/types';
import type {LipSyncTrack} from '../studio/lip-sync';
import {ASSETS_DIR,resolveSafePath} from './project-loader';
import {generateSpeech,readSpeechLipSync} from './speech';
import {localTool} from './local-tools';
import {voiceClarityFilter} from '../studio/voice-lab';
import {validateBlenderDialogueTracks} from '../studio/blender-dialogue';

const formats:Record<string,string>={'.wav':'wav','.mp3':'mp3','.m4a':'mov','.aac':'aac','.flac':'flac','.ogg':'ogg'};
const RATE=44100;
function source(dir:string,name:string,label:string,generated=false){
 const file=resolveSafePath(dir,name),format=formats[path.extname(file).toLowerCase()];
 if(!format||!fs.existsSync(file)||!fs.statSync(file).isFile()||fs.statSync(file).size>(generated?1024*1024*1024:200*1024*1024))
  throw Error(label+' file is missing, unsupported or oversized: '+name);
 return {file,format,stamp:fs.statSync(file).mtimeMs,size:fs.statSync(file).size};
}
async function run(args:string[],signal?:AbortSignal){
 if(signal?.aborted)throw Error('Audio preparation cancelled.');
 await new Promise<void>((resolve,reject)=>{
 const p=spawn(localTool('ffmpeg'),args,{shell:false,windowsHide:true,stdio:['ignore','ignore','pipe']});
 let err='';const abort=()=>p.kill('SIGKILL');signal?.addEventListener('abort',abort,{once:true});
 p.stderr.on('data',d=>{err=(err+d.toString()).slice(-2000);});
 p.on('error',reject);p.on('close',code=>{signal?.removeEventListener('abort',abort);if(code!==0)reject(Error('Audio preparation failed: '+(signal?.aborted?'cancelled':err)));else resolve();});
 });
}
/** One 44.1kHz stereo mix is the source of truth for desktop playback and native export. */
export async function prepareProjectAudio(config:ProjectConfig,cues:SubtitleCue[],signal?:AbortSignal):Promise<{filename:string|null;lipSync:LipSyncTrack|null}>{
 const a=config.audio, duration=config.durationSeconds, dir=resolveSafePath(ASSETS_DIR,'audio');
 fs.mkdirSync(dir,{recursive:true});
 const spoken=cues.some(c=>c.voice);
 const blenderTracks=validateBlenderDialogueTracks(a.blenderDialogue,duration,cues);
 if(blenderTracks.length&&a.voiceoverFile)throw Error('Use exact Blender shot dialogue or an imported voiceover, not both.');
 const blenderSources=blenderTracks.map(t=>{const v=source(dir,t.file,'Blender dialogue',true);if(v.size!==Math.round(t.duration*24000)*2+44)throw Error('Blender dialogue duration does not match the original rendered shot.');return {...v,start:t.start,length:t.duration};});
 if(spoken&&a.voiceoverFile)throw Error('Use generated dialogue or an imported voiceover, not both.');
 const speech=spoken?await generateSpeech(duration,cues,signal):null;
 if(spoken&&!speech)throw Error('Requested dialogue could not be generated.');
 const voice=speech||a.voiceoverFile, vo=voice?source(dir,voice,'Voiceover',!!speech):null;
 const music=a.musicFile?source(dir,a.musicFile,'Music'):null;
 const procedural=(!music&&a.musicMood!=='none')||config.sfx.length>0;
 const lipSync=speech?await readSpeechLipSync(speech,signal):null;
 if(!vo&&!music&&!procedural&&!blenderSources.length)return {filename:null,lipSync};
 const key=crypto.createHash('sha256').update(JSON.stringify({version:2,duration,a,sfx:config.sfx,vo,music,blenderSources})).digest('hex');
 const filename='mix-'+key+'.wav', dest=resolveSafePath(dir,filename);
 const total=Math.ceil(duration*RATE);
 if(fs.existsSync(dest)&&fs.statSync(dest).size>=total*4+44&&fs.statSync(dest).size<total*4+1024)return {filename,lipSync};
 const token=crypto.randomUUID(),stage=resolveSafePath(dir,'.mix-'+token+'.wav'),bed=resolveSafePath(dir,'.bed-'+token+'.wav');
 try{
  const sources:{file:string;format:string;level:number;clarity?:string;start?:number;length?:number}[]=[];
  if(procedural){
   const header=Buffer.from(encodeWav(new Float32Array(1),new Float32Array(1),RATE).slice(0,44));
   header.writeUInt32LE(36+total*4,4);header.writeUInt32LE(total*4,40);
   const handle=fs.openSync(bed,'wx');
   try{fs.writeSync(handle,header);for(let start=0;start<total;start+=RATE*10){
    if(signal?.aborted)throw Error('Audio preparation cancelled.');
    const s=synthesizeProjectAudio(duration,{...a,musicMood:music?'none':a.musicMood,masterVolume:1},config.sfx,RATE,{startSample:start,endSample:Math.min(total,start+RATE*10)});
    const wav=encodeWav(s.left,s.right,RATE);
    fs.writeSync(handle,Buffer.from(wav.buffer,wav.byteOffset+44,wav.byteLength-44));
    await new Promise<void>(resolve=>setImmediate(resolve));
   }}finally{fs.closeSync(handle);}
   sources.push({file:bed,format:'wav',level:1});
  }
  if(vo)sources.push({...vo,level:a.voiceoverVolume??1,clarity:voiceClarityFilter(a.voiceEnhance)});
  for(const v of blenderSources)sources.push({...v,level:a.voiceoverVolume??1,clarity:voiceClarityFilter(a.voiceEnhance)});
  if(music)sources.push({...music,level:a.musicVolume??0.35});
  const args=['-y','-v','error'];
  for(const s of sources)args.push('-protocol_whitelist','file,pipe','-f',s.format,'-i',s.file);
  const filters=sources.map((s,i)=>'['+i+':a:0]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,'+(s.clarity?s.clarity+',':'')+'volume='+s.level+(s.length?',atrim=end_sample='+Math.round(s.length*RATE):'')+(s.start?',adelay='+Math.round(s.start*RATE)+'S:all=1':'')+',apad,atrim=end_sample='+total+'[a'+i+']');
  filters.push(sources.map((_s,i)=>'[a'+i+']').join('')+'amix=inputs='+sources.length+':duration=longest:normalize=0,volume='+(a.masterVolume??0.9)+',atrim=end_sample='+total+'[out]');
  await run([...args,'-filter_complex',filters.join(';'),'-map','[out]','-c:a','pcm_s16le','-ar',String(RATE),'-ac','2',stage],signal);
  if(fs.statSync(stage).size<total*4+44)throw Error('Prepared audio duration is incorrect.');
  try{fs.renameSync(stage,dest);}catch(err){if(!fs.existsSync(dest))throw err;}
  return {filename,lipSync};
 }finally{for(const file of [stage,bed])if(fs.existsSync(file))fs.unlinkSync(file);}
}

