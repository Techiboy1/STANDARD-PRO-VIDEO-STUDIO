import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { validateProjectBundle } from '../studio/schema';
import type { LoadedProject, ProjectConfig, SceneDefinition, SubtitleCue } from '../studio/types';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROJECTS_DIR = path.resolve(ROOT_DIR, 'projects');
export const TEMPLATES_DIR = path.resolve(ROOT_DIR, 'templates');
export const ASSETS_DIR = path.resolve(ROOT_DIR, 'assets');
export const OUTPUT_DIR = path.resolve(ROOT_DIR, 'output');
export const STUDIO_DIR = path.resolve(ROOT_DIR, 'studio');

export const ALLOWED_PROJECT_FILES = ['project.config.ts', 'scenes.ts', 'subtitles.ts'] as const;
export type AllowedProjectFile = (typeof ALLOWED_PROJECT_FILES)[number];

export const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function assertValidSlug(slug: string): string {
  if (!SLUG_REGEX.test(slug) || isReservedName(slug)) {
    throw new Error('Invalid project name. Use lowercase letters, numbers, and hyphens only.');
  }
  return slug;
}

function isReservedName(name: string): boolean {
  return /^(?:con|prn|aux|nul|com[1-9\u00b9\u00b2\u00b3]|lpt[1-9\u00b9\u00b2\u00b3])(?:\.|$)/i.test(name);
}

