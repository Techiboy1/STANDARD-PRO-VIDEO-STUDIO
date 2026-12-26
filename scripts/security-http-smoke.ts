import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const reserve = net.createServer();
await new Promise<void>(resolve => reserve.listen(0,'127.0.0.1',resolve));
const port = (reserve.address() as net.AddressInfo).port;
await new Promise<void>(resolve => reserve.close(()=>resolve()));
const mode=process.argv.includes('--dev')?'development':'production';
const child = spawn(process.execPath,['--import','tsx','server.ts',...(mode==='production'?['--production']:[])],{
  cwd: process.cwd(),env:{...process.env,PORT:String(port),NODE_ENV:mode},stdio:['ignore','pipe','pipe'],windowsHide:true
});
let logs='', exited=false;
child.stdout?.on('data',b=>logs=(logs+b.toString()).slice(-8000));
child.stderr?.on('data',b=>logs=(logs+b.toString()).slice(-8000));
child.once('exit',()=>{exited=true;});
const send=(url:string,method='GET', headers: Record<string,string>={}, data?:string)=>new Promise<{status:number;body:string;headers:http.IncomingHttpHeaders}>((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port,path:url,method,headers:{host:'127.0.0.1:'+port,...headers,...(data!==undefined?{'Content-Length':String(Buffer.byteLength(data))}:{})}},res=>{
    let body='';res.on('data',x=>{body+=x.toString(); if(body.length>3_000_000)req.destroy(new Error('Response too large'));});
    res.on('end',()=>resolve({status:res.statusCode??0,body,headers:res.headers}));res.on('error',reject);
  });
  req.setTimeout(15000,()=>req.destroy(new Error('HTTP timeout')));req.on('error',reject);req.end(data);
});
let guidedSlug='';
const slug='security-http-'+process.pid;
const out=path.join(process.cwd(),'projects',slug);
const json={'Content-Type':'application/json','X-Standard-Pro-Studio':'1'};
try {
  let ready=false;
  for(let n=0;n<60;n++){
    if(exited)throw new Error('Studio exited: '+logs);
    try { if((await send('/api/outputs')).status===200){ready=true;break;} }catch{}
    await delay(250);
  }
  assert.equal(ready,true,logs);
  const root=await send('/');
  assert.equal(root.status,200);
  assert.equal(root.headers['x-frame-options'],'DENY');
  assert.equal(root.headers['cross-origin-resource-policy'],'same-origin');
  assert.equal((await send('/api/projects','GET',{host:'evil.test:'+port})).status,403);
  assert.equal((await send('/api/projects','GET',{origin:'https://evil.test'})).status,403);
  assert.equal((await send('/api/projects','GET',{'sec-fetch-site':'cross-site'})).status,403);
  assert.equal((await send('/api/outputs/not-existing.mp4','DELETE')).status,403);
  assert.equal((await send('/api/unknown')).status,404);
  assert.equal((await send('/api/projects','POST',json,JSON.stringify({name:'con'}))).status,400);
  assert.equal((await send('/api/projects','POST',json,'{broken')).status,400);
  assert.equal((await send('/api/projects','POST',json,JSON.stringify({name:slug,title:'Security fixture',template:'explainer'}))).status,201);
  assert.equal((await send('/api/projects/'+slug+'/bundle')).status,400);
  const files=JSON.parse((await send('/api/projects/'+slug+'/files')).body).files;
  const before=files['scenes.ts'];
  assert.equal((await send('/api/projects/'+slug+'/files/scenes.ts','PUT',json,JSON.stringify({content:"import 'node:fs';\n"+before}))).status,400);
  assert.equal(JSON.parse((await send('/api/projects/'+slug+'/files')).body).files['scenes.ts'],before);
  const guided=await send('/api/guided-projects','POST',json,JSON.stringify({title:'Guided smoke',fps:24}));
  assert.equal(guided.status,201,guided.body);guidedSlug=JSON.parse(guided.body).id;
  const guidedFiles=JSON.parse((await send('/api/projects/'+guidedSlug+'/files')).body).files;
  const initial=JSON.parse(guidedFiles['project.config.ts'].replace(/^export const projectConfig\s*=\s*/, '').replace(/;\s*$/, ''));
  assert.equal(initial.fps,24);assert.equal(initial.durationSeconds,15);
  // Code bundle controls the final 4K vertical 3D, one-minute settings.
  const updated={...initial,width:2160,height:3840,aspectRatio:'9:16',durationSeconds:60,category:'3D'};
  guidedFiles['project.config.ts']='export const projectConfig = '+JSON.stringify(updated,null,2)+';\n';
  guidedFiles['scenes.ts']=guidedFiles['scenes.ts'].replace('duration:15','duration:60');
  assert(guidedFiles['project.config.ts'].includes('"width": 2160'));
  assert(guidedFiles['project.config.ts'].includes('"height": 3840'));
  assert(guidedFiles['project.config.ts'].includes('"musicMood": "none"'));
  const review=await send('/api/projects/'+guidedSlug+'/save-and-review','POST',json,JSON.stringify({files:guidedFiles}));
  assert.equal(review.status,200,review.body);
  const approved=JSON.parse(review.body);assert.equal(approved.trusted,false);assert.equal(typeof approved.challenge,'string');
  assert.equal((await send('/api/projects/'+guidedSlug+'/approve-code','POST',json,JSON.stringify({digest:approved.digest,challenge:'invalid'}))).status,409);
  assert.equal((await send('/api/projects/'+guidedSlug+'/bundle')).status,400);
  const projectList=JSON.parse((await send('/api/projects')).body).projects;
  assert(projectList.some((p:{id:string;width:number;height:number})=>p.id===guidedSlug&&p.width===2160&&p.height===3840));
  assert.equal((await send('/api/projects/'+guidedSlug+'/draft','POST')).status,403);
  assert.equal((await send('/api/projects/'+guidedSlug+'/draft','POST',json,'{}')).status,200);
  assert(fs.existsSync(path.join(process.cwd(),'projects',guidedSlug,'.studio-draft.json')));
  assert.equal(JSON.parse((await send('/api/projects/'+guidedSlug+'/files')).body).files['scenes.ts'],guidedFiles['scenes.ts']);
  assert.equal((await send('/api/projects/'+guidedSlug,'DELETE')).status,403);
  assert.equal((await send('/api/projects/'+guidedSlug,'DELETE',json,JSON.stringify({confirm:'wrong'}))).status,400);
  const archived=await send('/api/projects/'+guidedSlug,'DELETE',json,JSON.stringify({confirm:guidedSlug}));
  assert.equal(archived.status,200,archived.body);
  assert.equal((await send('/api/projects/'+guidedSlug+'/files')).status,404);
  assert(!JSON.parse((await send('/api/projects')).body).projects.some((p:{id:string})=>p.id===guidedSlug));
  const backup=path.join(process.cwd(),'projects','.deleted-projects',JSON.parse(archived.body).backup);
  assert.equal(fs.readFileSync(path.join(backup,'scenes.ts'),'utf8'),guidedFiles['scenes.ts']);
  for(const file of ['project.config.ts','scenes.ts','subtitles.ts','.studio-draft.json'])fs.unlinkSync(path.join(backup,file));
  fs.rmdirSync(backup);guidedSlug='';
  assert.equal((await send('/api/speech','POST',{},JSON.stringify({duration:5,cues:[]}))).status,403);
  assert.equal((await send('/api/speech','POST',json,JSON.stringify({duration:5,cues:[{start:0,end:2,text:'Bad',voice:'unknown'}]}))).status,400);
  const silentVoice=await send('/api/speech','POST',json,JSON.stringify({duration:5,cues:[]}));
  assert.equal(silentVoice.status,200);assert.equal(JSON.parse(silentVoice.body).filename,null);
  const invalidAudio=await send('/api/assets/audio?ext=exe','POST',{'Content-Type':'application/octet-stream','X-Standard-Pro-Studio':'1'},'invalid fixture');
  assert.equal(invalidAudio.status,400);
  const outputs=JSON.parse((await send('/api/outputs')).body).outputs;
  assert(Array.isArray(outputs));
  assert(outputs.every((x:{filename:string})=>!x.filename.startsWith('.tmp-') && x.filename.toLowerCase().endsWith('.mp4')));
  const start=await send('/api/render','POST',json,JSON.stringify({slug,preset:'draft',fps:10}));
  assert.equal(start.status,202);
  const jobId=JSON.parse(start.body).jobId;
  const stream=await send('/api/render/'+jobId+'/stream');
  assert.equal(stream.status,200);
  assert(stream.body.includes('"phase":"error"'));
  if(mode==='development'){
    const secret=await send('/.studio-trust.json');
    assert.notEqual(secret.status,200);
    const project=await send('/projects/'+slug+'/scenes.ts');
    assert.notEqual(project.status,200);
  }
  console.log('PASS local HTTP security smoke ('+mode+'): Host/Origin/CSRF, malformed JSON, safe save, trust refusal, render error, existing outputs.');
} finally {
  if(!exited){
    child.kill();
    await Promise.race([new Promise<void>(resolve=>child.once('exit',()=>resolve())),delay(3000)]);
  }
  if(guidedSlug){
    assert(/^guided-smoke-[a-f0-9]{8}$/.test(guidedSlug));
    const guidedDir=path.join(process.cwd(),'projects',guidedSlug);
    for(const name of ['project.config.ts','scenes.ts','subtitles.ts','.studio-draft.json']){const file=path.join(guidedDir,name);if(fs.existsSync(file))fs.unlinkSync(file);}
    fs.rmdirSync(guidedDir);
  }
  if(fs.existsSync(out)){
    for(const name of ['project.config.ts','scenes.ts','subtitles.ts']){const target=path.join(out,name);if(fs.existsSync(target))fs.unlinkSync(target);}
    fs.rmdirSync(out);
  }
}
