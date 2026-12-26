import test from 'node:test';
import assert from 'node:assert/strict';
import { videoDimensions, parseVideoSettings, makeGuidedConfig } from '../studio/project-settings';
test('quality and ratio use real pixel resolution',()=>{
  assert.deepEqual(videoDimensions('HD','16:9'),{width:1280,height:720});
  assert.deepEqual(videoDimensions('4K','9:16'),{width:2160,height:3840});
  assert.deepEqual(videoDimensions('Full HD','4:5'),{width:1536,height:1920});
});
test('accept native 3D and reject unknown quality and style',()=>{
 const base={title:'Demo',style:'2D',quality:'4K',ratio:'16:9',duration:10,fps:24};
 assert.equal(parseVideoSettings({...base,style:'3D'}).style,'3D');
 assert.throws(()=>parseVideoSettings({...base,style:'4D'}));
 assert.throws(()=>parseVideoSettings({...base,quality:'8K'}));
 const settings=parseVideoSettings(base);
 const cfg=makeGuidedConfig('demo',settings);
 assert.equal(cfg.width,3840);assert.equal(cfg.height,2160);assert.equal(cfg.audio.musicMood,'none');
 assert.equal(cfg.sfx.length,0);
});
test('long projects allow four hours and reject excess',()=>{
 const base={title:'Long',style:'2D',quality:'HD',ratio:'16:9',duration:14400,fps:24};
 assert.equal(parseVideoSettings(base).duration,14400);
 assert.throws(()=>parseVideoSettings({...base,duration:14401}));
});
