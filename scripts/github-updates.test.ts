import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStableRelease } from './github-updates';

const asset=(name:string,size:number)=>({name,size,state:'uploaded'});
const meta=(version:string,assets:unknown[])=>({tag_name:'v'+version,draft:false,prerelease:false,assets,body:'Release notes'});
test('a stable release with only an older installer is not downloadable, with a clear explanation',()=>{
 const info=parseStableRelease('1.0.5',meta('1.0.6',[asset('LOCAL-Standard-Pro-Video-Studio-Setup-v1.0.4.exe',1523535810)]));
 assert.equal(info.available,true);
 assert.equal(info.coreAvailable,false);
 assert.match(info.status,/signed update files are missing or invalid/i);
});
test('stable core assets must match the release version, be unique, uploaded and bounded',()=>{
 const manifest=asset('Studio-Update-Manifest.json',547),core=asset('Standard-Pro-Video-Studio-v1.0.7-Core.json.gz',780000);
 const valid=meta('1.0.7',[manifest,core]);
 assert.equal(parseStableRelease('1.0.4',valid).coreAvailable,true);
 assert.equal(parseStableRelease('1.0.7',valid).coreAvailable,false);
 for(const assets of [[manifest,core,core],[manifest,{...core,size:0}],[manifest,{...core,size:17*1024*1024}],[manifest,{...core,state:'starter'}],[manifest,asset('Standard-Pro-Video-Studio-v1.0.6-Core.json.gz',780000)]])assert.equal(parseStableRelease('1.0.5',meta('1.0.7',assets)).coreAvailable,false);
 assert.throws(()=>parseStableRelease('1.0.5',{...valid,prerelease:true}));
 assert.throws(()=>parseStableRelease('1.0.5',{...valid,tag_name:'1.0.7'}));
});
