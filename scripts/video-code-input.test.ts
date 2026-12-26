import test from 'node:test';import assert from 'node:assert/strict';import {normalizeVideoCode} from './video-code-input';import {activeDialogue} from '../studio/dialogue';
const base={'project.config.ts':'export const projectConfig={id:"old"}','scenes.ts':'export const scenes=[]','subtitles.ts':'export const subtitles=[]'};
test('one TypeScript file can specify visuals, configuration and speech without changing folder identity',()=>{
 const source='export const projectConfig={id:"ai-name",width:3840,height:2160,durationSeconds:60}; export const scenes=[]; export const subtitles=[{start:0,end:4,text:"Hello",voice:"male-en"}];';
 const result=normalizeVideoCode({...base,'scenes.ts':source},'real-project');
 assert.equal(result['scenes.ts'],source);
 assert(result['project.config.ts'].includes('real-project')&&result['project.config.ts'].includes('./scenes.ts'));
 assert(result['subtitles.ts'].includes('./scenes.ts'));
});
test('scene-only and full bundle inputs remain compatible, malformed complete code is rejected',()=>{
 assert.deepEqual(normalizeVideoCode(base,'real-project'),base);
 assert.throws(()=>normalizeVideoCode({...base,'scenes.ts':'export const projectConfig={id:"oops"};'},'real-project'));
 const bundle={...base,'scenes.ts':'export const scenes=[1];'};assert.deepEqual(normalizeVideoCode({...base,'scenes.ts':JSON.stringify(bundle)},'real-project'),bundle);
});
test('active dialogue selects exact voiced speaker at each timeline time',()=>{
 const cues=[{start:0,end:3,text:'A',speaker:'Ali',voice:'male-en' as const},{start:3,end:6,text:'B',speaker:'Sara',voice:'female-en' as const},{start:6,end:7,text:'Caption only'}];
 assert.equal(activeDialogue(cues,0)?.speaker,'Ali');assert.equal(activeDialogue(cues,3)?.speaker,'Sara');assert.equal(activeDialogue(cues,6),undefined);
});

