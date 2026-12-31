import test from 'node:test';
import assert from 'node:assert/strict';
import * as shot from '../studio/blender-shot';
import {atlasPixels} from '../studio/blender-clip';
test('cinematic original bird and technical cutaway presets have bounded selections',()=>{
 const bird=shot.validateBlenderShot(shot.BLENDER_SHOT_PRESETS.bird);
 assert.equal(bird.shape,'bird');
 assert.equal(bird.framing,'close');
 assert.equal(bird.action,'react');
 const machine=shot.validateBlenderShot(shot.BLENDER_SHOT_PRESETS.cutaway);
 assert.equal(machine.shape,'cutaway');assert.equal(machine.action,'flow');
 assert.deepEqual(shot.shotDimensions('720p','9:16'),[720,1280]);
 assert.deepEqual(shot.shotDimensions('480p','16:9'),[854,480]);
 assert.throws(()=>shot.validateBlenderShot({...bird,framing:'../../outside'}));
 assert.throws(()=>shot.validateBlenderShot({...bird,action:'flow'}));
 assert.throws(()=>shot.validateBlenderShot({...machine,action:'talk'}));
 assert.throws(()=>shot.validateBlenderShot({...bird,aspectRatio:'100:1'}));
 assert.throws(()=>shot.validateBlenderShot({...bird,depthOfField:'yes'}));
 assert.throws(()=>shot.validateBlenderShot({...bird,script:'import os'}));
});
test('clip preflight accepts larger disk-backed clips without changing frame dimensions',()=>{
 const base={...shot.BLENDER_SHOT_PRESETS.bird,mode:'clip' as const,resolution:'720p' as const,seconds:4 as const,fps:24 as const};
 const info=shot.blenderShotBudget(shot.validateBlenderShot(base));
 assert.equal(info.frames,96);assert.equal(info.pixels,atlasPixels(720,1280,96));assert.equal(info.fits,true);
 assert.equal(shot.blenderShotBudget(shot.validateBlenderShot({...base,resolution:'360p',seconds:1})).fits,true);
});

