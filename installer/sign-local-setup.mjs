// Owner-only signing operation. The private key is never included in the setup or released.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sign} from 'node:crypto';
import {INSTALLER_NAME,installerDigest,verifyInstaller} from './verify-local-setup.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const version=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version,dir=path.join(root,'releases','v'+version);
const asset='LOCAL-Standard-Pro-Video-Studio-Setup-v'+version+'.exe';
if(!INSTALLER_NAME.test(asset))throw Error('Invalid setup version.');
const file=path.join(dir,asset),digest=await installerDigest(file);
const payload=Buffer.from(JSON.stringify({product:'Standard Pro Video Studio',kind:'local-full-installer',schema:1,version,asset,...digest,distribution:'local-evaluation'}));
const keyPath=path.join(root,'.update-owner','Update-Private-Key.pem'),st=fs.lstatSync(keyPath);
if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw Error('Unexpected signing key path.');
const envelope={payload:payload.toString('base64'),signature:sign(null,payload,fs.readFileSync(keyPath)).toString('base64')};
await verifyInstaller(file,envelope);
fs.writeFileSync(path.join(dir,'LOCAL-Installer-Signed-Manifest.json'),JSON.stringify(envelope,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({version,asset,...digest,signedManifest:'LOCAL-Installer-Signed-Manifest.json',distribution:'local-evaluation'},null,2));
