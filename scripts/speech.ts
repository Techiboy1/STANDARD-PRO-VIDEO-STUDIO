import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {ASSETS_DIR,ROOT_DIR,resolveSafePath} from './project-loader';
import {speechPlan} from './speech-plan';
const pending=new Map<string,Promise<string>>();
export async function generateSpeech(duration:unknown,cues:unknown,signal?:AbortSignal,natural=false):Promise<string|null>{
 const base=speechPlan(duration,cues);if(natural&&base.cues.length!==1)throw Error('Natural audition requires one dialogue line.');const plan={...base,...(natural?{natural:true}:{})};
 if(!plan.cues.length)return null;
 const manifest=resolveSafePath(ROOT_DIR,'voice-runtime','aligned-models','alignment-manifest.json');
 const packId=fs.existsSync(manifest)?crypto.createHash('sha256').update(fs.readFileSync(manifest)).digest('hex'):'acoustic-fallback';
 const hash=crypto.createHash('sha256').update((natural?'speech-natural-v3\n':'speech-v6\n')+packId+'\n'+JSON.stringify(plan)).digest('hex');
 const name='speech-'+hash+'.wav';
 const dir=resolveSafePath(ASSETS_DIR,'audio');
 const target=resolveSafePath(dir,name),poseTarget=resolveSafePath(dir,'.'+name+'.vis'),commitLock=resolveSafePath(dir,'.'+name+'.lock');
 if(fs.existsSync(target)&&fs.statSync(target).size>=44)return name;
 if(pending.has(name))return pending.get(name)!;
 if(pending.size)throw new Error('Another voiceover is being made. Try again after it finishes.');
 const task=(async()=>{
  const stage=resolveSafePath(dir,'.stage-'+crypto.randomUUID()+'.wav'),poseStage=stage+'.vis';
  try{
   await new Promise<void>((resolve,reject)=>{
    if(signal?.aborted){reject(new Error('Voice generation cancelled.'));return;}
    const bundledPython=resolveSafePath(ROOT_DIR,'voice-runtime','python','python.exe');
    const configFile=resolveSafePath(ROOT_DIR,'voice-runtime','python-path.txt');
    const configured=fs.existsSync(configFile)?fs.readFileSync(configFile,'utf8').trim():'';
    const localPython=configured&&path.isAbsolute(configured)&&path.basename(configured).toLowerCase()==='python.exe'?resolveSafePath(path.dirname(configured),path.basename(configured)):'';
    const interpreter=fs.existsSync(bundledPython)?bundledPython:localPython&&fs.existsSync(localPython)?localPython:'python';
    const child=spawn(interpreter,['-I',resolveSafePath(ROOT_DIR,'scripts','synthesize-speech.py'),stage],{cwd:ROOT_DIR,windowsHide:true,shell:false,stdio:['pipe','ignore','pipe']});
    let error='';
    const cancel=()=>child.kill();
    const timer=setTimeout(cancel,90*60_000);
    signal?.addEventListener('abort',cancel,{once:true});
    child.stderr.on('data',b=>error=(error+b.toString()).slice(-3000));
    child.stdin.on('error',()=>{});
    child.on('error',e=>reject(e));
    child.once('close',code=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);if(code===0)resolve();else reject(new Error(signal?.aborted?'Voice generation cancelled.':error.trim().split(/\r?\n/).filter(Boolean).slice(-3).join(' ')||'Local voice generation failed.'));});
    child.stdin.end(JSON.stringify(plan),'utf8');
   });
   if(!fs.existsSync(stage)||fs.statSync(stage).size<44)throw new Error('Voice generation did not produce audio.');
   if(!natural){if(!fs.existsSync(poseStage))throw Error('Voice generation did not produce timing data.');const expected=Math.ceil(Math.round(base.duration*24000)/480),p=fs.readFileSync(poseStage);if(p.length!==expected+12||p.toString('ascii',0,8)!=='SPVSALN1'||p.readUInt32LE(8)!==expected||p.subarray(12).some(v=>v>4&&v!==255))throw Error('Invalid generated viseme timing.');}
   // Pair publication is serialized across the preview backend and export worker.
   let lock:number|undefined;
   for(let attempt=0;attempt<100;attempt++){
    if(signal?.aborted)throw Error('Voice generation cancelled.');
    try{lock=fs.openSync(commitLock,'wx');break;}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;if(fs.existsSync(target)&&fs.statSync(target).size>=44&&(natural||fs.existsSync(poseTarget)))return name;await new Promise(r=>setTimeout(r,100));}
   }
   if(lock===undefined)throw Error('Voice cache publication is busy; retry after the other render finishes.');
   try{
    if(!fs.existsSync(target)){
     if(!natural){if(fs.existsSync(poseTarget))fs.unlinkSync(poseTarget);fs.renameSync(poseStage,poseTarget);}
     fs.renameSync(stage,target);
    }
   }finally{fs.closeSync(lock);fs.unlinkSync(commitLock);}
   return name;
  }finally{for(const f of [stage,poseStage])if(fs.existsSync(f))fs.unlinkSync(f);}
 })();
 pending.set(name,task);
 try{return await task;}finally{pending.delete(name);}
}

