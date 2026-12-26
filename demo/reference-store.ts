import {MAX_REFERENCE_IMAGES,referenceSlot} from '../studio/reference';
import type {ReferenceEntry} from '../src/reference-gallery';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open('standard-pro-video-studio-references',1);r.onupgradeneeded=()=>r.result.createObjectStore('images');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transaction<T>(mode:IDBTransactionMode,fn:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await open();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction('images',mode),r=fn(tx.objectStore('images'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
function normalize(value:unknown):ReferenceEntry[]{if(value instanceof Blob)return [{slot:1,blob:value}];if(!Array.isArray(value))return [];return value.filter(e=>e&&Number.isInteger(e.slot)&&e.slot>=1&&e.slot<=MAX_REFERENCE_IMAGES&&e.blob instanceof Blob).slice(0,MAX_REFERENCE_IMAGES);}
export async function loadDemoReferences(id:string):Promise<ReferenceEntry[]>{return normalize(await transaction('readonly',s=>s.get(id)));}
async function mutate(id:string,update:(prev:ReferenceEntry[])=>ReferenceEntry[]){
 const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite'),store=tx.objectStore('images'),r=store.get(id);r.onsuccess=()=>{try{store.put(update(normalize(r.result)),id)}catch(e){tx.abort();reject(e)}};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
}
export async function saveDemoReference(id:string,slot:number,blob:Blob){const n=referenceSlot(slot);await mutate(id,prev=>[...prev.filter(e=>e.slot!==n),{slot:n,blob}].sort((a,b)=>a.slot-b.slot));}
export async function removeDemoReference(id:string,slot?:number){if(slot===undefined){await transaction('readwrite',s=>s.delete(id));return;}const n=referenceSlot(slot);await mutate(id,prev=>prev.filter(e=>e.slot!==n));}
