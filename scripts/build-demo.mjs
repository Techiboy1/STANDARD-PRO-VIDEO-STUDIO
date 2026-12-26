import {build} from 'esbuild';import fs from 'node:fs';import path from 'node:path';
const root=process.cwd();const demo=path.join(root,'demo');
await build({entryPoints:[path.join(demo,'preview-worker.ts')],outfile:path.join(demo,'public','preview-worker.js'),bundle:true,define:{__STUDIO_DESKTOP_PREVIEW__:'false'},format:'iife',platform:'browser',target:'es2020',minify:true,legalComments:'none'});
fs.copyFileSync(path.join(root,'public','studio-mark.svg'),path.join(demo,'public','studio-mark.svg'));


