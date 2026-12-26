import assert from 'node:assert/strict';
import { test } from 'node:test';
import { speechPlan } from './speech-plan';
test('only voiced cues are planned, with separate display and spoken text',()=>{
 const result=speechPlan(10,[{start:0,end:3,text:'Roman Urdu',spokenText:'اردو',voice:'urdu-male'},{start:4,end:7,text:'Hello',voice:'female-en'},{start:7,end:8,text:'caption'}]);
 assert.equal(result.cues.length,2);assert.equal(result.cues[0].text,'اردو');assert.equal(result.cues[1].voice,'female-en');
});
test('reject overlap, unknown voices, and cues outside timeline',()=>{
 for(const cues of [[{start:1,end:4,text:'A',voice:'male-en'},{start:3,end:5,text:'B',voice:'female-en'}],[{start:0,end:3,text:'A',voice:'evil'}],[{start:1,end:11,text:'A',voice:'male-en'}]])assert.throws(()=>speechPlan(10,cues));
});
test('code may customize local voice pitch and rate for character voices',()=>{
 const plan=speechPlan(60,[{start:0,end:4,text:'Hello',voice:'male-en',pitch:0.85,rate:1.1}]);
 assert.equal(plan.cues[0].pitch,0.85);assert.equal(plan.cues[0].rate,1.1);
 assert.throws(()=>speechPlan(60,[{start:0,end:4,text:'Hi',voice:'male-en',pitch:9}]));
});
test('long code-defined duration is four hours, with a bounded upper limit',()=>{
 assert.equal(speechPlan(14400,[]).duration,14400);
 assert.throws(()=>speechPlan(14401,[]));
});
