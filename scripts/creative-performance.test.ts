import test from 'node:test';import assert from 'node:assert/strict';import {facePerformanceAt} from '../studio/creative-performance';
test('one creative performance skill produces deterministic independent blinks, gaze and feeling curves',()=>{
 const happy=facePerformanceAt(1.25,42,'happy',.6),sad=facePerformanceAt(1.25,42,'sad',.6);
 assert.deepEqual(happy,facePerformanceAt(1.25,42,'happy',.6));assert(happy.smile>sad.smile);assert(sad.browFrown>happy.browFrown);
 const samples=Array.from({length:240},(_,i)=>facePerformanceAt(i/60,42,'neutral',0));
 assert(samples.some(p=>p.blink>.75));assert(samples.some(p=>p.blink===0));assert(samples.some((p,i)=>p.gazeX!==samples[0].gazeX));
 assert.notDeepEqual(samples,Array.from({length:240},(_,i)=>facePerformanceAt(i/60,87,'neutral',0)));
 for(const p of samples)for(const v of Object.values(p))assert(Number.isFinite(v)&&Math.abs(v)<=1);
});

