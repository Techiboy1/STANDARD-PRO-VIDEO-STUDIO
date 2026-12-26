import fs from 'node:fs';import {generateSpeech} from './speech';import {prepareProjectAudio} from './project-audio';import {ASSETS_DIR,resolveSafePath} from './project-loader';import {validateVoiceLab,buildVoiceLabTimeline} from '../studio/voice-lab';import type {ProjectConfig,SubtitleCue} from '../studio/types';
function actualVoiceDuration(filename:string){
 if(!/^speech-[0-9a-f]{64}\.wav$/.test(filename))throw Error('Invalid local voice sample.');
 const file=resolveSafePath(ASSETS_DIR,'audio',filename),stat=fs.statSync(file),handle=fs.openSync(file,'r');
 try{const h=Buffer.alloc(44);if(fs.readSync(handle,h,0,44,0)!==44||h.toString('ascii',0,4)!=='RIFF'||h.toString('ascii',8,12)!=='WAVE'||h.toString('ascii',36,40)!=='data'||h.readUInt16LE(22)!==1||h.readUInt32LE(24)!==24000||h.readUInt16LE(34)!==16||h.readUInt32LE(40)+44!==stat.size)throw Error('Invalid voice sample format.');const duration=h.readUInt32LE(40)/48000;if(duration<=0||duration>30)throw Error('Shorten this voice line.');return duration;}finally{fs.closeSync(handle);}
}
export async function auditionVoiceLab(input:unknown,signal:AbortSignal){
 const req=validateVoiceLab(input),measurements:number[]=[];
 for(const l of req.lines){
  if(signal.aborted)throw Error('Voice Studio cancelled.');
  const cue:SubtitleCue={start:0,end:30,speaker:l.speaker,text:l.caption,spokenText:l.spokenText,voice:l.voice,language:l.language,pitch:l.pitch,rate:l.rate,emotion:l.emotion};
  const filename=await generateSpeech(30,[cue],signal,true);if(!filename)throw Error('No audition voice generated.');measurements.push(actualVoiceDuration(filename));
 }
 const timeline=buildVoiceLabTimeline(req.lines,measurements);
 const config:ProjectConfig={id:'voice-studio-audition',title:'Voice Studio audition',description:'Local measured dialogue preview',category:'2D',width:640,height:360,aspectRatio:'16:9',fps:24,durationSeconds:timeline.duration,backgroundColor:'#101215',palette:{primary:'#14b8a6',secondary:'#5eead4',accent:'#f59e0b',surface:'#1c2025',text:'#ffffff',muted:'#aab5bf'},audio:{musicMood:'none',musicVolume:0,voiceoverVolume:1,masterVolume:.9,voiceEnhance:req.enhance?'clear':'none'},sfx:[],subtitles:{enabled:true}};
 const {filename,lipSync}=await prepareProjectAudio(config,timeline.cues,signal);if(!filename)throw Error('Could not create Voice Studio preview.');
 return {...timeline,measurements,enhance:req.enhance,filename,alignment:lipSync?.alignment??null};
}

