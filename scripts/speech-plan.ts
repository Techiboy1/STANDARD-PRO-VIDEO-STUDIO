import {z} from 'zod';
import {DIALOGUE_EMOTIONS,emotionProsody} from '../studio/emotion';
import {VOICES,MAX_DURATION,LANGUAGE_PATTERN,resolveVoice} from '../studio/voice-settings';
const cueSchema=z.object({start:z.number().finite().min(0),end:z.number().finite().positive(),text:z.string().min(1).max(300),speaker:z.string().max(100).optional(),spokenText:z.string().min(1).max(500).optional(),voice:z.enum(VOICES).optional(),emotion:z.enum(DIALOGUE_EMOTIONS).optional(),language:z.string().regex(LANGUAGE_PATTERN).optional(),pitch:z.number().finite().min(0.75).max(1.5).optional(),rate:z.number().finite().min(0.8).max(1.25).optional()});
export function speechPlan(duration:unknown,raw:unknown){
 const length=z.number().finite().min(1).max(MAX_DURATION).parse(duration);
 const values=z.array(cueSchema).max(5000).parse(raw);
 const cues=values.filter(v=>v.voice!==undefined).map(v=>({start:v.start,end:v.end,speaker:v.speaker,text:v.spokenText??v.text,...resolveVoice(v.voice!,v.spokenText??v.text,v.language),emotion:v.emotion,pitch:v.pitch??emotionProsody(v.emotion)?.pitch,rate:v.rate??emotionProsody(v.emotion)?.rate})).sort((a,b)=>a.start-b.start);
 if(cues.length>2500||cues.reduce((n,c)=>n+c.text.length,0)>150000)throw new Error('Too many dialogue lines. Split the video into parts.');
 const speakers=new Map<string,string>();
 let priorEnd=0;
 for(const cue of cues){
  if(cue.start<priorEnd||cue.end>length||cue.end-cue.start<0.25)throw new Error('Dialogue slots must not overlap and must fit inside the video (minimum 0.25 seconds).');
  if(cue.voice.startsWith('urdu')&&!/[\u0600-\u06ff]/.test(cue.text))throw new Error('For Urdu narration, provide spokenText in Urdu script; captions may be Roman Urdu.');
  if(cue.speaker){const identity=cue.language+'|'+cue.gender+'|'+cue.cartoon;const previous=speakers.get(cue.speaker);if(previous&&previous!==identity)throw Error('Speaker '+cue.speaker+' changes voice or accent between lines. Use distinct speaker names for different voices.');speakers.set(cue.speaker,identity);}
  priorEnd=cue.end;
 }
 return {duration:length,cues};
}
