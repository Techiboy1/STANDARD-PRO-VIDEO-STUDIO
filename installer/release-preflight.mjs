// Owner release gate. Uses the public key only; never reads a private signing key.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UPDATE_PUBLIC_KEY, lockFingerprint, verifyEnvelope, validatePackage } from './studio-updater.mjs';
import { createHash } from 'node:crypto';

const semver=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
export function verifyRelease({releaseDir,version,baseVersion,baseLock,currentLock}){
 if(!semver.test(version)||!semver.test(baseVersion))throw Error('Expected exact stable release/base versions.');
 const lockHash=lockFingerprint(baseLock);
 if(lockFingerprint(currentLock)!==lockHash)throw Error('Runtime lock changed: cannot publish a compatible core update.');
 const envelope=JSON.parse(fs.readFileSync(path.join(releaseDir,'Studio-Update-Manifest.json'),'utf8'));
 const meta=verifyEnvelope(envelope,UPDATE_PUBLIC_KEY,baseVersion,lockHash);
 if(meta.version!==version)throw Error('Release tag and signed package version differ.');
 const archive=fs.readFileSync(path.join(releaseDir,meta.asset));
 const files=validatePackage(archive,meta);
 for(const name of ['dist/index.html','dist/studio-preview-sandbox.js','dist/studio-preview-worker.js','studio/coder-brief.ts','docs/GUIDE_ROMAN_URDU.md','docs/RELEASE_NOTES.md']){
  if(!files.has(name))throw Error('Release missing '+name);
 }
 const guide=files.get('docs/GUIDE_ROMAN_URDU.md').toString('utf8');
 if(!guide.split(/\r?\n/)[0].includes(version))throw Error('Guide version mismatch.');
 return {version,baseVersion,archive:meta.asset,bytes:meta.size,sha256:meta.sha256,manifestSha256:createHash('sha256').update(fs.readFileSync(path.join(releaseDir,'Studio-Update-Manifest.json'))).digest('hex'),files:files.size};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),baseLockPath=process.argv[2],baseVersion=process.argv[3],requestedTag=process.argv[4];
 if(!baseLockPath||!baseVersion||!requestedTag)throw Error('Usage: node installer/release-preflight.mjs <installed-package-lock.json> <base-version> <release-tag>');
 const version=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
 if(requestedTag!=='v'+version)throw Error('Requested release tag does not match package.json.');
 console.log(JSON.stringify(verifyRelease({releaseDir:path.join(root,'releases',requestedTag),version,baseVersion,baseLock:fs.readFileSync(baseLockPath,'utf8'),currentLock:fs.readFileSync(path.join(root,'package-lock.json'),'utf8')}),null,2));
}
