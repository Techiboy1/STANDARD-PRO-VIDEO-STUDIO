import express from 'express';
import {transform} from 'esbuild';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  ALLOWED_PROJECT_FILES,
  ASSETS_DIR,
  OUTPUT_DIR,
  PROJECTS_DIR,
  ROOT_DIR,
  TEMPLATES_DIR,
  assertValidSlug,
  bundleProjectCode,

  ensureStudioDirs,
  isAllowedProjectFile,
  listOutputFiles,
  listProjects,
  resolveSafePath,
} from './scripts/project-loader';
import type { RenderProgressEvent } from './scripts/render-core';
import { runRenderWorker } from './scripts/render-launcher';
import {SerialRenderQueue} from './scripts/serial-render-queue';
import {parsePerformanceMode} from './studio/performance';
import {blenderStatus,renderBlenderShot} from './scripts/blender-engine';
import {hasCinematicSkill,prepareCinematicSkillCode} from './scripts/cinematic-skill-engine';
import {parseRenderCodec} from './scripts/render-settings';
import { isLocalStudioRequest, validOutputFilename, validStudioPort } from './scripts/security-policy';
import { saveProjectFile, compileProjectCode, saveProjectBundle, approveProjectDigest, bundleDigest, archiveProject, markProjectDraft, recordPreviewMetadata } from './scripts/project-loader';
import { parseVideoSettings, makeGuidedConfig } from './studio/project-settings';
import { confirmReviewedCode } from './scripts/native-code-approval';
import { checkGitHubRelease } from './scripts/github-updates';
import {pendingVersion} from './installer/studio-updater.mjs';
import {downloadWithProgress,prepareRestart,supportsRestart,type UpdateProgress} from './scripts/update-workflow';
import {auditionVoiceLab} from './scripts/voice-lab-engine';
import {generateSpeech,readSpeechLipSync} from './scripts/speech';
import {prepareProjectAudio} from './scripts/project-audio';
import {validateProjectBundle as validateAudioBundle} from './studio/schema';
import {referencePath,referenceSlots,normalizeReferencePng,validateReferencePng} from './scripts/reference-image';
import {localTool} from './scripts/local-tools';
import {imageCatalogue,getSharedImage,readProjectImageSnapshot} from './scripts/shared-images';
import {licenseStatus,activateLicense} from './scripts/license-state';

interface ActiveRenderJob {
  id: string;
  slug: string;
  controller: AbortController;
  latestEvent: RenderProgressEvent;
  listeners: Set<(ev: RenderProgressEvent) => void>;
  finished: boolean;
}

const renderJobs = new Map<string, ActiveRenderJob>();
const renderQueue=new SerialRenderQueue(8);
let blenderBusy=false,voiceLabBusy=false;
const codeReviews = new Map<string,{slug:string;digest:string;expires:number}>();
const DOCS_DIR = path.resolve(ROOT_DIR, 'docs');
const ALLOWED_DOCS = new Set(['MASTER_REFERENCE.md', 'GUIDE_ROMAN_URDU.md', 'RELEASE_NOTES.md']);

function broadcastJobEvent(job: ActiveRenderJob, ev: RenderProgressEvent) {
  job.latestEvent = ev;
  for (const listener of job.listeners) {
    listener(ev);
  }
}

