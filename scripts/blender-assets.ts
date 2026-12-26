import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {createCanvas,loadImage} from '@napi-rs/canvas';import {PROJECTS_DIR,assertValidSlug,resolveSafePath} from './project-loader';import {atlasLayout,assertAtlasBudget,type BlenderClipManifest} from '../studio/blender-clip';import {DISK_PAGE_MAX,DISK_PAGE_BYTES,DISK_PAGE_NAME} from '../studio/disk-page-cache';
export type BlenderPage={name:string;size:number;width:number;height:number;type:'image/png'};
function folder(slug:string){return resolveSafePath(PROJECTS_DIR,assertValidSlug(slug),'blender-assets');}
function pageFile(slug:string,name:string){if(!DISK_PAGE_NAME.test(name))throw Error('Invalid Blender page name.');return resolveSafePath(folder(slug),name.slice(0,21),name);}
function inspect(name:string,f:string):BlenderPage{
 const s=fs.statSync(f);if(!s.isFile()||s.size<33||s.size>20*1024*1024)throw Error('Invalid generated page size.');
 const fd=fs.openSync(f,'r');const head=Buffer.alloc(24);try{if(fs.readSync(fd,head,0,24,0)!==24||head.readUInt32BE(0)!==0x89504e47||head.toString('ascii',12,16)!=='IHDR')throw Error('Invalid Blender PNG.');}finally{fs.closeSync(fd)}
 const width=head.readUInt32BE(16),height=head.readUInt32BE(20);if(width<1||height<1||width>3840||height>3840)throw Error('Invalid Blender page dimensions.');
 return {name,size:s.size,width,height,type:'image/png'};
}
export function listBlenderAssets(slug:string):BlenderPage[]{
 const root=folder(slug);if(!fs.existsSync(root))return [];
 const out:BlenderPage[]=[];let bytes=0,pixels=0;
 for(const d of fs.readdirSync(root).filter(n=>/^shot-[0-9a-f]{16}$/.test(n)).sort()){
  const dir=resolveSafePath(root,d);if(!fs.statSync(dir).isDirectory())throw Error('Invalid Blender asset directory.');
  for(const name of fs.readdirSync(dir).sort()){
   if(!name.startsWith(d+'-')||!DISK_PAGE_NAME.test(name))throw Error('Invalid Blender asset file.');
   const page=inspect(name,resolveSafePath(dir,name));if((bytes+=page.size)>DISK_PAGE_BYTES||(pixels+=page.width*page.height)>6_000_000_000||out.length>=DISK_PAGE_MAX)throw Error('Generated pages exceed the local project storage limit.');out.push(page);
  }
 }return out;
}
export function readBlenderPage(slug:string,name:string){const f=pageFile(slug,name),info=inspect(name,f),raw=fs.readFileSync(f);if(raw.length!==info.size)throw Error('Generated page changed while reading.');return {...info,raw};}
export function projectBlenderPixels(slug:string){return listBlenderAssets(slug).reduce((s,f)=>s+f.width*f.height,0)}
export async function saveBlenderAtlas(slug:string,dir:string,width:number,height:number,fps:24|30,count:number,signal:AbortSignal):Promise<BlenderClipManifest>{
 const existing=listBlenderAssets(slug);assertAtlasBudget(width,height,count,existing.reduce((s,f)=>s+f.width*f.height,0));const root=folder(slug);
 const project=resolveSafePath(PROJECTS_DIR,assertValidSlug(slug));if(!fs.existsSync(project)||!fs.statSync(project).isDirectory())throw Error('Project not found.');
 const {columns,rows,perPage}=atlasLayout(width,height),pages:string[]=[];let used=existing.reduce((s,f)=>s+f.size,0);
 if(existing.length+Math.ceil(count/perPage)>DISK_PAGE_MAX)throw Error('Project generated page count limit reached.');
 fs.mkdirSync(root,{recursive:true});const id='shot-'+crypto.randomBytes(8).toString('hex'),stage=resolveSafePath(root,'.stage-'+id),dest=resolveSafePath(root,id);fs.mkdirSync(stage);
 try{
 for(let page=0;page<Math.ceil(count/perPage);page++){
 if(signal.aborted)throw Error('Cancelled.');
 const n=Math.min(perPage,count-page*perPage),c=createCanvas(columns*width,Math.ceil(n/columns)*height),ctx=c.getContext('2d');
 for(let tile=0;tile<n;tile++){if(signal.aborted)throw Error('Cancelled.');const index=page*perPage+tile+1,file=path.join(dir,'frame_'+String(index).padStart(5,'0')+'.png');const img=await loadImage(file);if(img.width!==width||img.height!==height)throw Error('Invalid Blender frame dimensions.');ctx.drawImage(img,(tile%columns)*width,Math.floor(tile/columns)*height);}
 const name=id+'-'+page+'.png',raw=c.toBuffer('image/png');if(raw.length>20*1024*1024||(used+=raw.length)>DISK_PAGE_BYTES)throw Error('Generated assets exceed the 2 GB disk cache budget.');
 fs.writeFileSync(resolveSafePath(stage,name),raw,{flag:'wx'});pages.push(name);
 }
 if(signal.aborted)throw Error('Cancelled.');if(!fs.existsSync(project))throw Error('Project was moved.');fs.renameSync(stage,dest);
 return {width,height,fps,frameCount:count,columns,rows,pages};
 }finally{if(fs.existsSync(stage)&&path.dirname(fs.realpathSync(stage))===fs.realpathSync(root)&&path.basename(stage).startsWith('.stage-shot-'))fs.rmSync(stage,{recursive:true,force:true});}
}

