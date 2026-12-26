import type {StudioCanvasContext} from './types';
export const MAX_REFERENCE_IMAGES=20;
export const MAX_REFERENCE_BYTES=12*1024*1024;
export function referenceSlot(value:unknown):number{
 const s=typeof value==='number'&&Number.isInteger(value)?String(value):typeof value==='string'?value:'';
 if(!/^(?:[1-9]|1[0-9]|20)$/.test(s))throw Error('Reference image slot must be 1 to 20.');
 return Number(s);
}
/** Stable numbered slots. The old singular alias points at the first available image. */
export function referenceAssets(images:readonly unknown[]):Record<string,unknown>{
 const references=Array.from({length:MAX_REFERENCE_IMAGES},(_,i)=>images[i]??null);
 return {references,reference:references.find(Boolean)};
}
/** Draw selected image, optional slot is 1-based. No image generation or recognition. */
export function drawReferenceImage(ctx:StudioCanvasContext,assets:Record<string,unknown>|undefined,x:number,y:number,w:number,h:number,fit:'contain'|'cover'='contain',slot?:number):boolean{
 const refs=assets?.references;
 const image=(slot===undefined?assets?.reference:Array.isArray(refs)?refs[referenceSlot(slot)-1]:slot===1?assets?.reference:null) as {width:number;height:number}|undefined;
 if(!image||!ctx.drawImage||!Number.isFinite(image.width)||!Number.isFinite(image.height)||image.width<=0||image.height<=0||![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)return false;
 const scale=fit==='cover'?Math.max(w/image.width,h/image.height):Math.min(w/image.width,h/image.height);
 const iw=image.width*scale,ih=image.height*scale;
 ctx.save();try{ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(image,x+(w-iw)/2,y+(h-ih)/2,iw,ih);}finally{ctx.restore();}
 return true;
}

/** Use this for a required image; drawReferenceImage remains intentionally optional. */
export function requireReferenceImage(ctx:StudioCanvasContext,assets:Record<string,unknown>|undefined,x:number,y:number,w:number,h:number,fit:'contain'|'cover'='contain',slot=1):void{
 if(!drawReferenceImage(ctx,assets,x,y,w,h,fit,slot))throw Error('Required reference image #'+slot+' is missing or invalid.');
}