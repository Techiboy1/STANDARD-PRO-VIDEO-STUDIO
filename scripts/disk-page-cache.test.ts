import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DiskPageCache} from '../studio/disk-page-cache';
test('disk pages load on demand, remain bounded, and render across page transitions and seeks',async()=>{
 const pages=Array.from({length:90},(_,i)=>'page'+i),loaded:string[]=[],released:string[]=[];
 const cache=new DiskPageCache(pages,async name=>{loaded.push(name);return {name}},v=>released.push(v.name));
 const assets=cache.attach({});
 assert.equal(loaded.length,0);assert(Object.hasOwn(assets,'page89'));
 for(let i=0;i<90;i++)await cache.frame(()=>assert.equal((assets['page'+i] as any).name,'page'+i));
 assert.equal(loaded.length,90);assert(released.length>=86);assert(cache.size<=4);
 await cache.frame(()=>{assert.equal((assets.page0 as any).name,'page0');assert.equal((assets.page89 as any).name,'page89')});
 assert(cache.size<=4);
 await assert.rejects(cache.frame(()=>{for(let i=0;i<5;i++)void assets['page'+i]}),/four|4/);
});
test('disk page failure stops the frame instead of substituting an image',async()=>{
 const c=new DiskPageCache(['page'],async()=>{throw Error('missing asset')});
 const a=c.attach({});await assert.rejects(c.frame(()=>a.page),/missing asset/);
});
