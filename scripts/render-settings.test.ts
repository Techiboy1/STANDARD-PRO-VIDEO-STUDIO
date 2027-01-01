import test from 'node:test';
import assert from 'node:assert/strict';
import * as settings from './render-settings';
import * as queue from './serial-render-queue';
test('encoder control is allowlisted and chooses mobile H264 or HEVC',()=>{
 assert(settings.encodingArgs('balanced','h264').includes('libx264'));
 assert(settings.encodingArgs('high','hevc').includes('libx265'));
 assert.throws(()=>settings.parseRenderCodec('shell-command'));
});
test('serial queue runs one job at a time and never starts an already cancelled job',async()=>{
 const q=new queue.SerialRenderQueue(3);const events:string[]=[];let release!:()=>void;const first=new Promise<void>(r=>release=r);
 const a=q.enqueue('a',async()=>{events.push('start a');await first;events.push('end a')});
 const b=q.enqueue('b',async()=>{events.push('start b')});
 const c=q.enqueue('c',async()=>{events.push('start c')});
 assert(q.cancelQueued('b'));await b;
 await new Promise(r=>setTimeout(r,0));assert.deepEqual(events,['start a']);
 release();await Promise.all([a,c]);assert.deepEqual(events,['start a','end a','start c']);
});

test('high quality uses bounded supersampling while native 4K avoids unsafe huge intermediates',()=>{
 assert.equal(typeof (settings as any).renderSamplingScale,'function');assert.equal((settings as any).renderSamplingScale(1920,1080,'high'),1.5);assert.equal((settings as any).renderSamplingScale(3840,2160,'high'),1);assert.equal((settings as any).renderSamplingScale(1920,1080,'balanced'),1);
});
test('Blender high quality retains more rendered detail in its encoded clips',()=>{
 const high=(settings as any).blenderEncodingArgs?.('high');
 const draft=(settings as any).blenderEncodingArgs?.('draft');
 assert(high&&draft,'Blender encoder must honor shot quality');
 assert.equal(high[high.indexOf('-crf')+1],'16');
 assert.equal(draft[draft.indexOf('-crf')+1],'23');
 assert.equal(high[high.indexOf('-threads')+1],'2');
});
