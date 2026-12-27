// Detached local full-setup integrity verification. This is not Windows Authenticode.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,verify} from 'node:crypto';
import {UPDATE_PUBLIC_KEY} from './studio-updater.mjs';

export const INSTALLER_NAME=/^LOCAL-Standard-Pro-Video-Studio-Setup-v((?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5}))\.exe$/;
export async function installerDigest(file) {
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size<=0)throw Error('Expected a regular installer file.');
 const h=createHash('sha256');let bytes=0;
 for await(const chunk of fs.createReadStream(file)){h.update(chunk);bytes+=chunk.length;}
 if(bytes!==stat.size||fs.statSync(file).size!==bytes)throw Error('Installer changed while hashing.');
 return {size:bytes,sha256:h.digest('hex')};
}
function decoded(value,max){
 if(typeof value!=='string'||value.length>Math.ceil(max/3)*4)throw Error('Invalid manifest encoding.');
 const b=Buffer.from(value,'base64');if(b.length>max||b.toString('base64')!==value)throw Error('Invalid manifest encoding.');return b;
}
export async function verifyInstaller(file,envelope,key=UPDATE_PUBLIC_KEY){
 const body=decoded(envelope?.payload,4096),signature=decoded(envelope?.signature,64);
 if(signature.length!==64||!verify(null,body,key,signature))throw Error('Installer manifest signature invalid.');
 const m=JSON.parse(body.toString('utf8')),name=path.basename(file),match=INSTALLER_NAME.exec(name);
 if(!match||m?.product!=='Standard Pro Video Studio'||m.schema!==1||m.kind!=='local-full-installer'||m.asset!==name||m.version!==match[1]||!Number.isSafeInteger(m.size)||m.size<=0||!(/^[a-f0-9]{64}$/).test(m.sha256)||m.distribution!=='local-evaluation')throw Error('Installer manifest metadata invalid.');
 const actual=await installerDigest(file);if(actual.size!==m.size||actual.sha256!==m.sha256)throw Error('Installer size/checksum mismatch.');
 return m;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [file,manifest]=process.argv.slice(2);if(!file||!manifest)throw Error('Usage: node installer/verify-local-setup.mjs <setup.exe> <manifest.json>');
 const m=await verifyInstaller(file,JSON.parse(fs.readFileSync(manifest,'utf8')));
 console.log(JSON.stringify({verified:true,...m,authenticode:'separate Windows signature, not verified by this manifest'},null,2));
}
