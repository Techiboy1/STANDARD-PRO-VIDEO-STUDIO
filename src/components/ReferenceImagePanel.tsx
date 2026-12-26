import {ImagePlus,Trash2,Upload} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {MAX_REFERENCE_IMAGES} from '../../studio/reference';
import type {ReferenceEntry} from '../reference-gallery';
type Props={projectId:string;disabled?:boolean;load:()=>Promise<ReferenceEntry[]>;save:(slot:number,b:Blob)=>Promise<void>;remove:(slot:number)=>Promise<void>;onBusy?:(busy:boolean)=>void;onChanged?:()=>void|Promise<void>};
async function prepare(file:File):Promise<Blob>{
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024||!file.size)throw Error('Select PNG, JPG or WebP images under 10 MB each.');
 const image=await createImageBitmap(file);
 try{
  const scale=Math.min(1,1600/Math.max(image.width,image.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Unable to prepare image.');ctx.drawImage(image,0,0,canvas.width,canvas.height);
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not convert image.')),'image/png'));
 }finally{image.close();}
}
function Thumbnail({entry,disabled,onRemove}:{entry:ReferenceEntry;disabled:boolean;onRemove:()=>void}){
 const [url,setUrl]=useState('');useEffect(()=>{const u=URL.createObjectURL(entry.blob);setUrl(u);return()=>URL.revokeObjectURL(u)},[entry.blob]);
 return <div className="rounded-lg border border-[#3B444D] overflow-hidden"><img src={url} alt={'Reference image '+entry.slot} className="w-full h-20 object-cover bg-[#101215]"/><div className="flex items-center justify-between px-2 py-1"><span className="text-xs text-[#5EEAD4]">#{entry.slot}</span><button aria-label={'Remove reference '+entry.slot} disabled={disabled} onClick={onRemove} className="text-red-400 py-1"><Trash2 size={14}/></button></div></div>
}
export function ReferenceImagePanel({projectId,disabled,load,save,remove,onBusy,onChanged}:Props){
 const [images,setImages]=useState<ReferenceEntry[]>([]),[busy,setBusy]=useState(false),[drag,setDrag]=useState(false),[message,setMessage]=useState('');
 const input=useRef<HTMLInputElement>(null),mounted=useRef(true),lock=useRef(false),version=useRef(0);
 const busyState=(value:boolean)=>{lock.current=value;setBusy(value);onBusy?.(value)};
 useEffect(()=>{mounted.current=true;const generation=++version.current;busyState(true);setMessage('');setImages([]);load().then(b=>{if(version.current===generation)setImages(b)}).catch(e=>{if(version.current===generation)setMessage(e.message||'Unable to load references.')}).finally(()=>{if(version.current===generation)busyState(false)});return()=>{version.current++;mounted.current=false;lock.current=false;onBusy?.(false);};},[projectId]);
 const select=async(files?:FileList|null)=>{
  const chosen=Array.from(files??[]);if(!chosen.length||lock.current||disabled)return;
  const free=Array.from({length:MAX_REFERENCE_IMAGES},(_,i)=>i+1).filter(slot=>!images.some(x=>x.slot===slot));
  if(chosen.length>free.length){setMessage('Only '+free.length+' image slots are available. Select fewer files or remove some.');if(input.current)input.current.value='';return;}
  const generation=version.current;busyState(true);let added=0;const errors:string[]=[];
  try{for(let i=0;i<chosen.length;i++){
   if(generation!==version.current)break;setMessage('Saving image '+(i+1)+' of '+chosen.length+'...');
   try{const b=await prepare(chosen[i]);if(generation!==version.current)break;await save(free[i],b);added++;if(generation===version.current)setImages(prev=>[...prev,{slot:free[i],blob:b}].sort((a,b)=>a.slot-b.slot));}
   catch(e){errors.push(chosen[i].name+': '+(e instanceof Error?e.message:'Could not save'));}
  }if(generation===version.current){if(added)await onChanged?.();setMessage(errors.length?added+' saved. '+errors.length+' failed. '+errors[0]:added===1?'Reference saved.':added+' references saved.');}}
  finally{if(generation===version.current){busyState(false);if(input.current)input.current.value='';}}
 };
 const clear=async(slot:number)=>{if(lock.current||disabled)return;const generation=version.current;busyState(true);try{await remove(slot);if(generation===version.current){setImages(prev=>prev.filter(x=>x.slot!==slot));await onChanged?.();setMessage('Reference '+slot+' removed.');}}catch(e){if(generation===version.current)setMessage(e instanceof Error?e.message:'Reference could not be removed.');}finally{if(generation===version.current)busyState(false);}};
 const full=images.length>=MAX_REFERENCE_IMAGES;
 return <aside className="w-full md:w-72 md:shrink-0 border-t md:border-t-0 md:border-l border-[#333A42] p-4 bg-[#1C2025] overflow-auto space-y-4">
  <div><h2 className="font-bold flex gap-2 items-center text-sm"><ImagePlus size={18} className="text-[#14B8A6]"/>Reference Images <span className="ml-auto text-xs text-[#5EEAD4]">{images.length}/20</span></h2><p className="text-xs text-[#AAB5BF] mt-1">Optional · stays with this project</p></div>
  <div onDragOver={e=>{e.preventDefault();if(!busy&&!disabled&&!full)setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);void select(e.dataTransfer.files)}} className={'border-2 border-dashed rounded-lg p-4 text-center space-y-3 '+(drag?'border-[#5EEAD4] bg-[#14B8A6]/10':'border-[#3B444D]')}>
   <Upload size={30} className="mx-auto text-[#14B8A6]"/>
   <p className="text-sm">{full?'Gallery is full':'Drag & drop images here'}</p>
   <input ref={input} aria-label="Select reference image" type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy||disabled||full} onChange={e=>void select(e.target.files)}/>
   <button type="button" disabled={busy||disabled||full} onClick={()=>input.current?.click()} className="w-full border border-[#3B444D] rounded px-2 py-2 text-xs">{busy?'Please wait...':'Browse Images'}</button>
   <p className="text-xs text-[#AAB5BF]">PNG, JPG, WebP · 10 MB each · max 20</p>
  </div>
  {images.length>0&&<div className="grid grid-cols-2 gap-2">{images.map(entry=><Thumbnail key={entry.slot} entry={entry} disabled={busy||!!disabled} onRemove={()=>void clear(entry.slot)}/>)}</div>}
  {message&&<p role="status" className="text-xs text-[#AAB5BF] break-words">{message}</p>}
  <div className="text-xs text-[#AAB5BF] space-y-2"><p>The code can use <code className="text-[#5EEAD4]">assets.reference</code> (first available image) or <code className="text-[#5EEAD4]">assets.references[0]</code> (image #1).</p><p>Draw image #2:</p><code className="block break-words text-[#5EEAD4]">drawReferenceImage(ctx, assets, 0, 0, width, height, 'cover', 2)</code><p>Image numbers stay fixed when other images are removed. Import the helper from ../../studio.</p></div>
 </aside>;
}
