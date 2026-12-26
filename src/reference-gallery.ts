import {MAX_REFERENCE_BYTES,MAX_REFERENCE_IMAGES,referenceSlot} from '../studio/reference';
export type ReferenceEntry={slot:number;blob:Blob};
export async function fetchReferenceGallery(slug:string):Promise<ReferenceEntry[]>{
 const base='/api/projects/'+encodeURIComponent(slug)+'/references';
 const r=await fetch(base,{cache:'no-store'});if(!r.ok)throw Error('Unable to load reference gallery.');
 const data=await r.json();if(!Array.isArray(data.slots)||data.slots.length>MAX_REFERENCE_IMAGES)throw Error('Invalid reference gallery.');
 const slots=data.slots.map(referenceSlot);if(new Set(slots).size!==slots.length)throw Error('Invalid duplicate reference slot.');
 const gallery:ReferenceEntry[]=[];
 for(const slot of slots){
  const response=await fetch(base+'/'+slot,{cache:'no-store'});if(!response.ok)throw Error('Could not load reference '+slot+'.');
  const blob=await response.blob();if(blob.type!=='image/png'||blob.size>MAX_REFERENCE_BYTES)throw Error('Invalid reference '+slot+'.');
  gallery.push({slot,blob});
 }
 return gallery;
}
export async function saveReferenceSlot(slug:string,slot:number,b:Blob){
 const r=await fetch('/api/projects/'+encodeURIComponent(slug)+'/references/'+referenceSlot(slot),{method:'POST',headers:{'Content-Type':'image/png','X-Standard-Pro-Studio':'1'},body:b});
 if(!r.ok)throw Error((await r.json()).error||'Could not save reference.');
}
export async function deleteReferenceSlot(slug:string,slot:number){
 const r=await fetch('/api/projects/'+encodeURIComponent(slug)+'/references/'+referenceSlot(slot),{method:'DELETE',headers:{'X-Standard-Pro-Studio':'1'}});
 if(!r.ok)throw Error((await r.json()).error||'Could not remove reference.');
}

export type StreamedImageEntry={name:string;streamed:true;size:number;type:'image/png';width:number;height:number;sha256:string};
export type SharedImageEntry={name:string;blob:Blob}|StreamedImageEntry;
export async function fetchStreamedPage(slug:string,entry:StreamedImageEntry){const r=await fetch('/api/assets/shared-images/'+encodeURIComponent(entry.name)+'?project='+encodeURIComponent(slug),{cache:'no-store'});if(!r.ok)throw Error('Generated page missing: '+entry.name);const blob=await r.blob();if(blob.size!==entry.size||blob.type!==entry.type)throw Error('Generated page changed: '+entry.name);const hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');if(hex!==entry.sha256)throw Error('Generated page changed: '+entry.name);return blob;}
export async function fetchSharedImages(slug?:string):Promise<SharedImageEntry[]>{
 const base='/api/assets/shared-images',query=slug?'?project='+encodeURIComponent(slug):'',r=await fetch(base+query,{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Shared image list failed.');
 if(!Array.isArray(d.images)||d.images.length>1600)throw Error('Invalid shared image list.');
 const images:SharedImageEntry[]=[];let total=0;
 for(const entry of d.images){
  if(typeof entry.name!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_. -]{0,120}\.(png|jpe?g|webp)$/i.test(entry.name)||images.some(i=>i.name===entry.name))throw Error('Invalid shared image name.');
  if(entry.streamed===true){if(!slug||!/^shot-[0-9a-f]{16}-[0-9]+\.png$/.test(entry.name)||!Number.isInteger(entry.size)||entry.size<33||entry.size>20*1024*1024||entry.type!=='image/png'||!Number.isInteger(entry.width)||!Number.isInteger(entry.height)||entry.width<1||entry.height<1||entry.width>3840||entry.height>3840||!(/^[a-f0-9]{64}$/).test(entry.sha256))throw Error('Invalid generated page catalogue.');images.push(entry);continue;}
  const response=await fetch(base+'/'+encodeURIComponent(entry.name)+query,{cache:'no-store'});if(!response.ok)throw Error('Missing shared image: '+entry.name);
  const blob=await response.blob();if(blob.size!==entry.size||blob.size>20*1024*1024||(total+=blob.size)>100*1024*1024||blob.type!==entry.type)throw Error('Invalid or changed shared image: '+entry.name);
  images.push({name:entry.name,blob});
 }
 return images;
}