import test from 'node:test';import assert from 'node:assert/strict';
import {readCinematicSkillPlan,replaceCinematicSkillAssets,makeCinematicSkillAssets} from '../studio/cinematic-skill';
import {BLENDER_SHOT_PRESETS} from '../studio/blender-shot';
const shot={...BLENDER_SHOT_PRESETS.custom,mode:'clip' as const};
const source=(entries:unknown)=>'/* STUDIO_CINEMATIC_SHOTS_BEGIN\n'+JSON.stringify(entries)+'\nSTUDIO_CINEMATIC_SHOTS_END */\nconst creative = /* STUDIO_CINEMATIC_ASSETS_BEGIN */ {"clips":{},"requiredImages":[],"dialogue":[]} /* STUDIO_CINEMATIC_ASSETS_END */;\nexport const projectConfig={};export const scenes=[];';
test('single-file cinematic skill accepts only bounded, declarative shots and rejects script injection',()=>{
 const plan=readCinematicSkillPlan(source([{id:'open',start:0,shot}]));
 assert.equal(plan?.[0].shot.shape,'scene');
 assert.equal(readCinematicSkillPlan('export const scenes=[]'),null);
 assert.throws(()=>readCinematicSkillPlan(source([{id:'../bad',start:0,shot}])));
 assert.throws(()=>readCinematicSkillPlan(source([{id:'a',start:0,shot:{...shot,script:'x'}}])));
 assert.throws(()=>readCinematicSkillPlan(source([{id:'a',start:0,shot},{id:'a',start:1,shot}])));
 assert.throws(()=>readCinematicSkillPlan(source([{id:'a',start:0,shot:{...shot,mode:'still'}}])));
 assert.throws(()=>readCinematicSkillPlan(source([{id:'a',start:0,shot},{id:'b',start:.5,shot}])));
});
test('generated manifest and exact audio offsets are inserted into one normal Studio code file',()=>{
 const speaking={...BLENDER_SHOT_PRESETS.bird,mode:'clip',aspectRatio:'16:9',action:'talk',speech:{speaker:'Bird',text:'Hi!',voice:'female-en',language:'en-GB',start:0,end:1}};const plan=readCinematicSkillPlan(source([{id:'open',start:2,shot:speaking}]))!;
 const manifest={width:640,height:360,fps:24 as const,frameCount:24,columns:6,rows:10,pages:['shot-0123456789abcdef-0.png']};
 const data=makeCinematicSkillAssets(plan,[{id:'open',manifest,dialogue:{file:'speech-'+'a'.repeat(64)+'.wav',duration:1}}]);
 assert.equal(data.dialogue[0].start,2);assert.deepEqual(data.requiredImages,manifest.pages);
 const output=replaceCinematicSkillAssets(source(plan),data);
 assert(output.includes(manifest.pages[0]));assert.equal(readCinematicSkillPlan(output)?.[0].id,'open');
 assert.throws(()=>replaceCinematicSkillAssets('unrelated',data));
});


test('long cinematic code supports 48 sequential short shots, and rejects more',()=>{
 const p=Array.from({length:48},(_,i)=>({id:'shot'+i,start:i*4,shot:{...shot,seconds:4}}));
 assert.equal(readCinematicSkillPlan(source(p))?.length,48);
 assert.throws(()=>readCinematicSkillPlan(source([...p,{id:'end',start:192,shot}])),/48/);
});
