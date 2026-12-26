import {build} from 'esbuild';import fs from 'node:fs';import path from 'node:path';
const root=process.cwd(),dist=path.join(root,'dist');
await build({entryPoints:[path.join(root,'demo','preview-worker.ts')],outfile:path.join(dist,'studio-preview-worker.js'),bundle:true,define:{__STUDIO_DESKTOP_PREVIEW__:'true'},format:'iife',platform:'browser',target:'es2020',minify:true,legalComments:'none'});
fs.copyFileSync(path.join(root,'demo','public','preview-sandbox.js'),path.join(dist,'studio-preview-sandbox.js'));

