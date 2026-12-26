import test from 'node:test';
import assert from 'node:assert/strict';
import * as modes from '../studio/performance';
import * as render from './render-settings';
import * as shots from '../studio/blender-shot';
test('preview budget changes pixels without touching original video settings',()=>{
 assert.deepEqual(modes.previewSize(3840,2160,'eco'),{width:640,height:360});
 assert.deepEqual(modes.previewSize(3840,2160,'balanced'),{width:960,height:540});
 assert.deepEqual(modes.previewSize(2160,3840,'detail'),{width:720,height:1280});
 assert.equal(modes.previewRate('eco',60),15);
 assert.equal(modes.previewRate('balanced',25),25);
 assert.throws(()=>modes.parsePerformanceMode('unknown'));
});
test('8GB-friendly encoder has bounded CPU threads regardless of output quality',()=>{
 assert.deepEqual(render.encodingArgs('high','h264','eco').slice(-2),['-threads','2']);
 assert.deepEqual(render.encodingArgs('high','h264','balanced').slice(-2),['-threads','4']);
 assert(render.encodingArgs('high','hevc','eco').includes('pools=1:frame-threads=1'));
 assert(render.encodingArgs('high','h264','eco').includes('18'));
});
test('Blender shot code is data only, bounded and rejects path or executable options',()=>{
 const good=shots.validateBlenderShot({...shots.BLENDER_SHOT_PRESETS.product});
 assert.equal(good.resolution,'720p');
 assert.equal(good.shape,'sphere');
 for(const bad of [{...good,script:'print(1)'},{...good,shape:'../../x'},{...good,resolution:'8192p'},{...good,seconds:999},{...good,mode:'clip',resolution:'4k'},{...good,color:'javascript:alert(1)'}])assert.throws(()=>shots.validateBlenderShot(bad));
 assert.deepEqual(shots.shotDimensions('720p'),[1280,720]);
});
