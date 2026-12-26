import test from 'node:test';import assert from 'node:assert/strict';
import {makeDemoProject,parseDemoCode,visibleDemoProjects,previewDimensions} from '../demo/model';
test('demo starter has complete code-defined scene settings and chosen FPS',()=>{
 const p=makeDemoProject('Sample',24,'demo-sample');assert.equal(p.status,'draft');assert(p.code.includes('projectConfig')&&p.code.includes('subtitles'));assert(/"fps":\s*24/.test(p.code));
});
test('demo separates unfinished code from saved previews, never represents exports',()=>{
 const a=makeDemoProject('A',24,'demo-a');const b={...a,id:'demo-b',status:'previewed' as const};
 assert.deepEqual(visibleDemoProjects([a,b],'new').map(p=>p.id),['demo-a']);
 assert.deepEqual(visibleDemoProjects([a,b],'saved').map(p=>p.id),['demo-b']);
});
test('complete TypeScript and 3-file bundle accepted, bounded preview dimensions without changing video resolution',()=>{
 assert.equal(parseDemoCode('export const scenes=[]')['scenes.ts'],'export const scenes=[]');
 const bundle={'project.config.ts':'export const projectConfig={}','scenes.ts':'export const scenes=[]','subtitles.ts':'export const subtitles=[]'};
 assert.deepEqual(parseDemoCode(JSON.stringify(bundle)),bundle);
 assert.throws(()=>parseDemoCode('{"bad":1}'));
 assert.deepEqual(previewDimensions(3840,2160),{width:960,height:540});
 assert.deepEqual(previewDimensions(2160,3840),{width:540,height:960});
});

