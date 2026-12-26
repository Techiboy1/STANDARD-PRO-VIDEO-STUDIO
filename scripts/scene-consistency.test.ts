import test from 'node:test';import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import * as contract from '../studio/scene-contract';
import * as meta from './project-metadata';
import {makeGuidedConfig,parseVideoSettings} from '../studio/project-settings';
import {renderProjectFrame,buildTimelineSpans} from '../studio/engine';
import type {ProjectConfig,SceneDefinition,StudioCanvasContext} from '../studio/types';
const cfg={...makeGuidedConfig('fixture',parseVideoSettings({title:'Fixture',fps:25})),width:640,height:360,durationSeconds:2} as ProjectConfig;
const draw=(color:string):SceneDefinition['render']=>({ctx,width,height})=>{ctx.globalAlpha=1;ctx.fillStyle=color;ctx.fillRect(0,0,width,height)};
const cut:SceneDefinition[]=[{id:'a',title:'A',duration:1,transitionIn:'cut',render:draw('#ff0000')},{id:'b',title:'B',duration:1,transitionIn:'cut',render:draw('#0000ff')}];
test('draft metadata reads only the real projectConfig, never comments or unrelated width',async()=>{
 const config='// Change to width:3840,height:2160\\n';
 const src='// Change to width:3840,height:2160\nconst unrelated={width:1280,height:720};\nexport const projectConfig='+JSON.stringify(cfg)+';\nexport const scenes=[];';
 const got=await meta.readStaticProjectConfig(src);assert.equal(got?.width,640);assert.equal(got?.height,360);assert.equal(got?.fps,25);
 assert.equal(await meta.readStaticProjectConfig('const n=640;export const projectConfig={...'+JSON.stringify(cfg)+',width:n}'),null,'dynamic data must not be guessed');
});
test('scene metadata preserves cuts and exact authored transition, rejects unsupported values',()=>{
 const s=contract.validateSceneMetadata(cut,cfg.durationSeconds);
 assert.equal(s[0].transitionIn,'cut');assert.equal(s[1].transitionIn,'cut');assert.equal(s[1].transitionDuration,0);
 const fade=contract.validateSceneMetadata([cut[0],{...cut[1],transitionIn:'crossfade',transitionDuration:.8}],2);assert.equal(fade[1].transitionDuration,.8);
 assert.throws(()=>contract.validateSceneMetadata([cut[0],{...cut[1],transitionIn:'made-up'}],2));
 assert.throws(()=>contract.validateSceneMetadata([cut[0],{...cut[1],transitionDuration:2,transitionIn:'crossfade'}],2));
 assert.throws(()=>contract.validateSceneMetadata([cut[0],{...cut[1],id:'a'}],2));
});
test('crossfade composites isolated rendered layers even when scene code resets alpha',()=>{
 const cv=createCanvas(640,360),ctx=cv.getContext('2d'),fade=[cut[0],{...cut[1],transitionIn:'crossfade' as const,transitionDuration:.8}];
 renderProjectFrame(ctx as unknown as StudioCanvasContext,{config:cfg,scenes:fade,subtitles:[]},1.4);
 const p=ctx.getImageData(200,100,1,1).data;assert(p[0]>95&&p[0]<160&&p[2]>95&&p[2]<160,JSON.stringify([...p]));
 renderProjectFrame(ctx as unknown as StudioCanvasContext,{config:cfg,scenes:cut,subtitles:[]},1);
 assert.deepEqual([...ctx.getImageData(200,100,1,1).data],[0,0,255,255]);
});
test('preview sample snaps to exact export frame clock and timeline does not round tiny scenes',()=>{
 assert.equal(contract.frameTime(.043,25,2).time,.04);
 assert.equal(contract.frameTime(2,25,2).time,1.96);
 assert.equal(buildTimelineSpans([{...cut[0],duration:.04},{...cut[1],duration:1.96}])[1].start,.04);
});
test('a declared required reference must exist before rendering',()=>{
 assert.throws(()=>contract.validateRequiredReferences([1],{references:[null]}),/Reference image #1/);
 contract.validateRequiredReferences([1],{references:[{width:30,height:30}]});
});
