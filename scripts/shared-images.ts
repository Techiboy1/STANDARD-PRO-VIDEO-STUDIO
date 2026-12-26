import {listBlenderAssets,readBlenderPage} from './blender-assets';
import {DiskPageCache,DISK_PAGE_NAME} from '../studio/disk-page-cache';
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {loadImage} from '@napi-rs/canvas';
import {ASSETS_DIR,resolveSafePath} from './project-loader';import {referencePath,referenceSlots,validateReferencePng} from './reference-image';import {referenceAssets,MAX_REFERENCE_IMAGES} from '../studio/reference';
export const SHARED_IMAGE_NAME=/^[A-Za-z0-9][A-Za-z0-9_. -]{0,120}\.(png|jpe?g|webp)$/i;
const types:Record<string,string>={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'};
type ImageEntry={name:string;raw:Buffer;type:string};
const hash=(b:Buffer)=>crypto.createHash('sha256').update(b).digest('hex');
export function readSharedImages(_slug?:string):ImageEntry[]{
 const dir=resolveSafePath(ASSETS_DIR,'images');if(!fs.existsSync(dir))return [];
 const names=fs.readdirSync(dir).filter(n=>/\.(png|jpe?g|webp)$/i.test(n)).sort();if(names.length>64)throw Error('Shared image library exceeds 64 images.');
 let total=0;return names.map(name=>{
  if(!SHARED_IMAGE_NAME.test(name)||DISK_PAGE_NAME.test(name))throw Error('Invalid or reserved shared image name: '+name);
  const f=resolveSafePath(dir,name),stat=fs.statSync(f);if(!stat.isFile()||stat.size<=0||stat.size>20*1024*1024||(total+=stat.size)>100*1024*1024)throw Error('Shared image library exceeds its size budget: '+name);
  return {name,raw:fs.readFileSync(f),type:types[path.extname(name).toLowerCase()]};
 });
}
export function imageCatalogue(slug?:string){
 const shared=readSharedImages().map(s=>({name:s.name,size:s.raw.length,type:s.type}));
 const pages=slug?listBlenderAssets(slug).map(p=>({...p,streamed:true,sha256:hash(readBlenderPage(slug,p.name).raw)})):[];
 return [...shared,...pages];
}
export function getSharedImage(name:string,slug?:string){
 if(DISK_PAGE_NAME.test(name)){if(!slug)return undefined;return readBlenderPage(slug,name);}
 return readSharedImages().find(s=>s.name===name);
}
export function readProjectImageSnapshot(slug:string){
 const refs=referenceSlots(slug).map(slot=>{const raw=fs.readFileSync(referencePath(slug,slot));const dimensions=validateReferencePng(raw);return {slot,raw,...dimensions}});
 const shared=readSharedImages(),h=crypto.createHash('sha256');
 for(const r of refs)h.update('reference:'+r.slot+':'+r.raw.length+':').update(r.raw);
 for(const s of shared)h.update('shared:'+s.name+':'+s.raw.length+':').update(s.raw);
 const pages=listBlenderAssets(slug).map(p=>{const raw=readBlenderPage(slug,p.name).raw;h.update('shared:'+p.name+':'+raw.length+':').update(raw);return {...p,sha256:hash(raw)};});
 return {refs,shared,pages,digest:h.digest('hex')};
}
export async function loadProjectImages(slug:string,expectedDigest?:string){
 const snapshot=readProjectImageSnapshot(slug);if(expectedDigest&&snapshot.digest!==expectedDigest)throw Error('Image assets changed since preview. Reopen preview before exporting.');
 const refs:unknown[]=Array(MAX_REFERENCE_IMAGES).fill(null),named:Record<string,unknown>=Object.create(null);
 for(const r of snapshot.refs){const image=await loadImage(r.raw);if(image.width!==r.width||image.height!==r.height)throw Error('Invalid reference image #'+r.slot);refs[r.slot-1]=image;}
 for(const s of snapshot.shared){let image;try{image=await loadImage(s.raw)}catch{throw Error('Invalid shared image: '+s.name);}if(!image.width||!image.height||image.width>4096||image.height>4096||image.width*image.height>3840*3840)throw Error('Shared image exceeds pixel limit: '+s.name);named[s.name]=image;}
 const pages=new Map(snapshot.pages.map(p=>[p.name,p]));
 const cache=new DiskPageCache([...pages.keys()],async name=>{const p=pages.get(name)!;const data=readBlenderPage(slug,name);if(hash(data.raw)!==p.sha256)throw Error('Generated image changed since preview: '+name);const img=await loadImage(data.raw);if(img.width!==p.width||img.height!==p.height)throw Error('Invalid generated image dimensions: '+name);return img;});
 return {assets:cache.attach(Object.assign(named,referenceAssets(refs))),digest:snapshot.digest,cache};
}