// Generated narration is standard 24kHz mono PCM WAV. Read bounded chunks, not a four-hour WAV into RAM.
import {classifyMouthFrame,applyAlignedMouthPose,LIP_SYNC_FPS,type LipSyncTrack} from '../studio/lip-sync';
const lipCache=new Map<string,{key:string;track:LipSyncTrack}>();
export async function readSpeechLipSync(filename:string,signal?:AbortSignal):Promise<LipSyncTrack>{
 if(!/^speech-[a-f0-9]{64}\.wav$/.test(filename))throw Error('Invalid generated speech filename.');
 const file=resolveSafePath(ASSETS_DIR,'audio',filename),side=resolveSafePath(ASSETS_DIR,'audio','.'+filename+'.vis'),handle=await fs.promises.open(file,'r');
 try{
  const stat=await handle.stat(),sideStat=fs.existsSync(side)?fs.statSync(side):null,key=stat.size+':'+stat.mtimeMs+':'+(sideStat?sideStat.size+':'+sideStat.mtimeMs:'none');
  const cached=lipCache.get(filename);if(cached?.key===key)return cached.track;
  const h=Buffer.alloc(44),header=await handle.read(h,0,44,0);
  if(header.bytesRead!==44||h.toString('ascii',0,4)!=='RIFF'||h.toString('ascii',8,16)!=='WAVEfmt '||h.readUInt32LE(16)!==16||h.readUInt16LE(20)!==1||h.readUInt16LE(22)!==1||h.readUInt32LE(24)!==24000||h.readUInt16LE(34)!==16||h.toString('ascii',36,40)!=='data')throw Error('Invalid generated speech WAV.');
  const bytes=h.readUInt32LE(40),hop=480,frameBytes=hop*2;
  if(bytes%2||bytes>14400*48000||bytes+44!==stat.size)throw Error('Invalid generated speech WAV length.');
  const frames=new Uint8Array(Math.ceil(bytes/frameBytes)),chunk=Buffer.alloc(frameBytes*200),samples=new Int16Array(hop);
  let poses:Buffer|undefined;if(sideStat){if(sideStat.size!==frames.length+12)throw Error('Generated speech timing length mismatch.');const raw=fs.readFileSync(side);if(raw.toString('ascii',0,8)!=='SPVSALN1'||raw.readUInt32LE(8)!==frames.length||raw.subarray(12).some(v=>v>4&&v!==255))throw Error('Invalid generated speech timing.');poses=raw.subarray(12);}
  let offset=0,index=0,alignedFrames=0,fallbackFrames=0;
  while(offset<bytes){
   if(signal?.aborted)throw Error('Speech timing cancelled.');
   const count=Math.min(chunk.length,bytes-offset);let read=0;
   while(read<count){const result=await handle.read(chunk,read,count-read,44+offset+read);if(!result.bytesRead)throw Error('Truncated generated speech.');read+=result.bytesRead;}
   for(let j=0;j<count;j+=frameBytes){samples.fill(0);for(let k=0;k<Math.min(hop,(count-j)/2);k++)samples[k]=chunk.readInt16LE(j+k*2);const acoustic=classifyMouthFrame(samples),pose=poses?.[index]??255;if(acoustic){if(pose===255)fallbackFrames++;else alignedFrames++;}frames[index++]=applyAlignedMouthPose(acoustic,pose);}
   offset+=count;
  }
  const track:LipSyncTrack={fps:LIP_SYNC_FPS,frames,alignment:{mode:alignedFrames?(fallbackFrames?'hybrid':'phoneme'):'acoustic',alignedFrames,fallbackFrames}};lipCache.set(filename,{key,track});while(lipCache.size>2)lipCache.delete(lipCache.keys().next().value!);
  return track;
 }finally{await handle.close();}
}


