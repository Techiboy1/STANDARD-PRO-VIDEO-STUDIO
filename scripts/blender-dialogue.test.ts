import fs from 'node:fs';import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBlenderDialogueTracks} from '../studio/blender-dialogue';
const file='speech-'+'a'.repeat(64)+'.wav';
test('exact shot voice tracks preserve scene offset and reject malformed, clipped or overlapping dialogue',()=>{
 const tracks=validateBlenderDialogueTracks([{file,start:2,duration:4}],10,[]);
 assert.deepEqual(tracks,[{file,start:2,duration:4}]);
 assert.throws(()=>validateBlenderDialogueTracks([{file:'../../private.wav',start:0,duration:1}],10,[]));
 assert.throws(()=>validateBlenderDialogueTracks([{file,start:8,duration:4}],10,[]));
 assert.throws(()=>validateBlenderDialogueTracks([{file,start:2,duration:4},{file,start:5,duration:1}],10,[]));
 assert.throws(()=>validateBlenderDialogueTracks([{file,start:2,duration:4}],10,[{start:3,end:4,text:'Hi',voice:'male-en'}]));
 assert.doesNotThrow(()=>validateBlenderDialogueTracks([{file,start:2,duration:4}],10,[{start:3,end:4,text:'Caption only'}]));
});
test('desktop protected-preview build permits local Blender dialogue while web demo refuses it',()=>{
 const worker=fs.readFileSync(path.join(process.cwd(),'demo','preview-worker.ts'),'utf8');
 const desktop=fs.readFileSync(path.join(process.cwd(),'scripts','build-desktop-sandbox.mjs'),'utf8');
 const demo=fs.readFileSync(path.join(process.cwd(),'scripts','build-demo.mjs'),'utf8');
 assert(worker.includes('!__STUDIO_DESKTOP_PREVIEW__')&&worker.includes('audio.blenderDialogue'));
 assert(desktop.includes("__STUDIO_DESKTOP_PREVIEW__:'true'"));
 assert(demo.includes("__STUDIO_DESKTOP_PREVIEW__:'false'"));
});

