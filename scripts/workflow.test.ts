import test from 'node:test';
import assert from 'node:assert/strict';
import { videoDimensions, parseVideoSettings, makeGuidedConfig } from '../studio/project-settings';
test('quality and ratio use real pixel resolution',()=>{
  assert.deepEqual(videoDimensions('HD','16:9'),{width:1280,height:720});
  assert.deepEqual(videoDimensions('4K','9:16'),{width:2160,height:3840});
  assert.deepEqual(videoDimensions('Full HD','4:5'),{width:1536,height:1920});
});
test('reject unknown quality and actual 3D label',()=>{
 const base={title:'Demo',style:'2D',quality:'4K',ratio:'16:9',duration:10,fps:24};
 assert.throws(()=>parseVideoSettings({...base,style:'3D'}));
 assert.throws(()=>parseVideoSettings({...base,quality:'8K'}));
 const settings=parseVideoSettings(base);
 const cfg=makeGuidedConfig('demo',settings);
 assert.equal(cfg.width,3840);assert.equal(cfg.height,2160);assert.equal(cfg.audio.musicMood,'none');
 assert.equal(cfg.sfx.length,0);
});
