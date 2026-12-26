import fs from 'node:fs';import path from 'node:path';import {generateKeyPairSync,sign} from 'node:crypto';import {spawnSync} from 'node:child_process';import assert from 'node:assert/strict';
export function prepareLicenseFixture(root:string,source:string){
 assert(/^\.security-(?:render|license)-test-/.test(path.basename(root)),'Only disposable security fixtures may use synthetic signing keys.');
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 for(const name of ['license-crypto.ts','license-state.ts','protect-license.ps1'])fs.copyFileSync(path.join(source,'scripts',name),path.join(root,'scripts',name));
 fs.writeFileSync(path.join(root,'scripts','license-public-key.ts'),'export const LICENSE_PUBLIC_KEY = '+JSON.stringify(publicKey.export({type:'spki',format:'pem'}))+';\n');
 const result=spawnSync(process.execPath,['--import','tsx','-e',"import {machineId} from './scripts/license-state.ts';process.stdout.write(machineId());"],{cwd:root,encoding:'utf8',windowsHide:true,timeout:20000});
 assert.equal(result.status,0,result.stderr);const mid=result.stdout.trim();assert(/^[0-9A-F]{32}$/.test(mid),'Fixture Windows identity unavailable.');
 const make=(changes:Record<string,unknown>={})=>{const data={v:1,product:'standard-pro-video-studio',mid,iat:Date.now()-1000,exp:Date.now()+3600000,...changes};const payload=Buffer.from(JSON.stringify(data)).toString('base64url');return 'SPVS1.'+payload+'.'+sign(null,Buffer.from('SPVS1.'+payload),privateKey).toString('base64url');};
 const activate=()=>{const p=spawnSync(process.execPath,['--import','tsx','-e',"import fs from 'node:fs';import {activateLicense} from './scripts/license-state.ts';const result=activateLicense(fs.readFileSync(0,'utf8'));if(!result.valid){console.error(result.reason);process.exit(1)}"],{cwd:root,input:make(),encoding:'utf8',windowsHide:true,timeout:60000});assert.equal(p.status,0,p.stderr);};
 return {make,activate};
}