function assertPlainComponent(name: string): void {
  if (!name || name === '.' || name === '..' || /[<>:"/\\|?*\x00-\x1f]/.test(name) ||
      /[. ]$/.test(name) || isReservedName(name)) {
    throw new Error('Invalid file or directory name.');
  }
}

/** Refuse symlinks, junctions, hardlinked files and Windows aliases, including base ancestors. */
export function resolveSafePath(baseDir: string, ...segments: string[]): string {
  const base = path.resolve(baseDir);
  segments.forEach(assertPlainComponent);
  const resolved = path.join(base, ...segments);
  const root = path.parse(resolved).root;
  let current = root;
  for (const part of resolved.slice(root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    let stat: fs.Stats;
    try { stat = fs.lstatSync(current); }
    catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw err;
    }
    if (stat.isSymbolicLink() || (!stat.isDirectory() && (!stat.isFile() || stat.nlink > 1))) {
      throw new Error('Linked or special files are not accepted.');
    }
    const actual = fs.realpathSync.native(current);
    const normalize = (value: string) => process.platform === 'win32' ? value.toLowerCase() : value;
    if (normalize(actual) !== normalize(current)) throw new Error('Redirected file paths are not accepted.');
  }
  return resolved;
}

export function ensureStudioDirs(): void {
  for (const dir of [PROJECTS_DIR, TEMPLATES_DIR, OUTPUT_DIR, path.join(ASSETS_DIR, 'audio'), path.join(ASSETS_DIR, 'images')]) {
    resolveSafePath(dir);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function isAllowedProjectFile(filename: string): filename is AllowedProjectFile {
  return (ALLOWED_PROJECT_FILES as readonly string[]).includes(filename);
}

/** Bundles a project (config + scenes + subtitles + studio engine) into a single ESM string. */
export async function compileProjectCode(slug: string, replacement?: { filename: AllowedProjectFile; content: string } | Partial<Record<AllowedProjectFile,string>>): Promise<string> {
  const safeSlug = assertValidSlug(slug);
  const projectDir = resolveSafePath(PROJECTS_DIR, safeSlug);

  if (!fs.existsSync(projectDir)) {
    throw new Error(`Project "${safeSlug}" does not exist.`);
  }

  const sources = new Map<string, string>();
  for (const file of ALLOWED_PROJECT_FILES) {
    const filePath = resolveSafePath(projectDir, file);
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile() || fs.statSync(filePath).size > 500_000) {
      throw new Error(`Missing required file: projects/${safeSlug}/${file}`);
    }
    const override = replacement && 'filename' in replacement ? (replacement.filename === file ? replacement.content : undefined) : replacement?.[file];
    const source = override ?? fs.readFileSync(filePath, 'utf8');
    if (Buffer.byteLength(source, 'utf8') > 500_000) throw new Error('Project source is too large.');
    sources.set(filePath, source);
  }

  const entrySource = `
    export { projectConfig as config } from ${JSON.stringify(resolveSafePath(projectDir, 'project.config.ts'))};
    export { scenes } from ${JSON.stringify(resolveSafePath(projectDir, 'scenes.ts'))};
    export { subtitles } from ${JSON.stringify(resolveSafePath(projectDir, 'subtitles.ts'))};
    export { renderProjectFrame, buildTimelineSpans, synthesizeProjectAudio, encodeWav } from ${JSON.stringify(
      resolveSafePath(STUDIO_DIR, 'index.ts')
    )};
  `;

  const result = await esbuild.build({
    stdin: {
      contents: entrySource,
      resolveDir: ROOT_DIR,
      sourcefile: `${safeSlug}.entry.ts`,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    mainFields: ['module', 'main'],
    logLevel: 'silent',
    // Keep zod bundled cleanly inside the neutral ESM bundle
    external: [],
    plugins: [{
      name: 'project-import-boundary',
      setup(build) {
        build.onResolve({ filter: /.*/ }, args => {
          if (!sources.has(args.importer)) return;
          if (args.path === '../../studio' || args.path === '../../studio/index.ts') {
            return { path: resolveSafePath(STUDIO_DIR, 'index.ts') };
          }
          const sibling = args.path.startsWith('./') ? args.path.slice(2) : '';
          if (isAllowedProjectFile(sibling)) return { path: resolveSafePath(projectDir, sibling) };
          return { errors: [{ text: 'Project imports must use the local studio engine or the three project files.' }] };
        });
        build.onLoad({ filter: /\.ts$/ }, args => {
          const source = sources.get(args.path);
          if (source === undefined) return;
          return { contents: source, loader: 'ts', resolveDir: projectDir };
        });
      }
    }],
  });

  if (result.outputFiles.length === 0) {
    throw new Error(`Failed to bundle project "${safeSlug}".`);
  }

  return result.outputFiles[0].text;
}

const TRUST_FILE = path.join(ROOT_DIR, '.studio-trust.json');
export const bundleDigest = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

function readTrust(): Record<string, string> {
  const file = resolveSafePath(ROOT_DIR, '.studio-trust.json');
  if (!fs.existsSync(file)) return Object.create(null);
  const value = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid project trust file.');
  const result: Record<string, string> = Object.create(null);
  for (const [slug, digest] of Object.entries(value)) {
    assertValidSlug(slug);
    if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) throw new Error('Invalid trusted digest.');
    result[slug] = digest;
  }
  return result;
}

export function atomicWriteText(file: string, content: string): void {
  const parent = path.dirname(file);
  const target = resolveSafePath(parent, path.basename(file));
  const staging = resolveSafePath(parent, '.stage-' + crypto.randomUUID());
  try {
    fs.writeFileSync(staging, content, { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(staging, target);
  } finally {
    if (fs.existsSync(staging)) fs.unlinkSync(staging);
  }
}

/** Local CLI only. No HTTP API grants executable-code trust. */
export async function approveProjectDigest(slug: string, expected: string): Promise<void> {
  const code = await compileProjectCode(slug);
  if (bundleDigest(code) !== expected) throw new Error('Bundle changed or digest does not match. Review again.');
  const trust = readTrust();
  trust[slug] = expected;
  atomicWriteText(TRUST_FILE, JSON.stringify(trust, null, 2) + '\n');
}

export async function bundleProjectCode(slug: string): Promise<string> {
  const code = await compileProjectCode(slug);
  if (readTrust()[slug] !== bundleDigest(code)) {
    throw new Error('Project not trusted. Review the code and approve its exact digest with npm run studio:trust.');
  }
  return code;
}

const savingProjects = new Set<string>();
export async function saveProjectBundle(slug:string, files:Record<AllowedProjectFile,string>):Promise<{digest:string;trusted:boolean}> {
  assertValidSlug(slug);
  if(!files||typeof files!=='object'||Object.keys(files).length!==ALLOWED_PROJECT_FILES.length||
    ALLOWED_PROJECT_FILES.some(f=>typeof files[f]!=='string'||Buffer.byteLength(files[f])>500_000)||
    ALLOWED_PROJECT_FILES.reduce((total,f)=>total+Buffer.byteLength(files[f]),0)>450_000)throw new Error('All three code files are required (450 KB combined limit).');
  if(savingProjects.has(slug))throw new Error('Another save is already in progress.');
  savingProjects.add(slug);
  const originals = new Map<string,string>();
  const written:string[]=[];
  try{
    const dir=resolveSafePath(PROJECTS_DIR,slug);
    for(const file of ALLOWED_PROJECT_FILES){
      const full=resolveSafePath(dir,file);
      originals.set(full,fs.readFileSync(full,'utf8'));
      await checkTypeScriptSyntax(file,files[file]);
    }
    const code=await compileProjectCode(slug,files);
    for(const file of ALLOWED_PROJECT_FILES){
      const full=resolveSafePath(dir,file);
      if(originals.get(full)!==files[file]){atomicWriteText(full,files[file]);written.push(full);}
    }
    const digest=bundleDigest(code);
    if(bundleDigest(await compileProjectCode(slug))!==digest)throw new Error('Project changed during save.');
    return {digest,trusted:readTrust()[slug]===digest};
  }catch(err){
    for(const full of written.reverse())atomicWriteText(full,originals.get(full)!);
    throw err;
  }finally{savingProjects.delete(slug);}
}
export async function saveProjectFile(slug: string, filename: AllowedProjectFile, content: string): Promise<void> {
  assertValidSlug(slug);
  if (!isAllowedProjectFile(filename) || typeof content !== 'string' || Buffer.byteLength(content) > 500_000) {
    throw new Error('Invalid file content.');
  }
  if (savingProjects.has(slug)) throw new Error('Another save is already in progress.');
  savingProjects.add(slug);
  try {
    await checkTypeScriptSyntax(filename, content);
    await compileProjectCode(slug, { filename, content });
    const dir = resolveSafePath(PROJECTS_DIR, slug);
    atomicWriteText(resolveSafePath(dir, filename), content);
  } finally {
    savingProjects.delete(slug);
  }
}

/** Loads only explicitly trusted project code. Trust is not a sandbox. */
export async function loadProject(slug: string): Promise<LoadedProject> {
  const code = await bundleProjectCode(slug);
  const mod = (await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64') + '#' + bundleDigest(code))) as {
    config?: ProjectConfig;
    scenes?: SceneDefinition[];
    subtitles?: SubtitleCue[];
  };
  if (!mod.config || !Array.isArray(mod.scenes) || mod.scenes.length === 0) throw new Error('Invalid project exports.');
  const validated = validateProjectBundle(mod.config, mod.subtitles ?? []);
  if (validated.config.id !== slug || mod.scenes.length > 600 ||
      mod.scenes.some(scene => !scene || typeof scene.render !== 'function' || !Number.isFinite(scene.duration) || scene.duration <= 0)) {
    throw new Error('Invalid project scene metadata.');
  }
  const duration = mod.scenes.reduce((sum, scene) => sum + scene.duration, 0);
  if (Math.abs(duration - validated.config.durationSeconds) > 0.01) throw new Error('Scene durations must match the project duration.');
  return { config: validated.config as ProjectConfig, scenes: mod.scenes, subtitles: validated.subtitles as SubtitleCue[] };
}

/** Syntax-checks a single TypeScript file string using esbuild before saving. */
export async function checkTypeScriptSyntax(filename: string, content: string): Promise<void> {
  await esbuild.transform(content, {
    loader: 'ts',
    sourcefile: filename,
    target: 'es2022',
  });
}

export interface ProjectSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  width: number;
  height: number;
  aspectRatio: string;
  fps: number;
  durationSeconds: number;
  sceneCount: number;
  subtitleCount: number;
  musicMood: string;
  template?: string;
  updatedAt: string;
  latestOutput?: {
    filename: string;
    sizeBytes: number;
    updatedAt: string;
    url: string;
  };
  error?: string;
}

export function listOutputFiles() {
  ensureStudioDirs();
  const entries = fs.readdirSync(OUTPUT_DIR);
  const files = entries
    .filter((name) => /^[a-z0-9][a-z0-9-]{0,180}\.mp4$/i.test(name))
    .filter((name) => { try { return fs.statSync(resolveSafePath(OUTPUT_DIR, name)).isFile(); } catch { return false; } })
    .map((filename) => {
      const full = resolveSafePath(OUTPUT_DIR, filename);
      const stat = fs.statSync(full);
      return {
        filename,
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
        url: `/output/${encodeURIComponent(filename)}`,
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return files;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  ensureStudioDirs();
  const outputs = listOutputFiles();
  const results: ProjectSummary[] = [];
  for (const entry of fs.readdirSync(PROJECTS_DIR,{withFileTypes:true})) {
    if(!entry.isDirectory())continue;
    let slug:string,dir:string;
    try{slug=assertValidSlug(entry.name);dir=resolveSafePath(PROJECTS_DIR,slug);}catch{continue;}
    const latestOutput=outputs.find(o=>o.filename===slug+'-latest.mp4')??outputs.find(o=>o.filename.startsWith(slug+'-'));
    let error:string|undefined, source='', scenes='', subtitles='';
    let updatedAt=fs.statSync(dir).mtime.toISOString();
    try{
      const sources=ALLOWED_PROJECT_FILES.map(name=>{
        const file=resolveSafePath(dir,name);const st=fs.statSync(file);
        if(!st.isFile()||st.size>500_000)throw new Error('Invalid source file.');
        updatedAt=[updatedAt,st.mtime.toISOString()].sort().pop()!;
        return fs.readFileSync(file,'utf8');
      });
      [source,scenes,subtitles]=sources;
      const code=await compileProjectCode(slug);
      if(readTrust()[slug]!==bundleDigest(code))error='Saved draft. Review code and approve before preview or export.';
    }catch(err){error=err instanceof Error?err.message:'Project source could not be read.';}
    const string=(key:string)=>source.match(new RegExp('(?:["\\\']?'+key+'["\\\']?)\\s*:\\s*["\\\']([^"\\\'\\r\\n]*)["\\\']'))?.[1];
    const num=(key:string,fallback:number)=>Number(source.match(new RegExp('(?:["\\\']?'+key+'["\\\']?)\\s*:\\s*([0-9.]+)'))?.[1]??fallback);
    results.push({id:slug,title:string('title')??slug,description:string('description')??'Local video project',
      category:string('category')??'Video',width:num('width',1280),height:num('height',720),
      aspectRatio:string('aspectRatio')??'16:9',fps:num('fps',24),durationSeconds:num('durationSeconds',0),
      sceneCount:(scenes.match(/\bid\s*:/g)??[]).length,subtitleCount:(subtitles.match(/\bstart\s*:/g)??[]).length,
      musicMood:string('musicMood')??'none',template:string('template'),updatedAt,latestOutput,error});
  }
  return results.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
}
