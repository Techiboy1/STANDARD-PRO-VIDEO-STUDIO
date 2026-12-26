import type {StudioCanvasContext} from './types';
export const BLENDER_ATLAS_PIXEL_LIMIT=6_000_000_000;
export type BlenderClipManifest={width:number;height:number;fps:24|30;frameCount:number;columns:number;rows:number;pages:string[]};
export function atlasLayout(w:number,h:number){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>3840||h>3840)throw Error('Invalid shot frame dimensions.');const columns=Math.floor(3840/w),rows=Math.floor(3840/h);return{columns,rows,perPage:columns*rows}}
export function atlasPixels(w:number,h:number,frames:number){const {columns,rows,perPage}=atlasLayout(w,h);if(!Number.isInteger(frames)||frames<1||frames>120)throw Error('Invalid Blender shot length.');return Math.floor(frames/perPage)*columns*w*rows*h+(frames%perPage?columns*w*Math.ceil((frames%perPage)/columns)*h:0)}
export function assertAtlasBudget(w:number,h:number,frames:number,existing:number){if(!Number.isFinite(existing)||existing<0||existing+atlasPixels(w,h,frames)>BLENDER_ATLAS_PIXEL_LIMIT)throw Error('This project exceeds its generated image disk-cache limit. Use fewer shots or a lower source resolution.');}
export function validateBlenderClipManifest(value:unknown):BlenderClipManifest{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid Blender clip manifest.');
 const m=value as BlenderClipManifest;
 if(![m.width,m.height,m.frameCount,m.columns,m.rows].every(x=>Number.isInteger(x)&&x>0)||m.width*m.columns>3840||m.height*m.rows>3840||m.frameCount>120||![24,30].includes(m.fps)||!Array.isArray(m.pages)||m.pages.length!==Math.ceil(m.frameCount/(m.columns*m.rows))||new Set(m.pages).size!==m.pages.length||m.pages.some(s=>typeof s!=='string'||!/^shot-[0-9a-f]{16}-[0-9]+\.png$/.test(s)))throw Error('Invalid Blender clip manifest.');
 return m;
}
export function blenderClipFrameIndex(m:BlenderClipManifest,time:number,loop=false){if(!Number.isFinite(time))throw Error('Invalid Blender clip time.');const i=Math.max(0,Math.floor(time*m.fps+1e-8));return loop?i%m.frameCount:Math.min(m.frameCount-1,i);}
export function drawBlenderClipFrame(ctx:StudioCanvasContext,assets:Record<string,unknown>|undefined,raw:BlenderClipManifest,time:number,x:number,y:number,width:number,height:number,loop=false){
 const m=validateBlenderClipManifest(raw);if(![x,y,width,height].every(Number.isFinite)||width<=0||height<=0)throw Error('Invalid clip destination.');
 const i=blenderClipFrameIndex(m,time,loop),perPage=m.columns*m.rows,page=Math.floor(i/perPage),tile=i%perPage,img=assets?.[m.pages[page]];
 if(!img||!ctx.drawImage)throw Error('Missing Blender shot asset: '+m.pages[page]);
 // Canvas and native NAPI support the same 9-argument source crop contract.
 const draw=ctx.drawImage as unknown as (image:unknown,sx:number,sy:number,sw:number,sh:number,dx:number,dy:number,dw:number,dh:number)=>void;
 draw.call(ctx,img,(tile%m.columns)*m.width,Math.floor(tile/m.columns)*m.height,m.width,m.height,x,y,width,height);
}
