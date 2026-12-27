import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generateKeyPairSync,sign} from 'node:crypto';
import {installerDigest,verifyInstaller} from './verify-local-setup.mjs';
test('detached local setup manifest verifies bytes and refuses changed data, version and invalid signature',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-setup-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const asset='LOCAL-Standard-Pro-Video-Studio-Setup-v1.0.7.exe',file=path.join(dir,asset);fs.writeFileSync(file,Buffer.from('fixture'));
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const meta={product:'Standard Pro Video Studio',schema:1,kind:'local-full-installer',version:'1.0.7',asset,...await installerDigest(file),distribution:'local-evaluation'};
 function envelope(m){const payload=Buffer.from(JSON.stringify(m));return {payload:payload.toString('base64'),signature:sign(null,payload,privateKey).toString('base64')};}
 const good=envelope(meta);
 assert.equal((await verifyInstaller(file,good,publicKey)).version,'1.0.7');
 await assert.rejects(verifyInstaller(file,envelope({...meta,version:'1.0.8'}),publicKey),/metadata/);
 await assert.rejects(verifyInstaller(file,{...good,signature:Buffer.alloc(64).toString('base64')},publicKey),/signature/);
 fs.writeFileSync(file,'changed');await assert.rejects(verifyInstaller(file,good,publicKey),/checksum/);
});
