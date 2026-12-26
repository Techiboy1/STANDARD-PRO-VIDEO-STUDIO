import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {validateReferencePng} from './reference-image';
import {drawReferenceImage} from '../studio/reference';
import type {StudioCanvasContext} from '../studio/types';
test('reference accepts bounded actual PNG and rejects oversized or non-PNG header',async()=>{
 const canvas=createCanvas(20,10);canvas.getContext('2d').fillRect(0,0,20,10);
 const png=canvas.toBuffer('image/png');
 assert.deepEqual(validateReferencePng(png),{width:20,height:10});
 assert.throws(()=>validateReferencePng(Buffer.from('<svg/>')));
 const bomb=Buffer.from(png);bomb.writeUInt32BE(100000,16);assert.throws(()=>validateReferencePng(bomb));
});
test('code uses reference as optional actual image, preserves its aspect ratio',async()=>{
 const imageCanvas=createCanvas(40,20),c=imageCanvas.getContext('2d');c.fillStyle='#ff0000';c.fillRect(0,0,40,20);
 const image=await loadImage(imageCanvas.toBuffer('image/png')),target=createCanvas(100,100),ctx=target.getContext('2d');
 assert.equal(drawReferenceImage(ctx as unknown as StudioCanvasContext,undefined,0,0,100,100),false);
 assert.equal(drawReferenceImage(ctx as unknown as StudioCanvasContext,{reference:image},0,0,100,100),true);
 assert.equal(ctx.getImageData(50,50,1,1).data[0],255);
 assert.equal(ctx.getImageData(50,5,1,1).data[3],0);
});
import {MAX_REFERENCE_IMAGES,referenceSlot,referenceAssets} from '../studio/reference';
import {referencePath} from './reference-image';
test('gallery has exactly 20 stable numbered slots and rejects traversal and overflow',()=>{
 assert.equal(MAX_REFERENCE_IMAGES,20);assert.equal(referenceSlot('20'),20);for(const v of ['0','21','../1','01',1.2,-1,'1.png'])assert.throws(()=>referenceSlot(v));
});
test('gallery selects image by stable slot, preserves first-image alias and holes',async()=>{
 const red=createCanvas(12,12),blue=createCanvas(12,12);red.getContext('2d').fillStyle='#f00000';red.getContext('2d').fillRect(0,0,12,12);blue.getContext('2d').fillStyle='#0000ff';blue.getContext('2d').fillRect(0,0,12,12);
 const target=createCanvas(30,30),ctx=target.getContext('2d') as unknown as StudioCanvasContext,assets=referenceAssets([null,red,null,blue]);
 assert.equal(assets.reference,red);assert.equal((assets.references as unknown[])[3],blue);
 assert.equal(drawReferenceImage(ctx,assets,0,0,30,30,'contain',1),false);
 assert.equal(drawReferenceImage(ctx,assets,0,0,30,30,'contain',4),true);assert.equal(target.getContext('2d').getImageData(15,15,1,1).data[2],255);
});
