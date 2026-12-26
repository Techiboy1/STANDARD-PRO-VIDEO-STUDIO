import {VOICES,resolveVoice,type VoiceId} from './voice-settings';
import {DIALOGUE_EMOTIONS,type DialogueEmotion} from './emotion';
import type {SubtitleCue} from './types';
export const VOICE_LANGUAGES=['ur-PK','en-US','en-GB'] as const;
export const VOICE_STYLES={natural:{pitch:1,rate:1},warm:{pitch:.96,rate:.9},energetic:{pitch:1.1,rate:1.12},deep:{pitch:.83,rate:.92},cartoon:{pitch:1.28,rate:1.06}} as const;
export type VoiceLabLine={speaker:string;caption:string;spokenText:string;language:typeof VOICE_LANGUAGES[number];voice:VoiceId;pitch:number;rate:number;pause:number;emotion?:DialogueEmotion};
export type VoiceLabRequest={lines:VoiceLabLine[];enhance:boolean};
export function validateVoiceLab(raw:unknown):VoiceLabRequest{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Enter one or more dialogue lines.');
 const r=raw as VoiceLabRequest;if(typeof r.enhance!=='boolean'||!Array.isArray(r.lines)||r.lines.length<1||r.lines.length>8)throw Error('Voice Studio supports 1 to 8 lines per audition.');
 const identities=new Map<string,string>();
 const lines=r.lines.map((l,i)=>{
  if(!l||typeof l!=='object'||typeof l.speaker!=='string'||!l.speaker.trim()||l.speaker.length>60||typeof l.caption!=='string'||!l.caption.trim()||l.caption.length>300||typeof l.spokenText!=='string'||!l.spokenText.trim()||l.spokenText.length>300)throw Error('Line '+(i+1)+': speaker, caption and spoken text are required (up to 300 characters).');
  if(l.emotion!==undefined&&!DIALOGUE_EMOTIONS.includes(l.emotion))throw Error('Unsupported dialogue emotion.');
  if(!VOICE_LANGUAGES.includes(l.language)||!VOICES.includes(l.voice)||!Number.isFinite(l.pitch)||l.pitch<.75||l.pitch>1.5||!Number.isFinite(l.rate)||l.rate<.8||l.rate>1.25||!Number.isFinite(l.pause)||l.pause<0||l.pause>3)throw Error('Line '+(i+1)+': choose supported voice, pitch, speed and pause.');
  const target=resolveVoice(l.voice,l.spokenText,l.language),speaker=l.speaker.trim(),identity=target.language+'|'+target.gender+'|'+target.cartoon;
  if(identities.has(speaker)&&identities.get(speaker)!==identity)throw Error('Speaker '+speaker+' must keep the same voice and accent. Use a different speaker name for another actor.');
  identities.set(speaker,identity);
  return {speaker,caption:l.caption.trim(),spokenText:l.spokenText.trim(),language:l.language,voice:l.voice,pitch:l.pitch,rate:l.rate,pause:l.pause,emotion:l.emotion};
 });
 return {lines,enhance:r.enhance};
}
export function buildVoiceLabTimeline(lines:VoiceLabLine[],measured:number[]){
 if(lines.length!==measured.length||!lines.length||measured.some(n=>!Number.isFinite(n)||n<=0||n>30))throw Error('Voice measurements are missing or too long; shorten the line.');
 const round=(x:number)=>Math.max(0,Math.ceil((x-1e-9)*100)/100);
 let time=0;const cues:SubtitleCue[]=lines.map((l,i)=>{const start=round(time),end=round(start+measured[i]+.35);time=round(end+l.pause);return {start,end,speaker:l.speaker,text:l.caption,spokenText:l.spokenText,voice:l.voice,language:l.language,pitch:l.pitch,rate:l.rate,emotion:l.emotion}});
 return {cues,duration:Math.max(1,round(time))};
}
export function voiceClarityFilter(mode:unknown){if(mode===undefined||mode==='none')return '';if(mode!=='clear')throw Error('Unsupported voice enhancement.');return 'highpass=f=75,equalizer=f=2800:t=q:w=1.2:g=2,acompressor=threshold=0.12:ratio=2.5:attack=10:release=100:makeup=1.2';}
export function voiceCoderInstructions(result:{cues:SubtitleCue[];duration:number;enhance:boolean}){
 return 'STANDARD PRO VIDEO STUDIO - MEASURED VOICE INSTRUCTIONS\nUse these dialogue cues exactly. Keep speaker names consistent with the actors and mouthForSpeaker(speaker) plus emotionForSpeaker(speaker) on the speaker character. The dialogue sequence needs at least '+result.duration+' seconds (add any story scenes without making these slots shorter). Copy these into export const subtitles. Keep spokenText as supplied; text is the caption. '+(result.enhance?"Set projectConfig.audio.voiceEnhance:'clear' for gentle voice clarity.":"Keep projectConfig.audio.voiceEnhance:'none'.")+' Do not invent different voice IDs or overlap dialogue. Ask for my visual story if missing, then return one complete TypeScript Studio code.\nexport const subtitles = '+JSON.stringify(result.cues,null,2)+';\n';
}
