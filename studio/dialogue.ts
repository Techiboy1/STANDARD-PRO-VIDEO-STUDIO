import type {SubtitleCue} from './types';
/** Find the speaking cue at the exact global timeline time, for character animation. */
export function activeDialogue(cues:readonly SubtitleCue[],time:number):SubtitleCue|undefined{
 return cues.find(c=>!!c.voice&&time>=c.start&&time<c.end);
}

