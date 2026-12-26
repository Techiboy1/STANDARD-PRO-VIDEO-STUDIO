import assert from 'node:assert/strict';
import {test} from 'node:test';
import {speechPlan} from './speech-plan';
import {subtitleCueSchema,sfxCueSchema} from '../studio/schema';
import {synthesizeProjectAudio} from '../studio/audio';
test('auto voice routes Urdu script and English to local engines, explicit accents are preserved',()=>{
 const plan=speechPlan(15,[{start:0,end:4,text:'Main theek hoon',spokenText:'\u0645\u06cc\u06ba \u0679\u06be\u06cc\u06a9 \u06c1\u0648\u06ba',voice:'auto'},{start:4,end:8,text:'Hello',voice:'female',language:'en-US'},{start:8,end:12,text:'Hello',voice:'male',language:'en-GB'}]);
 assert.equal(plan.cues[0].voice,'urdu-male'); assert.equal(plan.cues[0].language,'ur-PK');
 assert.equal(plan.cues[1].gender,'Female'); assert.equal(plan.cues[1].language,'en-US'); assert.equal(plan.cues[2].language,'en-GB');
 assert.equal(subtitleCueSchema.parse({start:0,end:3,text:'Hello',voice:'cartoon',language:'en-US'}).language,'en-US');
});
test('Urdu female routes separately and unsupported accents or Roman Urdu fail clearly',()=>{
 assert.throws(()=>speechPlan(5,[{start:0,end:3,text:'Salam',voice:'male',language:'ur-PK'}]),/Urdu script/i);
 const female=speechPlan(5,[{start:0,end:3,text:'hi',spokenText:'\u0645\u06cc\u06ba',voice:'female',language:'ur-PK'}]);
 assert.equal(female.cues[0].voice,'urdu-female');assert.equal(female.cues[0].gender,'Female');
 assert.throws(()=>speechPlan(5,[{start:0,end:3,text:'Bonjour',voice:'female',language:'fr-FR'}]),/built-in/i);
});
test('code-defined animal effects are deterministic, timed and non-silent',()=>{
 for(const kind of ['cat-meow','dog-bark','bird-chirp','lion-roar']){
 const cue=sfxCueSchema.parse({at:1,kind,volume:.7});
 const opts={musicMood:'none' as const,musicVolume:0,masterVolume:1};
 const a=synthesizeProjectAudio(3,opts,[cue],8000),b=synthesizeProjectAudio(3,opts,[cue],8000);
 assert.deepEqual(a.left,b.left);assert(a.left.slice(0,8000).every(n=>n===0));assert(a.left.slice(8000).some(n=>Math.abs(n)>.01));
 }
});

test('long procedural audio can be rendered in sample-exact bounded chunks',()=>{
 const opts={musicMood:'calm' as const,musicVolume:.4,masterVolume:1};
 const cues=[sfxCueSchema.parse({at:1.8,kind:'lion-roar',volume:.8}),sfxCueSchema.parse({at:2.5,kind:'chime'})];
 const full=synthesizeProjectAudio(5,opts,cues,8000);
 const seg=synthesizeProjectAudio(5,opts,cues,8000,{startSample:16000,endSample:32000});
 assert.equal(seg.left.length,16000);
 assert.deepEqual(seg.left,full.left.slice(16000,32000));
 assert.deepEqual(seg.right,full.right.slice(16000,32000));
 const long=synthesizeProjectAudio(14400,opts,[],8000,{startSample:100000000,endSample:100008000});
 assert.equal(long.left.length,8000);
});
