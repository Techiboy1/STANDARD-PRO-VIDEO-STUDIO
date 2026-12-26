import test from 'node:test';import assert from 'node:assert/strict';
import {classifyMouthFrame,applyAlignedMouthPose,mouthAt,decodeLipSync,resolveSpeakerMouth} from '../studio/lip-sync';
import {createCanvas} from '@napi-rs/canvas';
import {drawStylizedCharacter} from '../studio/characters';
import {renderProjectFrame} from '../studio/engine';
const cues=[{start:0,end:2,text:'Hello',speaker:'Ali',voice:'male-en' as const},{start:2,end:4,text:'Hi',speaker:'Sara',voice:'female-en' as const}];
test('acoustic track closes for digital silence and opens for audible speech-like signal',()=>{
 const samples=Int16Array.from({length:480},(_,i)=>Math.round(6500*Math.sin(2*Math.PI*650*i/24000)));
 assert.equal(classifyMouthFrame(new Int16Array(480)),0);
 const code=classifyMouthFrame(samples);assert(code>0);assert(mouthAt({fps:50,frames:Uint8Array.of(code,0)},0).open>0);
 assert.equal(mouthAt({fps:50,frames:Uint8Array.of(code,0)},.02).open,0);
});
test('actual timing closes mouth during padded pauses and never animates other speaker',()=>{
 const track={fps:50,frames:new Uint8Array(200)};track.frames[15]=0x1f;track.frames[110]=0x2c;
 assert(resolveSpeakerMouth(cues,.3,track,'Ali').open>0);assert.equal(resolveSpeakerMouth(cues,.3,track,'Sara').open,0);
 assert.equal(resolveSpeakerMouth(cues,1,track,'Ali').open,0);assert(resolveSpeakerMouth(cues,2.2,track,'Sara').open>0);
 assert.equal(resolveSpeakerMouth(cues,4,track,'Sara').open,0);
});
test('wire payload rejects malformed or mismatched sample count',()=>{
 assert.equal(decodeLipSync({fps:50,frames:btoa(String.fromCharCode(...new Uint8Array(50)))},1).frames.length,50);
 assert.throws(()=>decodeLipSync({fps:1,frames:'AA=='},1));assert.throws(()=>decodeLipSync({fps:50,frames:'AA=='},1));
});
test('built-in character actually renders different mouth pixels for active speaker',()=>{
 const canvas=createCanvas(240,280);const ctx=canvas.getContext('2d') as any;
 const config:any={width:240,height:280,backgroundColor:'#000',durationSeconds:4,fps:25,subtitles:{enabled:false}};
 const p:any={config,subtitles:cues,scenes:[{id:'s',title:'S',duration:4,render:({ctx}:any)=>drawStylizedCharacter(ctx,{x:120,y:120,time:0,speaker:'Ali'})}]};
 const track={fps:50,frames:new Uint8Array(200)};track.frames[16]=0x1f;track.frames[110]=0x2f;
 const pixels=(t:number)=>{renderProjectFrame(ctx,p,t,{lipSync:track});return Buffer.from(canvas.getContext('2d').getImageData(107,40,32,32).data)};
 const closed=pixels(1),open=pixels(.32),other=pixels(2.2);assert(pixels(.30).equals(closed),"fractional preview time must sample the same preceding video frame as export");
 assert(!open.equals(closed),'talking mouth did not change');assert(other.equals(closed),'wrong character mouth moved');
});test('measured phoneme pose overrides acoustic shape while retaining genuine silence',()=>{
 const acoustic=0x1c;
 assert.equal(applyAlignedMouthPose(acoustic,0),0,'bilabial closure');
 assert.equal(applyAlignedMouthPose(acoustic,2),0x2c,'rounded vowel');
 assert.equal(applyAlignedMouthPose(acoustic,3),0x3c,'wide vowel');
 assert.equal(applyAlignedMouthPose(acoustic,255),acoustic,'explicit acoustic fallback');
 assert.equal(applyAlignedMouthPose(0,2),0,'no mouth motion in digital silence');
 assert.throws(()=>applyAlignedMouthPose(acoustic,7));
});

