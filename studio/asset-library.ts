import {parseObjMesh} from './cinematic';
export interface ObjAsset{id:string;name:string;obj:string}
export function validateObjAsset(raw:unknown):ObjAsset{
 const a=raw as ObjAsset;if(!a||typeof a.id!=='string'||!/^[a-zA-Z][A-Za-z0-9_]{0,39}$/.test(a.id)||typeof a.name!=='string'||a.name.length<1||a.name.length>100||typeof a.obj!=='string'||new TextEncoder().encode(a.obj).length>100_000)throw Error('Invalid reusable OBJ asset (100 KB maximum).');
 parseObjMesh(a.obj);return {id:a.id,name:a.name,obj:a.obj};
}
export function insertObjAsset(code:string,raw:unknown):string{
 const a=validateObjAsset(raw),binding='studioAsset_'+a.id,alias='studioParse_'+a.id;
 if(code.includes(binding)||code.includes(alias))throw Error('This asset is already available in the code.');
 if(!/\bexport\s+(?:const|let|var)\s+scenes\b/.test(code))throw Error('Open complete TypeScript video code first.');
 const updated="import {parseObjMesh as "+alias+"} from '../../studio';\nconst "+binding+"="+alias+"("+JSON.stringify(a.obj)+");\n"+code;
 if(new TextEncoder().encode(updated).length>480_000)throw Error('Adding this mesh would exceed the project source limit.');
 return updated;
}
