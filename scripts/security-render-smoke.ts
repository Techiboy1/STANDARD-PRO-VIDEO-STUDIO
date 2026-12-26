import {prepareLicenseFixture} from './license-test-fixture';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const parent=process.cwd();
const root=fs.mkdtempSync(path.join(parent,'.security-render-test-'));
const scripts=['project-loader.ts','project-metadata.ts','video-code-input.ts','trust-project.ts','render-core.ts','shared-images.ts','blender-assets.ts','project-audio.ts','render-settings.ts','reference-image.ts','local-tools.ts','render.ts','render-worker.ts','render-launcher.ts','speech.ts','speech-plan.ts','synthesize-speech.py','speak-windows.ps1'];
const studio=fs.readdirSync(path.join(parent,'studio')).filter(n=>/\.(ts|json)$/.test(n));
const dirs=['scripts','studio','projects','projects/fixture','templates','assets','assets/audio','assets/images','output'];
try {
  for (const d of dirs) fs.mkdirSync(path.join(root,d));
  for(const name of scripts) fs.copyFileSync(path.join(parent,'scripts',name),path.join(root,'scripts',name));
  for(const name of studio) fs.copyFileSync(path.join(parent,'studio',name),path.join(root,'studio',name));
  prepareLicenseFixture(root,parent).activate();
  const conf={id:'fixture',title:'Silent security test',description:'Synthetic test',category:'Test',width:320,height:320,aspectRatio:'1:1',fps:10,durationSeconds:1,backgroundColor:'#000000',palette:{primary:'#111111',secondary:'#222222',accent:'#333333',surface:'#444444',text:'#ffffff',muted:'#666666'},audio:{musicMood:'none',musicVolume:0,masterVolume:0},sfx:[],subtitles:{enabled:false}};
  fs.writeFileSync(path.join(root,'projects/fixture/project.config.ts'),'export const projectConfig='+JSON.stringify(conf));
  fs.writeFileSync(path.join(root,'projects/fixture/scenes.ts'),"export const scenes=[{id:'silent',title:'Silent',duration:1,render:({ctx,width,height}:any)=>{ctx.fillStyle='#000000';ctx.fillRect(0,0,width,height)}}];");
  fs.writeFileSync(path.join(root,'projects/fixture/subtitles.ts'),'export const subtitles=[];');
  fs.writeFileSync(path.join(root,'runner.ts'),`
import {approveProjectDigest,bundleDigest,compileProjectCode} from './scripts/project-loader';
import {runRenderWorker} from './scripts/render-launcher';
const code=await compileProjectCode('fixture');
await approveProjectDigest('fixture',bundleDigest(code));
await runRenderWorker({slug:'fixture',preset:'draft',fpsOverride:10,onProgress:ev=>console.log(JSON.stringify(ev))});
`);
  const result=spawnSync(process.execPath,['--import','tsx','runner.ts'],{cwd:root,encoding:'utf8',timeout:90_000,windowsHide:true});
  assert.equal(result.status,0,(result.stdout??'')+'\n'+(result.stderr??''));
  assert(result.stdout?.includes('"phase":"done"'));
  const files=fs.readdirSync(path.join(root,'output')).filter(n=>n.endsWith('.mp4'));
  assert.equal(files.length,2);
  assert(files.includes('fixture-latest.mp4'));
  console.log('PASS isolated silent one-second MP4 render and atomic latest export.');
} finally {
  // Clean only plain files we created inside this isolated fixture, never other projects.
  assert(path.dirname(fs.realpathSync(root))===fs.realpathSync(parent));
  for(const sub of ['output','projects/fixture','scripts','studio']){
    const folder=path.join(root,sub);
    if(fs.existsSync(folder))for(const name of fs.readdirSync(folder)){
      const target=path.join(folder,name);
      const st=fs.lstatSync(target);
      if(st.isFile()&&!st.isSymbolicLink())fs.unlinkSync(target);
    }
  }
  for(const name of ['runner.ts','.studio-trust.json']){const f=path.join(root,name);if(fs.existsSync(f))fs.unlinkSync(f);}
  for(const d of [...dirs].reverse())if(fs.existsSync(path.join(root,d)))fs.rmdirSync(path.join(root,d));
  const state=path.join(root,'.studio-license');if(fs.existsSync(state)){for(const name of ['state.dat','clock.dat']){const p=path.join(state,name);if(fs.existsSync(p))fs.unlinkSync(p);}fs.rmdirSync(state);}
  fs.rmdirSync(root);
}
