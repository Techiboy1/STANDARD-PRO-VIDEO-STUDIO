import express from 'express';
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
import { isLocalStudioRequest, validOutputFilename, validStudioPort } from './scripts/security-policy';
import { saveProjectFile, compileProjectCode, saveProjectBundle, approveProjectDigest, bundleDigest } from './scripts/project-loader';
import { parseVideoSettings, makeGuidedConfig } from './studio/project-settings';
import { confirmReviewedCode } from './scripts/native-code-approval';
import { checkGitHubRelease } from './scripts/github-updates';

interface ActiveRenderJob {
  id: string;
  slug: string;
  controller: AbortController;
  latestEvent: RenderProgressEvent;
  listeners: Set<(ev: RenderProgressEvent) => void>;
  finished: boolean;
}

const renderJobs = new Map<string, ActiveRenderJob>();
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

  // ── Health / Environment Check ─────────────────────────────────────────────
  app.get('/api/health-check', (_req, res) => {
    const ffmpeg = spawnSync('ffmpeg', ['-version'], { shell: false, encoding: 'utf8', windowsHide: true, timeout: 5000, maxBuffer: 128 * 1024 });
    const ffprobe = spawnSync('ffprobe', ['-version'], { shell: false, encoding: 'utf8', windowsHide: true, timeout: 5000, maxBuffer: 128 * 1024 });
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
      const result=spawnSync('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-f',formats[ext],'-show_entries','stream=codec_type','-of','json',staged],{shell:false,windowsHide:true,timeout:15000,maxBuffer:128*1024,encoding:'utf8'});
      if(result.status!==0||!JSON.parse(result.stdout??'{}').streams?.some((s:{codec_type:string})=>s.codec_type==='audio'))throw new Error('File is not valid supported audio.');
      fs.renameSync(staged,resolveSafePath(dir,name));staged=undefined;
      res.status(201).json({filename:name});
    }catch{res.status(400).json({error:'Audio import failed. Use a valid WAV, MP3, M4A, AAC, FLAC or OGG under 100 MB.'});}
    finally{if(staged&&fs.existsSync(staged))fs.unlinkSync(staged);}
  });
  app.get('/audio/:filename',(req,res)=>{
    try{
      const name=req.params.filename;
      if(name.length>200||!(/\.(wav|mp3|m4a|aac|flac|ogg)$/i.test(name)))return res.status(400).end();
      const file=resolveSafePath(resolveSafePath(ASSETS_DIR,'audio'),name);
      if(!fs.existsSync(file)||!fs.statSync(file).isFile())return res.status(404).end();
      res.sendFile(file);
    }catch{res.status(400).end();}
  });


  app.get('/api/updates', async (_req,res)=>{
    try{
      const manifest=JSON.parse(fs.readFileSync(resolveSafePath(ROOT_DIR,'package.json'),'utf8'));
      res.json(await checkGitHubRelease(manifest.version));
    }catch{res.status(503).json({error:'Could not check official GitHub releases. Internet is only needed for updates.'});}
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
      const result=await saveProjectBundle(slug,req.body?.files);
      if(result.trusted)return res.json(result);
      for(const [id,entry] of codeReviews)if(entry.expires<Date.now()||entry.slug===slug)codeReviews.delete(id);
      if(codeReviews.size>=32)return res.status(429).json({error:'Too many pending reviews. Try again later.'});
      const challenge=crypto.randomUUID();
      codeReviews.set(challenge,{slug,digest:result.digest,expires:Date.now()+5*60_000});
      res.json({...result,challenge});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Save failed.'});}
  });
  app.post('/api/projects/:slug/approve-code',async(req,res)=>{
    try{
      const slug=assertValidSlug(req.params.slug);
      const challenge=typeof req.body?.challenge==='string'?req.body.challenge:'';
      const entry=codeReviews.get(challenge);
      if(!entry||entry.slug!==slug||entry.expires<Date.now()||entry.digest!==req.body?.digest)return res.status(409).json({error:'Review expired or code changed. Save and review again.'});
      codeReviews.delete(challenge);
      if(bundleDigest(await compileProjectCode(slug))!==entry.digest)return res.status(409).json({error:'Code changed. Review again.'});
      if(!await confirmReviewedCode(slug,entry.digest))return res.status(403).json({error:'Native approval declined or unavailable. Code is saved but not executable.'});
      await approveProjectDigest(slug,entry.digest);
      res.json({ok:true,digest:entry.digest});
    }catch(err){res.status(400).json({error:err instanceof Error?err.message:'Approval failed.'});}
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

      await saveProjectFile(slug, filename, content);

      res.json({ ok: true, slug, filename });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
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
  app.post('/api/render', (req, res) => {
    try {
      const slug = assertValidSlug(String(req.body?.slug ?? ''));
      const presetRaw = req.body?.preset;
      const preset =
        presetRaw === 'draft' || presetRaw === 'balanced' || presetRaw === 'high' ? presetRaw : 'balanced';
      const fpsRaw = req.body?.fps;
      if (fpsRaw !== undefined && (!Number.isInteger(fpsRaw) || fpsRaw < 10 || fpsRaw > 60)) {
        return res.status(400).json({ error: 'Invalid frame rate.' });
      }
      const fpsOverride = fpsRaw as number | undefined;
      if ([...renderJobs.values()].some(job => !job.finished)) {
        return res.status(409).json({ error: 'Only one render can run at a time.' });
      }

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
      runRenderWorker({
        slug,
        preset,
        fpsOverride,
        signal: controller.signal,
        onProgress: (ev) => broadcastJobEvent(job, ev),
      })
        .catch(() => {
          if (!['error','cancelled','done'].includes(job.latestEvent.phase)) {
            broadcastJobEvent(job, { ...job.latestEvent, phase: controller.signal.aborted ? 'cancelled' : 'error',
              message: controller.signal.aborted ? 'Render cancelled.' : 'Render could not start.' });
          }
        })
        .finally(() => {
          job.finished = true;
          setTimeout(() => renderJobs.delete(jobId), 5 * 60 * 1000).unref();
          const finished = [...renderJobs.values()].filter(item => item.finished);
          for (const old of finished.slice(0, Math.max(0, finished.length - 20))) renderJobs.delete(old.id);
        });

      res.status(202).json({ jobId, slug, preset });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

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
    job.controller.abort();
    res.json({ ok: true });
  });

  // ── Vite Middleware (dev) or Static Dist (prod) ────────────────────────────
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API route.' }));
  // Deny raw project/backend/secret paths before Vite or static fallback can handle them.
  app.use((req, res, next) => {
    try {
      let value = req.path;
      for (let i=0;i<3 && value.includes('%');i++) value = decodeURIComponent(value);
      const parts = value.replace(/\\/g,'/').toLowerCase().split('/').filter(Boolean);
      if (parts.some(part => ['projects','templates','scripts','docs','output','.git','.aistudio','server.ts','vite.config.ts','.studio-trust.json'].includes(part) ||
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
        deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.aistudio/**', '**/.studio-trust.json', '**/projects/**', '**/templates/**', '**/output/**', '**/scripts/**', '**/server.ts', '**/*.zip']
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
