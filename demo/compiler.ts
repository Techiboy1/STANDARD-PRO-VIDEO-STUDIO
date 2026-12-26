import * as esbuild from 'esbuild-wasm';
import wasmURL from 'esbuild-wasm/esbuild.wasm?url';
import {parseDemoCode} from './model';
let init:Promise<void>|null=null;
let workerAsset:Promise<string>|null=null;
export async function compileDemo(code:string){
 if(!init)init=esbuild.initialize({wasmURL,worker:true}).catch(e=>{init=null;throw e});
 await init;
 const sources=parseDemoCode(code),modules:Record<string,string>={};
 for(const [name,source] of Object.entries(sources)){const result=await esbuild.transform(source,{loader:'ts',format:'cjs',target:'es2020',sourcefile:name});modules[name]=result.code}
 return modules;
}
export function getWorkerSource(){return workerAsset??=fetch('/preview-worker.js',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Preview engine unavailable.');return r.text()}).catch(e=>{workerAsset=null;throw e})}

