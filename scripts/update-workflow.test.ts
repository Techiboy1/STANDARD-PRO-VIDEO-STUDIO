import assert from 'node:assert/strict';
import test from 'node:test';
import {trackUpdateFetch,waitForUpdateExit,closeDesktopSnapshot} from './update-workflow';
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


import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import path from 'node:path';
test('Windows cleanup succeeds for an already-exited process and refuses mismatched identities', {skip:process.platform!=='win32'},async()=>{
 const ps=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
 const make=async()=>{const child=spawn(process.execPath,['-e','setTimeout(()=>{},20000)'],{windowsHide:true,stdio:'ignore'});await once(child,'spawn');const started=execFileSync(ps,['-NoProfile','-NonInteractive','-Command',`(Get-Process -Id ${child.pid}).StartTime.ToFileTimeUtc().ToString()`],{encoding:'utf8',windowsHide:true}).trim();assert.match(started,/^\d+$/);return {child,started,pid:child.pid!};};
 const a=await make();try{closeDesktopSnapshot(process.execPath,[{pid:a.pid,started:'1'}]);assert.equal(a.child.exitCode,null);const exited=once(a.child,'exit');a.child.kill();await exited;assert.doesNotThrow(()=>closeDesktopSnapshot(process.execPath,[{pid:a.pid,started:a.started}]));}finally{if(a.child.exitCode===null)a.child.kill();}
 const b=await make();try{const exited=once(b.child,'exit');closeDesktopSnapshot(process.execPath,[{pid:b.pid,started:b.started}]);await exited;assert.notEqual(b.child.exitCode,null);}finally{if(b.child.exitCode===null)b.child.kill();}
});