async function createApp() {
  ensureStudioDirs();
  const app = express();
  const production = process.env.NODE_ENV === 'production' || process.argv.includes('--production');
  app.disable('x-powered-by');
  app.set('trust proxy', false);
  let updateRestartBusy=false,activeMutations=0,activeAudio=0;
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' blob:" + (production ? "" : " 'unsafe-inline'") + "; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    if (!isLocalStudioRequest(req)) return res.status(403).json({ error: 'Local Studio requests only.' });
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '600kb', strict: true }));
  app.use((req,res,next)=>{
    if(!req.path.startsWith('/api/')||['GET','HEAD'].includes(req.method)||req.path.startsWith('/api/updates/'))return next();
    if(updateRestartBusy)return res.status(409).json({error:'Studio is restarting. Please wait.'});
    activeMutations++;let counted=true;const done=()=>{if(counted){counted=false;activeMutations--;}};res.once('finish',done);res.once('close',done);next();
  });
  app.get('/api/license/status',(_req,res)=>res.json(licenseStatus()));
  app.post('/api/license/activate',(req,res)=>{
    const result=activateLicense(req.body?.key);res.status(result.valid?200:403).json(result);
  });
  app.use((req,res,next)=>{
    if(/^\/(api|audio|output)(\/|$)/i.test(req.path)){
      const status=licenseStatus();
      if(!status.valid)return res.status(423).json({error:status.reason||'Studio license required.',licenseRequired:true});
    }
    next();
  });

  // ── Health / Environment Check ─────────────────────────────────────────────
  app.get('/api/health-check', (_req, res) => {
    const ffmpeg = spawnSync(localTool('ffmpeg'), ['-version'], { shell: false, encoding: 'utf8', windowsHide: true, timeout: 5000, maxBuffer: 128 * 1024 });
    const ffprobe = spawnSync(localTool('ffprobe'), ['-version'], { shell: false, encoding: 'utf8', windowsHide: true, timeout: 5000, maxBuffer: 128 * 1024 });
    const ffmpegLine = ffmpeg.status === 0 ? (ffmpeg.stdout || '').split('\n')[0] : null;
    res.json({
      nodeVersion: process.version,
      ffmpegAvailable: ffmpeg.status === 0,
      ffmpegVersion: ffmpegLine,
      ffprobeAvailable: ffprobe.status === 0,
      outputDirWritable: (() => {
        try {
          fs.accessSync(OUTPUT_DIR, fs.constants.W_OK);
          return true;
        } catch {
          return false;
        }
      })(),
    });
  });

  // ── Projects ───────────────────────────────────────────────────────────────

  app.get('/api/projects/:slug/references',(req,res)=>{
    try{res.json({slots:referenceSlots(req.params.slug)});}catch(err){res.status(400).json({error:'Unable to load reference gallery.'});}
  });
  app.get(['/api/projects/:slug/reference','/api/projects/:slug/references/:slot'],(req,res)=>{
    try{const file=referencePath(req.params.slug,req.params.slot??1);if(!fs.existsSync(file))return res.status(404).end();validateReferencePng(fs.readFileSync(file));res.type('png').sendFile(file);}
    catch{res.status(400).end();}
  });
  const updatingReference=new Set<string>();
  app.post(['/api/projects/:slug/reference','/api/projects/:slug/references/:slot'],express.raw({type:'image/png',limit:'12mb'}),async(req,res)=>{
    const slug=req.params.slug;
    if(updatingReference.has(slug))return res.status(409).json({error:'Reference is being saved.'});
    updatingReference.add(slug);let stage:string|undefined;
    try{
      const file=referencePath(slug,req.params.slot??1);
      const blocked=()=>[...renderJobs.values()].some(job=>!job.finished&&job.slug===slug);
      if(blocked())return res.status(409).json({error:'Wait for the project render to finish.'});
      const normalized=await normalizeReferencePng(req.body);
      if(blocked())return res.status(409).json({error:'Wait for the project render to finish.'});
      markProjectDraft(slug);
      stage=resolveSafePath(path.dirname(file),'.stage-'+crypto.randomUUID()+'.png');
      fs.writeFileSync(stage,normalized,{flag:'wx'});fs.renameSync(stage,file);stage=undefined;res.json({saved:true});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Reference image could not be saved.'});}
    finally{if(stage&&fs.existsSync(stage))fs.unlinkSync(stage);updatingReference.delete(slug);}
  });
  app.delete(['/api/projects/:slug/reference','/api/projects/:slug/references/:slot'],(req,res)=>{
    try{const slug=req.params.slug;if(updatingReference.has(slug)||[...renderJobs.values()].some(job=>!job.finished&&job.slug===slug))return res.status(409).json({error:'Wait until the project finishes saving/rendering.'});
      const file=referencePath(slug,req.params.slot??1);if(fs.existsSync(file)){markProjectDraft(slug);fs.unlinkSync(file);}res.json({removed:true});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Reference could not be removed.'});}
  });
  app.post('/api/assets/audio', express.raw({type:'application/octet-stream',limit:'100mb'}), (req,res)=>{
    let staged:string|undefined;
    try{
      const ext=typeof req.query.ext==='string'?req.query.ext.toLowerCase():'';
      const formats:Record<string,string>={wav:'wav',mp3:'mp3',m4a:'mov',aac:'aac',flac:'flac',ogg:'ogg'};
      if(!Object.hasOwn(formats,ext)||!Buffer.isBuffer(req.body)||!req.body.length)return res.status(400).json({error:'Choose a supported audio file.'});
      const dir=resolveSafePath(ASSETS_DIR,'audio');
      const name='voiceover-'+crypto.randomUUID()+'.'+ext;
      staged=resolveSafePath(dir,'.stage-'+name);
      fs.writeFileSync(staged,req.body,{flag:'wx'});
      const result=spawnSync(localTool('ffprobe'),['-v','error','-protocol_whitelist','file,pipe','-f',formats[ext],'-show_entries','stream=codec_type','-of','json',staged],{shell:false,windowsHide:true,timeout:15000,maxBuffer:128*1024,encoding:'utf8'});
      if(result.status!==0||!JSON.parse(result.stdout??'{}').streams?.some((s:{codec_type:string})=>s.codec_type==='audio'))throw new Error('File is not valid supported audio.');
      fs.renameSync(staged,resolveSafePath(dir,name));staged=undefined;
      res.status(201).json({filename:name});
    }catch{res.status(400).json({error:'Audio import failed. Use a valid WAV, MP3, M4A, AAC, FLAC or OGG under 100 MB.'});}
    finally{if(staged&&fs.existsSync(staged))fs.unlinkSync(staged);}
  });
  app.post('/api/audio-mix',async(req,res)=>{
    activeAudio++;
    try{
      const validated=validateAudioBundle(req.body?.config,req.body?.cues);
      const {filename,lipSync:track}=await prepareProjectAudio(validated.config,validated.subtitles);
      res.json({filename,lipSync:track?{fps:track.fps,frames:Buffer.from(track.frames).toString('base64'),alignment:track.alignment}:null});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Audio preparation failed.'});}finally{activeAudio--;}
  });
  app.post('/api/tools/voice-lab',async(req,res)=>{
   if(voiceLabBusy||blenderBusy||renderQueue.size>0)return res.status(409).json({error:'Wait for the current local render/voice job to finish.'});
   voiceLabBusy=true;const controller=new AbortController();res.once('close',()=>{if(!res.writableEnded)controller.abort()});
   try{const result=await auditionVoiceLab(req.body,controller.signal);if(!res.destroyed)res.json(result);}
   catch(e){if(!res.destroyed)res.status(400).json({error:e instanceof Error?e.message:'Voice Studio failed.'});}
   finally{voiceLabBusy=false;}
  });
  app.post('/api/speech',async(req,res)=>{
    activeAudio++;
    try{
      const filename=await generateSpeech(req.body?.duration,req.body?.cues);
      const track=filename?await readSpeechLipSync(filename):null;
      res.json({filename,lipSync:track?{fps:track.fps,frames:Buffer.from(track.frames).toString('base64'),alignment:track.alignment}:null});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Voice generation failed.'});}finally{activeAudio--;}
  });
  app.get('/audio/:filename',(req,res)=>{
    try{
      const name=req.params.filename;
      if(name.startsWith(".")||name.length>200||!(/\.(wav|mp3|m4a|aac|flac|ogg)$/i.test(name)))return res.status(400).end();
      const file=resolveSafePath(resolveSafePath(ASSETS_DIR,'audio'),name);
      if(!fs.existsSync(file)||!fs.statSync(file).isFile())return res.status(404).end();
      res.sendFile(file);
    }catch{res.status(400).end();}
  });


  const updaterEnabled=process.env.STUDIO_UPDATER_ENABLED==='1' && fs.existsSync(resolveSafePath(ROOT_DIR,'LOCAL-OFFLINE-INSTALLER.txt'));
  let updateDownloadBusy=false;
  let updateProgress:UpdateProgress|null=null;
  const restartSupported=updaterEnabled&&supportsRestart(ROOT_DIR);
  app.get('/api/updates', async (_req,res)=>{
    try{
      const manifest=JSON.parse(fs.readFileSync(resolveSafePath(ROOT_DIR,'package.json'),'utf8'));
      const info=await checkGitHubRelease(manifest.version);res.json({...info,installerUpdates:updaterEnabled,downloadable:updaterEnabled&&('coreAvailable' in info)&&info.coreAvailable===true,pendingVersion:updaterEnabled?pendingVersion(ROOT_DIR):null,restartSupported});
    }catch{const pending=updaterEnabled?pendingVersion(ROOT_DIR):null;if(pending){const currentVersion=JSON.parse(fs.readFileSync(resolveSafePath(ROOT_DIR,'package.json'),'utf8')).version;return res.json({currentVersion,latestVersion:pending,available:true,status:'Verified update already downloaded. Internet is not required to install.',installerUpdates:updaterEnabled,downloadable:false,pendingVersion:pending,restartSupported});}res.status(503).json({error:'Could not check official GitHub releases. Internet is only needed for updates.'});}
  });

  app.get('/api/updates/download-status',(_req,res)=>res.json({progress:updateProgress,busy:updateDownloadBusy}));
  app.post('/api/updates/download',async (_req,res)=>{
    if(!updaterEnabled)return res.status(409).json({error:'Install the full Windows setup once to enable downloads.'});
    if(updateDownloadBusy||updateRestartBusy||blenderBusy||voiceLabBusy||renderQueue.size>0)return res.status(409).json({error:'Finish the current render or download first.'});
    updateDownloadBusy=true;updateProgress={phase:'checking',received:0,total:null};
    try{
      const manifest=JSON.parse(fs.readFileSync(resolveSafePath(ROOT_DIR,'package.json'),'utf8'));
      const info=await checkGitHubRelease(manifest.version);
      if(!info.available||!info.latestVersion||!('coreAvailable' in info)||!info.coreAvailable)throw Error('No downloadable core update is available.');
      const version=await downloadWithProgress(ROOT_DIR,info.latestVersion,p=>{updateProgress=p;});
      updateProgress={phase:'ready',received:updateProgress?.received??0,total:updateProgress?.total??null};
      res.json({pendingVersion:version,status:'Update verified and downloaded. Click Install & Restart.'});
    }catch(e){const error=e instanceof Error?e.message:'Update download failed.';updateProgress={phase:'error',received:0,total:null,error};res.status(400).json({error});}
    finally{updateDownloadBusy=false;}
  });
  app.post('/api/updates/restart',async (_req,res)=>{
    if(!restartSupported)return res.status(409).json({error:'Automatic restart is only available in the installed Windows desktop.'});
    if(updateDownloadBusy||updateRestartBusy||blenderBusy||voiceLabBusy||renderQueue.size>0||updatingReference.size>0||activeMutations>0||activeAudio>0)return res.status(409).json({error:'Finish your current render, save or download before restarting.'});
    if(!pendingVersion(ROOT_DIR))return res.status(409).json({error:'No verified update is ready.'});
    updateRestartBusy=true;
    try{
      await prepareRestart(ROOT_DIR);
      // The confirmed restart must survive a renderer closing before the response flushes.
      // The detached helper is ready and waits for both owned processes; never rely on HTTP finish.
      setTimeout(()=>process.exit(0),750);
      res.json({restarting:true});
    }catch(e){updateRestartBusy=false;res.status(500).json({error:e instanceof Error?e.message:'Restart failed. Reopen Studio manually.'});}
  });
  app.get('/api/projects', async (_req, res) => {
    try {
      const projects = await listProjects();
      res.json({ projects });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/projects', async (req, res) => {
    try {
      if (typeof req.body?.name !== 'string' || (req.body.title !== undefined && typeof req.body.title !== 'string') ||
          (req.body.template !== undefined && typeof req.body.template !== 'string')) {
        return res.status(400).json({ error: 'Invalid project fields.' });
      }
      const rawName = req.body.name.toLowerCase().trim();
      const rawTitle = (req.body.title ?? '').trim();
      const rawTemplate = (req.body.template ?? 'explainer').toLowerCase().trim();
      if (rawTitle.length > 120 || /[\x00-\x1f]/.test(rawTitle)) return res.status(400).json({ error: 'Invalid project title.' });

      const slug = assertValidSlug(rawName);
      const templateSlug = assertValidSlug(rawTemplate);
      const srcDir = resolveSafePath(TEMPLATES_DIR, templateSlug);
      const destDir = resolveSafePath(PROJECTS_DIR, slug);

      if (!fs.existsSync(srcDir)) {
        return res.status(404).json({ error: `Template "${templateSlug}" not found.` });
      }
      if (fs.existsSync(destDir)) {
        return res.status(409).json({ error: `Project "${slug}" already exists.` });
      }

      const contentByFile = ALLOWED_PROJECT_FILES.map(file => {
        const source = resolveSafePath(srcDir, file);
        if (!fs.statSync(source).isFile() || fs.statSync(source).size > 500_000) throw new Error('Invalid template file.');
        let content = fs.readFileSync(source, 'utf8');
        if (file === 'project.config.ts') {
          content = content.replace(/id:\s*'[^']+'/, () => `id: '${slug}'`);
          if (rawTitle) content = content.replace(/title:\s*'[^']+'/, () => 'title: ' + JSON.stringify(rawTitle));
        }
        return { file, content };
      });
      fs.mkdirSync(destDir);
      const created: string[] = [];
      try {
        for (const {file, content} of contentByFile) {
          const target = resolveSafePath(destDir, file);
          fs.writeFileSync(target, content, { encoding: 'utf8', flag: 'wx' });
          created.push(target);
        }
        await compileProjectCode(slug);
      } catch (err) {
        for (const file of created) fs.unlinkSync(file);
        fs.rmdirSync(destDir);
        throw err;
      }

      const projects = await listProjects();
      res.status(201).json({ id: slug, projects });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Guided projects have explicit quality/ratio settings and start silent.
  app.post('/api/guided-projects', async (req,res)=>{
    try{
      const settings=parseVideoSettings(req.body);
      let base=settings.title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,42)||'video-project';
      try{assertValidSlug(base);}catch{base='video-project';}
      const slug=assertValidSlug(base+'-'+crypto.randomUUID().slice(0,8));
      const dir=resolveSafePath(PROJECTS_DIR,slug);
      const config=makeGuidedConfig(slug,settings);
      const files={
        'project.config.ts':'export const projectConfig = '+JSON.stringify(config,null,2)+';\n',
        'scenes.ts':`import type { SceneDefinition } from '../../studio';\nexport const scenes: SceneDefinition[] = [{id:'scene-1',title:'Scene 1',duration:${settings.duration},render:({ctx,width,height})=>{ctx.fillStyle='#101215';ctx.fillRect(0,0,width,height);}}];\n`,
        'subtitles.ts':"import type { SubtitleCue } from '../../studio';\nexport const subtitles: SubtitleCue[] = [];\n"
      };
      fs.mkdirSync(dir);
      const created:string[]=[];
      try{
        for(const file of ALLOWED_PROJECT_FILES){const target=resolveSafePath(dir,file);fs.writeFileSync(target,files[file],{encoding:'utf8',flag:'wx'});created.push(target);}
        await compileProjectCode(slug);
      }catch(err){for(const target of created)fs.unlinkSync(target);fs.rmdirSync(dir);throw err;}
      res.status(201).json({id:slug,settings});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Invalid guided project.'});}
  });
  app.post('/api/projects/:slug/save-and-review',async(req,res)=>{
    try{
      const slug=assertValidSlug(req.params.slug);
      if([...renderJobs.values()].some(job=>!job.finished&&job.slug===slug))return res.status(409).json({error:'Wait for the queued or active project render to finish.'});
      let proposed=req.body?.files;
      if(updatingReference.has(slug))return res.status(409).json({error:'Wait for the active project asset job to finish.'});
      if(hasCinematicSkill(proposed)){
        const make=req.body?.make===true;
        if(make&&(voiceLabBusy||blenderBusy||renderQueue.size>0))return res.status(409).json({error:'Wait for the active voice or render job.'});
        if(make){blenderBusy=true;updatingReference.add(slug);}
        const controller=new AbortController();res.once('close',()=>{if(!res.writableEnded)controller.abort()});
        try{proposed=await prepareCinematicSkillCode(slug,proposed,make,controller.signal);}
        finally{if(make){blenderBusy=false;updatingReference.delete(slug);}}
      }
      const result=await saveProjectBundle(slug,proposed);
      if(result.trusted)return res.json(result);
      for(const [id,entry] of codeReviews)if(entry.expires<Date.now()||entry.slug===slug)codeReviews.delete(id);
      if(codeReviews.size>=32)return res.status(429).json({error:'Too many pending reviews. Try again later.'});
      const challenge=crypto.randomUUID();
      codeReviews.set(challenge,{slug,digest:result.digest,expires:Date.now()+5*60_000});
      res.json({...result,challenge});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Save failed.'});}
  });
  app.post('/api/projects/:slug/request-export-review',async(req,res)=>{
   try{
    const slug=assertValidSlug(req.params.slug),digest=bundleDigest(await compileProjectCode(slug));
    if(req.body?.digest!==digest)return res.status(409).json({error:'Code changed since preview. Save and open preview again.'});
    try{await bundleProjectCode(slug);return res.json({trusted:true,digest});}catch{}
    for(const [id,entry] of codeReviews)if(entry.expires<Date.now()||entry.slug===slug)codeReviews.delete(id);
    if(codeReviews.size>=32)return res.status(429).json({error:'Too many pending reviews. Try again later.'});
    const challenge=crypto.randomUUID();codeReviews.set(challenge,{slug,digest,expires:Date.now()+5*60_000});res.json({trusted:false,challenge,digest});
   }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Could not prepare native code review.'});}
  });
  app.post('/api/projects/:slug/approve-code',async(req,res)=>{
    try{
      const slug=assertValidSlug(req.params.slug);
      const challenge=typeof req.body?.challenge==='string'?req.body.challenge:'';
      const entry=codeReviews.get(challenge);
      if(!entry||entry.slug!==slug||entry.expires<Date.now()||entry.digest!==req.body?.digest)return res.status(409).json({error:'Review expired or code changed. Save and review again.'});
      codeReviews.delete(challenge);
      if(bundleDigest(await compileProjectCode(slug))!==entry.digest)return res.status(409).json({error:'Code changed. Review again.'});
      if(!await confirmReviewedCode(slug,entry.digest))return res.status(403).json({error:'Code saved, but approval was declined, unavailable, or timed out. Retry Review & Queue Export and check the Review video code window on the taskbar. Native export remains locked.'});
      await approveProjectDigest(slug,entry.digest);
      res.json({ok:true,digest:entry.digest});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Approval failed.'});}
  });

  app.post('/api/projects/:slug/draft',(req,res)=>{
    try{
      const slug=assertValidSlug(req.params.slug);
      if([...renderJobs.values()].some(job=>!job.finished&&job.slug===slug))return res.status(409).json({error:'Wait until the project render finishes.'});
      markProjectDraft(slug);
      res.json({ok:true});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Could not save draft.'});}
  });
  app.delete('/api/projects/:slug',(req,res)=>{
    try{
      const slug=assertValidSlug(req.params.slug);
      if(req.body?.confirm!==slug)return res.status(400).json({error:'Confirm the exact project before deleting.'});
      if([...renderJobs.values()].some(job=>!job.finished&&job.slug===slug))return res.status(409).json({error:'Wait until the project render finishes.'});
      if(updatingReference.has(slug))return res.status(409).json({error:'Wait for asset creation to finish.'});const backup=archiveProject(slug);
      for(const [id,entry] of codeReviews)if(entry.slug===slug)codeReviews.delete(id);
      res.json({ok:true,backup});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Could not delete project.'});}
  });

  app.get('/api/projects/:slug/files', (req, res) => {
    try {
      const slug = assertValidSlug(req.params.slug);
      const dir = resolveSafePath(PROJECTS_DIR, slug);
      if (!fs.existsSync(dir)) {
        return res.status(404).json({ error: `Project "${slug}" not found.` });
      }
      const files: Record<string, string> = {};
      for (const name of ALLOWED_PROJECT_FILES) {
        const full = resolveSafePath(dir, name);
        if (fs.existsSync(full) && (!fs.statSync(full).isFile() || fs.statSync(full).size > 500_000)) throw new Error('Invalid project file.');
        files[name] = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
      }
      res.json({ slug, files });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.put('/api/projects/:slug/files/:filename', async (req, res) => {
    try {
      const slug = assertValidSlug(req.params.slug);
      const filename = req.params.filename;
      if (!isAllowedProjectFile(filename)) {
        return res.status(400).json({ error: 'Only project.config.ts, scenes.ts, and subtitles.ts can be edited.' });
      }
      const content = req.body?.content;
      if (typeof content !== 'string' || content.length > 500_000) {
        return res.status(400).json({ error: 'Invalid file content.' });
      }

      if([...renderJobs.values()].some(job=>!job.finished&&job.slug===slug))return res.status(409).json({error:'Wait for the queued or active project render to finish.'});
      await saveProjectFile(slug, filename, content);

      res.json({ ok: true, slug, filename });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // The only executable project payload returned here is for an opaque, network-blocked browser worker.
  app.get('/api/projects/:slug/preview-code', async(req,res)=>{
    try{
      const slug=assertValidSlug(req.params.slug),dir=resolveSafePath(PROJECTS_DIR,slug);
      const digest=bundleDigest(await compileProjectCode(slug));let trusted=false;
      try{trusted=bundleDigest(await bundleProjectCode(slug))===digest;}catch{}
      const modules:Record<string,string>={};
      for(const name of ALLOWED_PROJECT_FILES){
       const f=resolveSafePath(dir,name);if(!fs.existsSync(f)||!fs.statSync(f).isFile()||fs.statSync(f).size>500000)throw Error('Invalid project file.');
       modules[name]=(await transform(fs.readFileSync(f,'utf8'),{loader:'ts',format:'cjs',target:'es2020',sourcefile:name})).code;
      }
      if(bundleDigest(await compileProjectCode(slug))!==digest)throw Error('Project changed; reload preview.');
      res.json({slug,digest,trusted,modules,assetDigest:readProjectImageSnapshot(slug).digest});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Could not prepare protected preview.'});}
  });
  app.post('/api/projects/:slug/preview-metadata',async(req,res)=>{
   try{if(req.body?.assetDigest!==readProjectImageSnapshot(req.params.slug).digest)throw Error('Images changed since preview. Open preview again.');await recordPreviewMetadata(req.params.slug,req.body?.digest,req.body?.config,req.body?.cues,req.body?.scenes);res.json({ok:true});}
   catch(err){res.status(409).json({error:err instanceof Error?err.message:'Could not verify preview metadata.'});}
  });
  app.get('/api/projects/:slug/bundle', async (req, res) => {
    try {
      const slug = assertValidSlug(req.params.slug);
      const code = await bundleProjectCode(slug);
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(code);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ── Templates & Assets ─────────────────────────────────────────────────────
  app.get('/api/templates', (_req, res) => {
    try {
      const entries = fs.readdirSync(TEMPLATES_DIR, { withFileTypes: true });
      const templates = entries
        .filter((e) => e.isDirectory())
        .map((e) => {
          const dir = resolveSafePath(TEMPLATES_DIR, e.name);
          const cfg = fs.readFileSync(resolveSafePath(dir, 'project.config.ts'), 'utf8');
          const titleMatch = cfg.match(/title:\s*'([^']+)'/);
          const descMatch = cfg.match(/description:\s*'([^']+)'/);
          const ratioMatch = cfg.match(/aspectRatio:\s*'([^']+)'/);
          const durMatch = cfg.match(/durationSeconds:\s*([0-9.]+)/);
          return {
            id: e.name,
            title: titleMatch?.[1] ?? e.name,
            description: descMatch?.[1] ?? '',
            aspectRatio: ratioMatch?.[1] ?? '16:9',
            durationSeconds: Number(durMatch?.[1] ?? 8),
          };
        });
      res.json({ templates });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/assets/shared-images',(req,res)=>{try{res.json({images:imageCatalogue(typeof req.query.project==='string'?assertValidSlug(req.query.project):undefined)});}catch(e){res.status(400).json({error:e instanceof Error?e.message:'Shared image library failed.'});}});
  app.get('/api/assets/shared-images/:name',(req,res)=>{try{const f=getSharedImage(req.params.name,typeof req.query.project==='string'?assertValidSlug(req.query.project):undefined);if(!f)return res.status(404).json({error:'Shared image missing.'});res.type(f.type).send(f.raw);}catch(e){res.status(400).json({error:e instanceof Error?e.message:'Shared image library failed.'});}});
  app.get('/api/assets', (_req, res) => {
    try {
      const readDirSafe = (sub: string) => {
        const dir = resolveSafePath(ASSETS_DIR, sub);
        if (!fs.existsSync(dir)) return [];
        return fs
          .readdirSync(dir)
          .filter((n) => !n.startsWith('.'))
          .map((filename) => {
            const st = fs.statSync(resolveSafePath(dir, filename));
            return { filename, sizeBytes: st.size, updatedAt: st.mtime.toISOString() };
          });
      };
      res.json({
        audio: readDirSafe('audio'),
        images: readDirSafe('images'),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ── Docs ───────────────────────────────────────────────────────────────────
  app.get('/api/docs/:docName', (req, res) => {
    const docName = req.params.docName;
    if (!ALLOWED_DOCS.has(docName)) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    try {
      const fullPath = resolveSafePath(DOCS_DIR, docName);
      if (!fs.existsSync(fullPath)) {
        return res.status(404).json({ error: 'Document file missing.' });
      }
      res.json({ name: docName, content: fs.readFileSync(fullPath, 'utf8') });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ── Outputs (MP4 Files) ────────────────────────────────────────────────────
  app.get('/api/outputs', (_req, res) => {
    try {
      res.json({ outputs: listOutputFiles() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/outputs/:filename', (req, res) => {
    try {
      const filename = req.params.filename;
      if (!validOutputFilename(filename)) {
        return res.status(400).json({ error: 'Invalid filename.' });
      }
      const full = resolveSafePath(OUTPUT_DIR, filename);
      if (!fs.existsSync(full)) {
        return res.status(404).json({ error: 'File not found.' });
      }
      fs.unlinkSync(full);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/output/:filename', (req, res) => {
    try {
      const filename = req.params.filename;
      if (!validOutputFilename(filename)) {
        return res.status(400).send('Invalid file request.');
      }
      const full = resolveSafePath(OUTPUT_DIR, filename);
      if (!fs.existsSync(full)) {
        return res.status(404).send('Rendered MP4 not found.');
      }
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${path.basename(full)}"`);
      }
      res.type('video/mp4');
      res.sendFile(full);
    } catch {
      res.status(400).send('Bad request.');
    }
  });

  // ── Render Jobs (SSE Progress + Cancel + Recovery) ─────────────────────────
  app.get('/api/tools/blender/status',(_req,res)=>res.json({...blenderStatus(),busy:blenderBusy}));
  app.post('/api/tools/blender/render',async(req,res)=>{
    if(voiceLabBusy||blenderBusy||renderQueue.size>0)return res.status(409).json({error:'Wait for the current render to finish.'});
    blenderBusy=true;const ctrl=new AbortController();res.once('close',()=>{if(!res.writableEnded)ctrl.abort()});
    try{const result=await renderBlenderShot(req.body,ctrl.signal);if(!res.destroyed)res.type(result.type).setHeader('Content-Disposition','attachment; filename="'+result.filename+'"').send(result.bytes);}
    catch(e){if(!res.destroyed)res.status(400).json({error:e instanceof Error?e.message:'Blender render failed.'});}
    finally{blenderBusy=false;}
  });
  app.post('/api/projects/:slug/blender-clip',async(req,res)=>{
    let slug:string;try{slug=assertValidSlug(req.params.slug);if(!fs.existsSync(resolveSafePath(PROJECTS_DIR,slug)))throw Error('Project not found.');}catch(e){return res.status(400).json({error:String(e)});}
    if(voiceLabBusy||blenderBusy||renderQueue.size>0||updatingReference.has(slug))return res.status(409).json({error:'Wait for current render/upload to finish.'});
    blenderBusy=true;updatingReference.add(slug);const ctrl=new AbortController();res.once('close',()=>{if(!res.writableEnded)ctrl.abort()});
    try{const result=await renderBlenderShot(req.body,ctrl.signal,slug);if(!result.manifest)throw Error('No Blender clip generated.');markProjectDraft(slug);if(!res.destroyed)res.json({manifest:result.manifest,dialogue:result.dialogue});}
    catch(e){if(!res.destroyed)res.status(400).json({error:e instanceof Error?e.message:'Blender clip failed.'});}
    finally{blenderBusy=false;updatingReference.delete(slug);}
  });
  app.post('/api/render', async(req, res) => {
    try {
      const slug = assertValidSlug(String(req.body?.slug ?? ''));
      if(updatingReference.has(slug))return res.status(409).json({error:'Wait for reference image upload to finish.'});
      const presetRaw = req.body?.preset;
      const preset =
        presetRaw === 'draft' || presetRaw === 'balanced' || presetRaw === 'high' ? presetRaw : 'balanced';
      const fpsRaw = req.body?.fps;
      if (fpsRaw !== undefined && (!Number.isInteger(fpsRaw) || fpsRaw < 10 || fpsRaw > 60)) {
        return res.status(400).json({ error: 'Invalid frame rate.' });
      }
      const fpsOverride = fpsRaw as number | undefined;
      const codec=parseRenderCodec(req.body?.codec),performance=parsePerformanceMode(req.body?.performance);
      if(voiceLabBusy||blenderBusy)return res.status(409).json({error:'Wait for Blender to finish.'});
      if(renderQueue.size>=8)return res.status(409).json({error:'Render queue is full (8 jobs).'});
      if([...renderJobs.values()].some(job=>!job.finished&&job.slug===slug))return res.status(409).json({error:'This project already has a queued or active render.'});
      let expectedDigest:string|undefined;
      try{expectedDigest=bundleDigest(await compileProjectCode(slug));}catch{}
      if(req.body?.expectedDigest!==undefined&&req.body.expectedDigest!==expectedDigest)return res.status(409).json({error:'Code changed since preview. Save and open preview again.'});
      const expectedAssetDigest=readProjectImageSnapshot(slug).digest;
      if(req.body?.expectedAssetDigest!==undefined&&req.body.expectedAssetDigest!==expectedAssetDigest)return res.status(409).json({error:'Image assets changed since preview. Open preview again.'});
      if(voiceLabBusy||blenderBusy||renderQueue.size>=8||[...renderJobs.values()].some(job=>!job.finished&&job.slug===slug))return res.status(409).json({error:'Render already queued or queue full.'});

      const jobId = crypto.randomUUID();
      const controller = new AbortController();
      const initialEvent: RenderProgressEvent = {
        phase: 'preparing',
        percent: 1,
        frame: 0,
        totalFrames: 0,
        elapsedSeconds: 0,
        etaSeconds: 0,
        message: `Queued render for "${slug}"...`,
      };

      const job: ActiveRenderJob = {
        id: jobId,
        slug,
        controller,
        latestEvent: initialEvent,
        listeners: new Set(),
        finished: false,
      };
      renderJobs.set(jobId, job);

      // Run asynchronously in the background and stream updates over SSE
      renderQueue.enqueue(jobId,async()=>{
        if(controller.signal.aborted)throw Error('Render cancelled.');
        if(!expectedDigest||bundleDigest(await bundleProjectCode(slug))!==expectedDigest)throw Error('Project code changed or is not reviewed for native export.');
        await runRenderWorker({slug,preset,fpsOverride,codec,expectedAssetDigest,performance,signal:controller.signal,onProgress:ev=>broadcastJobEvent(job,ev)});
      })
        .catch(() => {
          if (!['error','cancelled','done'].includes(job.latestEvent.phase)) {
            broadcastJobEvent(job, { ...job.latestEvent, phase: controller.signal.aborted ? 'cancelled' : 'error',
              message: controller.signal.aborted ? 'Render cancelled.' : 'Render could not start. Check the reviewed project code and export settings.' });
          }
        })
        .finally(() => {
          job.finished = true;
          setTimeout(() => renderJobs.delete(jobId), 5 * 60 * 1000).unref();
          const finished = [...renderJobs.values()].filter(item => item.finished);
          for (const old of finished.slice(0, Math.max(0, finished.length - 20))) renderJobs.delete(old.id);
        });

      res.status(202).json({ jobId, slug, preset, codec, queuePosition:renderQueue.position(jobId) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/render/jobs',(_req,res)=>res.json([...renderJobs.values()].map(j=>({id:j.id,slug:j.slug,finished:j.finished,position:renderQueue.position(j.id),event:j.latestEvent}))));
  app.get('/api/render/:jobId/stream', (req, res) => {
    const job = renderJobs.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Render job not found.' });
    }

    if (job.listeners.size >= 8) return res.status(429).json({ error: 'Too many listeners.' });
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const send = (ev: RenderProgressEvent) => {
      if (!res.write(`data: ${JSON.stringify(ev)}\n\n`)) {
        res.end();
        return;
      }
      if (ev.phase === 'done' || ev.phase === 'error' || ev.phase === 'cancelled') {
        res.end();
      }
    };

    send(job.latestEvent);
    if (job.finished) return;

    job.listeners.add(send);
    res.on('close', () => {
      job.listeners.delete(send);
    });
  });

  app.post('/api/render/:jobId/cancel', (req, res) => {
    const job = renderJobs.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Render job not found.' });
    }
    job.controller.abort();if(renderQueue.cancelQueued(job.id)){broadcastJobEvent(job,{...job.latestEvent,phase:"cancelled",message:"Queued render cancelled."});}
    res.json({ ok: true });
  });

  // ── Vite Middleware (dev) or Static Dist (prod) ────────────────────────────
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API route.' }));
  // Only the fixed iframe document is embeddable; the rest of the app stays DENY.
  app.get('/studio-preview-sandbox',(_req,res)=>{
    try{
     const f=resolveSafePath(ROOT_DIR,'dist','studio-preview-sandbox.js'),script=fs.readFileSync(f,'utf8').replace(/\r\n?/g,'\n');
     if(script.length>20000||/<\/script/i.test(script))throw Error('Invalid protected preview host.');
     const hash=crypto.createHash('sha256').update(script).digest('base64');
     res.setHeader('X-Frame-Options','SAMEORIGIN');
     res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'sha256-"+hash+"' blob: 'unsafe-eval'; worker-src blob:; connect-src 'none'; img-src blob: data:; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; sandbox allow-scripts");
     res.type('html').send('<!doctype html><meta charset="utf-8"><title>Protected Studio preview</title><script>'+script+'</script>');
    }catch{res.status(503).end();}
  });
  app.get('/studio-preview-worker.js',(_req,res)=>{
    try{res.type('js').sendFile(resolveSafePath(ROOT_DIR,'dist','studio-preview-worker.js'));}
    catch{res.status(503).end();}
  });
  // Deny raw project/backend/secret paths before Vite or static fallback can handle them.
  app.use((req, res, next) => {
    try {
      let value = req.path;
      for (let i=0;i<3 && value.includes('%');i++) value = decodeURIComponent(value);
      const parts = value.replace(/\\/g,'/').toLowerCase().split('/').filter(Boolean);
      if (parts.some(part => ['projects','templates','scripts','docs','output','voice-runtime','.git','.aistudio','server.ts','vite.config.ts','.studio-trust.json','.license-owner','.studio-license','standard-pro-video-studio-license-generator.html'].includes(part) ||
          part.startsWith('.env') || part.startsWith('.stage-') || part.startsWith('.security-test-') || /\.(zip|key|pem|crt)$/.test(part))) {
        return res.status(403).send('Not served directly by Studio.');
      }
      next();
    } catch { res.status(400).send('Invalid request path.'); }
  });
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = (err as {status?: number})?.status;
    res.status(status === 413 ? 413 : 400).json({error: status === 413 ? 'Request too large.' : 'Invalid request.'});
  });
  if (production) {
    const distDir = resolveSafePath(ROOT_DIR, 'dist');
    app.use((req, res, next) => {
      try {
        const parts = decodeURIComponent(req.path).split('/').filter(Boolean);
        resolveSafePath(distDir, ...parts);
        next();
      } catch { res.status(400).send('Invalid static path.'); }
    });
    app.use(express.static(distDir, { dotfiles: 'deny' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, cors: false, fs: {
        strict: true,
        allow: [ROOT_DIR],
        deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.aistudio/**', '**/.studio-trust.json','**/.license-owner/**','**/.studio-license/**','**/Standard-Pro-Video-Studio-License-Generator.html', '**/projects/**', '**/voice-runtime/**', '**/templates/**', '**/output/**', '**/scripts/**', '**/server.ts', '**/*.zip']
      } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = validStudioPort(process.env.PORT);
  const server = app.listen(port, '127.0.0.1', () => {
    console.log(`Standard Pro Video Studio running at http://127.0.0.1:${port}`);
  });
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  server.maxHeadersCount = 80;
  server.on('error', () => { console.error('Studio listener failed.'); process.exitCode = 1; });
}

createApp().catch((err) => {
  console.error('Failed to start Standard Pro Video Studio:', err);
  process.exit(1);
});