test('talking Blender shots require an actual valid local dialogue cue',()=>{
 const bird={...shot.BLENDER_SHOT_PRESETS.bird,mode:'clip' as const,seconds:4 as const,action:'talk' as const};
 assert.throws(()=>shot.validateBlenderShot(bird));
 const good=shot.validateBlenderShot({...bird,speech:{speaker:'Bird',text:'Hello!',voice:'female-en',language:'en-GB',start:.15,end:3.8,emotion:'happy'}});
 assert.equal(good.speech?.speaker,'Bird');
 for(const speech of [{speaker:'Bird',text:'Hello!',voice:'fake',language:'en-US',start:0,end:3},{speaker:'Bird',text:'Hello!',voice:'female-en',language:'en-US',start:0,end:5},{speaker:'Bird',text:'Hi',voice:'female-en',language:'en-US',start:0,end:3,file:'../../bad'}])assert.throws(()=>shot.validateBlenderShot({...bird,speech}));
});
test('render ETA counts only completed frames and has no invented first-frame estimate',()=>{
 assert.deepEqual(shot.blenderProgressEstimate(0,24,30),{completed:0,total:24,elapsedSeconds:30,etaSeconds:null});
 assert.deepEqual(shot.blenderProgressEstimate(9,24,270),{completed:9,total:24,elapsedSeconds:270,etaSeconds:450});
 assert.deepEqual(shot.blenderProgressEstimate(24,24,600),{completed:24,total:24,elapsedSeconds:600,etaSeconds:0});
});
test('generic Blender scenes accept safe authored geometry, material, timed camera/object keys, lights',()=>{
 const scene={objects:[{id:'box',kind:'box',position:[0,0,1],scale:[1,1,1],color:'#124456',metallic:.7,roughness:.3,keys:[{at:0,position:[0,0,1]},{at:1,position:[1,0,1],rotation:[0,0,90]}]}],camera:[{at:0,position:[4,-6,3],target:[0,0,1],lens:50},{at:1,position:[2,-5,2],target:[0,0,1],lens:60}],lights:[{position:[-3,-4,6],target:[0,0,1],power:700,color:'#fff4df',size:3}]};
 const base={...shot.BLENDER_SHOT_PRESETS.product,shape:'scene' as const,mode:'clip' as const,seconds:1 as const,scene};
 assert.equal(shot.validateBlenderShot(base).scene?.objects[0].id,'box');
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[{...scene.objects[0],kind:'../../exe'}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[{...scene.objects[0],keys:[{at:2,position:[0,0,1]}]}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[{...scene.objects[0],position:[Infinity,0,0]}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[{...scene.objects[0],file:'outside.obj'}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:Array.from({length:97},(_,i)=>({...scene.objects[0],id:'box'+i}))}}));
});
test('custom models support safe mesh geometry, parented joints, and authored facial shape keys',()=>{
 const group={id:'head',kind:'group',position:[0,0,1],scale:[1,1,1],color:'#ffffff'};
 const mesh={id:'mouth',parent:'head',kind:'mesh',position:[0,0,0],scale:[1,1,1],color:'#ee9988',mesh:{vertices:[[0,0,0],[1,0,0],[0,1,0]],faces:[[0,1,2]],smooth:true,morphs:[{name:'smile',vertices:[[0,0,0],[1,0,0],[0,1,.15]],keys:[{at:0,value:0},{at:1,value:1}]}]}};
 const scene={objects:[group,mesh],camera:[{at:0,position:[4,-6,3],target:[0,0,1],lens:50}]};
 const base={...shot.BLENDER_SHOT_PRESETS.custom,scene,seconds:1 as const};
 assert.equal(shot.validateBlenderShot(base).scene?.objects[1].parent,'head');
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[{...group,parent:'mouth'},mesh]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[group,{...mesh,parent:'missing'}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[group,{...mesh,mesh:{...mesh.mesh,faces:[[0,1,99]]}}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,objects:[group,{...mesh,mesh:{...mesh.mesh,morphs:[{...mesh.mesh.morphs[0],vertices:[[0,0,0]]}]}}]}}));
});
test('arbitrary custom talking character requires a real named morph binding and dialogue',()=>{
 const scene={objects:[{id:'mouth',kind:'mesh',position:[0,0,1],scale:[1,1,1],color:'#ee9988',mesh:{vertices:[[0,0,0],[1,0,0],[0,1,0]],faces:[[0,1,2]],morphs:[{name:'open',vertices:[[0,0,0],[1,0,0],[0,1,.15]],keys:[{at:0,value:0}]}]}}],camera:[{at:0,position:[4,-6,3],target:[0,0,1],lens:50}],speechRig:[{objectId:'mouth',morph:'open',pose:'any'}]};
 const base={...shot.BLENDER_SHOT_PRESETS.custom,scene,mode:'clip' as const,seconds:1 as const,action:'talk' as const,speech:{speaker:'Host',text:'Hi!',voice:'female-en',language:'en-GB',start:.05,end:.98}};
 assert.equal(shot.validateBlenderShot(base).scene?.speechRig?.[0].objectId,'mouth');
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,speechRig:[{objectId:'mouth',morph:'missing',pose:'any'}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,speechRig:[]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,speech:undefined}));
});
test('custom surface textures and lens focus are bounded real scene data',()=>{
 const scene=structuredClone(shot.BLENDER_SHOT_PRESETS.custom.scene!);
 const sample={...scene.objects[0],texture:'brushed-metal',textureScale:12};
 const base={...shot.BLENDER_SHOT_PRESETS.custom,scene:{...scene,objects:[sample],camera:[{...scene.camera[0],focusDistance:5,fStop:2.8}]}};
 const validated=shot.validateBlenderShot(base);
 assert.equal(validated.scene?.objects[0].texture,'brushed-metal');
 assert.equal(validated.scene?.camera[0].fStop,2.8);
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...base.scene,objects:[{...sample,texture:'file://abc'}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...base.scene,objects:[{...sample,textureScale:999}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...base.scene,camera:[{...base.scene.camera[0],fStop:0}]}}));
});
test('custom expression bindings use only existing morphs and safe internal skill channels',()=>{
 const model={id:'face',kind:'mesh',position:[0,0,1],scale:[1,1,1],color:'#ffffff',mesh:{vertices:[[0,0,0],[1,0,0],[0,1,0]],faces:[[0,1,2]],morphs:[{name:'blink',vertices:[[0,0,0],[1,0,0],[0,.1,0]],keys:[{at:0,value:0}]}]}};
 const scene={objects:[model],camera:[{at:0,position:[0,-5,2],target:[0,0,1],lens:52}],expressionRig:[{objectId:'face',morph:'blink',channel:'blink',weight:1}]};
 const base={...shot.BLENDER_SHOT_PRESETS.custom,scene};
 assert.equal(shot.validateBlenderShot(base).scene?.expressionRig?.[0].channel,'blink');
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,expressionRig:[{objectId:'face',morph:'blink',channel:'untrusted',weight:1}]}}));
 assert.throws(()=>shot.validateBlenderShot({...base,scene:{...scene,expressionRig:[{objectId:'face',morph:'missing',channel:'blink',weight:1}]}}));
});

test('Blender preset, library and professional cast accept bounded sweep, crane and pullback motions',()=>{
 for(const preset of [shot.BLENDER_SHOT_PRESETS.robot,shot.BLENDER_SHOT_PRESETS.character,shot.BLENDER_SHOT_PRESETS.cast]){
  for(const motion of ['sweep','crane','pullback'])assert.equal(shot.validateBlenderShot({...preset,mode:'clip',motion}).motion,motion);
  assert.throws(()=>shot.validateBlenderShot({...preset,motion:'arbitrary-script'}));
 }
 assert.throws(()=>shot.validateBlenderShot({...shot.BLENDER_SHOT_PRESETS.custom,motion:'crane'}),/camera keys/i);
});