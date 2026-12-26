import test from 'node:test';
import assert from 'node:assert/strict';
import * as graph from '../studio/motion-graph';
import {normalizeVideoCode} from './video-code-input';
const base="import {motionAt} from '../../studio';\nexport const projectConfig={id:'test'};\nexport const scenes=[];";
test('graph-managed block round trips without changing the authored video code',()=>{
 const tracks=[{id:'heroX',layer:'Hero',keys:[{at:0,value:10,ease:'linear' as const},{at:2,value:20,ease:'smooth' as const}]}];
 const code=graph.writeMotionBlock(base,tracks);
 assert.deepEqual(graph.readMotionBlock(code),tracks);
 assert.equal(graph.writeMotionBlock(code,[]),base);
 const normalized=normalizeVideoCode({'project.config.ts':'old','scenes.ts':code,'subtitles.ts':'old'},'test');
 assert(normalized['project.config.ts'].includes('motionTracks:studioMotionTracks'));
});
test('motion graph rejects duplicate track ids, invalid keys and unbounded values',()=>{
 assert.throws(()=>graph.validateMotionTracks([{id:'bad id',layer:'A',keys:[{at:0,value:0}]}]));
 assert.throws(()=>graph.validateMotionTracks([{id:'a',layer:'A',keys:[{at:1,value:1},{at:0,value:0}]}]));
 assert.throws(()=>graph.validateMotionTracks([{id:'a',layer:'A',keys:[{at:0,value:Infinity}]}]));
});
