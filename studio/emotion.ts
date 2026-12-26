export const DIALOGUE_EMOTIONS=['neutral','happy','sad','angry','surprised','curious'] as const;
export type DialogueEmotion=typeof DIALOGUE_EMOTIONS[number];
export const EMOTION_PROSODY:Record<DialogueEmotion,{pitch:number;rate:number}>={neutral:{pitch:1,rate:1},happy:{pitch:1.08,rate:1.06},sad:{pitch:.92,rate:.86},angry:{pitch:1.04,rate:1.12},surprised:{pitch:1.18,rate:1.1},curious:{pitch:1.04,rate:.94}};
export function emotionProsody(emotion?:DialogueEmotion){return emotion&&emotion!=='neutral'?EMOTION_PROSODY[emotion]:undefined;}
export function expressionForSpeaker(cues:readonly {start:number;end:number;speaker?:string;emotion?:DialogueEmotion}[],time:number,speaker:string,fallback:DialogueEmotion='neutral'):DialogueEmotion{
 return cues.find(c=>c.speaker===speaker&&time>=c.start&&time<c.end&&c.emotion)?.emotion??fallback;
}
