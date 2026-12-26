import { renderProjectToMp4 } from './render-core';
import type { RenderProgressEvent } from './render-core';

import {parsePerformanceMode} from '../studio/performance';
import {parseRenderCodec} from './render-settings';
const slug=process.argv[2] ?? '';
const preset=process.argv[3] as 'draft'|'balanced'|'high';
const fps=process.argv[4] ? Number(process.argv[4]) : undefined;
const controller=new AbortController();
const send=(event:RenderProgressEvent)=>{ if(process.connected) process.send?.(event); };
process.on('message', msg=>{if(msg==='cancel')controller.abort();});
process.on('disconnect',()=>controller.abort());
try {
  if (!process.connected) throw new Error('Render worker must be launched by Studio.');
  await renderProjectToMp4({slug,preset,fpsOverride:fps,codec:parseRenderCodec(process.argv[5]),expectedAssetDigest:process.argv[6]||undefined,performance:parsePerformanceMode(process.argv[7]),signal:controller.signal,onProgress:send});
} catch {
  process.exitCode=1;
} finally {
  if(process.connected)process.disconnect?.();
}
