// Each generated PNG page is decoded only when the current frame needs it.
export const DISK_PAGE_MAX=1536, DISK_PAGE_BYTES=2*1024*1024*1024, DISK_PAGE_RESIDENT=4;
export const DISK_PAGE_NAME=/^shot-[0-9a-f]{16}-[0-9]+\.png$/;
class PageNeeded extends Error{constructor(readonly name:string){super('Loading generated page '+name);}}
export class DiskPageCache<T>{
 private readonly names:Set<string>;
 private readonly resident=new Map<string,T>();
 private used:Set<string>|null=null;
 constructor(names:readonly string[],private readonly load:(name:string)=>Promise<T>,private readonly release:(value:T)=>void=()=>{}){
  if(names.length>DISK_PAGE_MAX||new Set(names).size!==names.length)throw Error('Invalid generated page catalogue.');
  this.names=new Set(names);
 }
 get size(){return this.resident.size;}
 attach(assets:Record<string,unknown>){
  for(const name of this.names){if(Object.hasOwn(assets,name))throw Error('Duplicate generated image: '+name);
   Object.defineProperty(assets,name,{enumerable:false,configurable:false,get:()=>{
    if(!this.used)throw Error('Generated frames must be loaded within a render frame.');
    this.used.add(name);if(this.used.size>DISK_PAGE_RESIDENT)throw Error('A frame may use at most four generated image pages.');
    const v=this.resident.get(name);if(v===undefined)throw new PageNeeded(name);
    this.resident.delete(name);this.resident.set(name,v);return v;
   }});
  }
  return assets;
 }
 clear(){for(const v of this.resident.values())this.release(v);this.resident.clear();}
 async frame<R>(draw:()=>R,reset:()=>void=()=>{}):Promise<R>{
  if(this.used)throw Error('Concurrent generated frames are not supported.');
  this.used=new Set();
  try{for(;;){try{return draw();}catch(e){
   if(!(e instanceof PageNeeded)||!this.names.has(e.name))throw e;
   if(this.resident.size>=DISK_PAGE_RESIDENT){const evict=[...this.resident.keys()].find(n=>!this.used!.has(n));if(!evict)throw Error('A frame may use at most four generated image pages.');this.release(this.resident.get(evict)!);this.resident.delete(evict);}
   const v=await this.load(e.name);this.resident.set(e.name,v);reset();
  }}}finally{this.used=null;}
 }
}

