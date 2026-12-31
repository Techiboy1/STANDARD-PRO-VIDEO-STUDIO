import assert from 'node:assert/strict';
import test from 'node:test';
import {trackUpdateFetch,waitForUpdateExit} from './update-workflow';
test('reports actual received core bytes, then verification, through GitHub redirect',async()=>{
 const events:any[]=[];
 const fake=async(input:any)=>String(input).includes('/Core.json.gz')?
  new Response(null,{status:302,headers:{location:'https://release-assets.githubusercontent.com/test'}}):
  new Response(new Uint8Array([1,2,3,4]),{headers:{'content-length':'4'}});
 const fetcher=trackUpdateFetch(fake as typeof fetch,e=>events.push(e));
 const r=await fetcher('https://github.com/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/download/v1.0.11/Core.json.gz');
 assert.equal(r.status,302);
 const body=await fetcher('https://release-assets.githubusercontent.com/test');assert.deepEqual([...new Uint8Array(await body.arrayBuffer())],[1,2,3,4]);
 assert(events.some(e=>e.phase==='downloading'&&e.received===4&&e.total===4));
 assert.equal(events.at(-1).phase,'verifying');
});
test('restart wait refuses to continue until both backend and launcher exit',async()=>{
 const remaining=new Set([10,20]);let polls=0;
 await waitForUpdateExit([10,20],pid=>remaining.has(pid),async()=>{polls++;if(polls===1)remaining.delete(10);if(polls===2)remaining.delete(20);},100);
 assert.equal(polls,2);
});
