import {createCanvas,loadImage} from '@napi-rs/canvas';
import fs from 'node:fs';
import {MAX_REFERENCE_IMAGES,referenceSlot} from '../studio/reference';
import {PROJECTS_DIR,assertValidSlug,resolveSafePath} from './project-loader';
export const REFERENCE_NAME='reference-image.png';
export function referencePath(slug:string,slot:unknown=1){
 const n=referenceSlot(slot);
 const dir=resolveSafePath(PROJECTS_DIR,assertValidSlug(slug));
 if(!fs.existsSync(dir)||!fs.statSync(dir).isDirectory())throw Error('Project not found.');
 return resolveSafePath(dir,n===1?REFERENCE_NAME:'reference-image-'+n+'.png');
}
export function referenceSlots(slug:string):number[]{return Array.from({length:MAX_REFERENCE_IMAGES},(_,i)=>i+1).filter(n=>{const f=referencePath(slug,n);return fs.existsSync(f)&&fs.statSync(f).isFile();});}
export function validateReferencePng(data:Buffer){
 if(!Buffer.isBuffer(data)||data.length<33||data.length>12*1024*1024||!data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||data.readUInt32BE(8)!==13||data.toString('ascii',12,16)!=='IHDR')throw Error('Choose a valid PNG reference image.');
 const width=data.readUInt32BE(16),height=data.readUInt32BE(20);
 if(!width||!height||width>1600||height>1600)throw Error('Reference must be at most 1600 pixels per side.');
 return {width,height};
}
export async function normalizeReferencePng(data:Buffer){
 const {width,height}=validateReferencePng(data);
 const image=await loadImage(data);
 if(image.width!==width||image.height!==height)throw Error('Invalid PNG dimensions.');
 const canvas=createCanvas(width,height);canvas.getContext('2d').drawImage(image,0,0);
 const normalized=canvas.toBuffer('image/png');validateReferencePng(normalized);return normalized;
}