import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assertValidSlug, resolveSafePath } from './project-loader';

test('Windows device names are refused as project slugs', () => {
  for (const slug of ['con','nul','aux','prn','com1','lpt9']) assert.throws(() => assertValidSlug(slug));
  assert.equal(assertValidSlug('sample-vertical-reel'), 'sample-vertical-reel');
});
test('paths reject alternate streams and Windows ambiguous components', () => {
  const root = path.resolve('projects');
  for (const filename of ['s:secret','s.','s ','..','con']) assert.throws(() => resolveSafePath(root, filename));
});
test('junctions cannot escape an allowed file boundary', () => {
  const root = fs.mkdtempSync(path.join(process.cwd(), '.security-test-'));
  const a = path.join(root, 'allowed'), b = path.join(root, 'outside'), link = path.join(a, 'link');
  fs.mkdirSync(a); fs.mkdirSync(b); fs.writeFileSync(path.join(b,'marker.txt'),'fixture');
  try {
    fs.symlinkSync(b, link, 'junction');
    assert.throws(() => resolveSafePath(a, 'link','marker.txt'));
    assert.equal(resolveSafePath(a, 'valid.txt'), path.join(a, 'valid.txt'));
  } finally {
    if (fs.existsSync(link)) fs.unlinkSync(link);
    fs.unlinkSync(path.join(b,'marker.txt')); fs.rmdirSync(a); fs.rmdirSync(b); fs.rmdirSync(root);
  }
});


import { bundleProjectCode } from './project-loader';



import { compileProjectCode, saveProjectFile, approveProjectDigest, ALLOWED_PROJECT_FILES, ensureStudioDirs } from './project-loader';
import { isLocalStudioRequest, validStudioPort, validOutputFilename } from './security-policy';
test('wrong origin, DNS rebinding, foreign socket and CSRF writes are blocked', () => {
  const req = (headers: Record<string,string>, method='GET', addr='127.0.0.1') => ({
    headers, method, socket: { remoteAddress: addr, localPort: 3000 }
  }) as Parameters<typeof isLocalStudioRequest>[0];
  assert.equal(isLocalStudioRequest(req({host:'127.0.0.1:3000'})), true);
  assert.equal(isLocalStudioRequest(req({host:'localhost:3000',origin:'http://localhost:3000','sec-fetch-site':'same-origin','x-standard-pro-studio':'1'},'POST')), true);
  assert.equal(isLocalStudioRequest(req({host:'bad.test:3000'})), false);
  assert.equal(isLocalStudioRequest(req({host:'localhost:3000',origin:'https://bad.test'})), false);
  assert.equal(isLocalStudioRequest(req({host:'localhost:3000','sec-fetch-site':'cross-site'})), false);
  assert.equal(isLocalStudioRequest(req({host:'localhost:3000'},'DELETE')), false);
  assert.equal(isLocalStudioRequest(req({host:'localhost:3000'},'GET','192.168.1.2')), false);
});
test('invalid port and output filenames fail closed', () => {
  for (const value of ['0','abc','65536','80','3000.2']) assert.throws(() => validStudioPort(value));
  for (const value of ['../a.mp4','x:ads.mp4','.tmp-a.mp4','weird"name.mp4']) assert.equal(validOutputFilename(value), false);
});
test('failed candidate compilation preserves original file and does not trust new code', async () => {
  ensureStudioDirs();
  const slug='security-fixture-'+process.pid;
  const dir=resolveSafePath(path.resolve('projects'),slug);
  fs.mkdirSync(dir);
  try {
    for(const f of ALLOWED_PROJECT_FILES){
      let s=fs.readFileSync(path.join('templates','explainer',f),'utf8');
      if(f==='project.config.ts') s=s.replace(/id:\s*'[^']+'/, "id: '"+slug+"'");
      fs.writeFileSync(path.join(dir,f),s,{flag:'wx'});
    }
    let original=fs.readFileSync(path.join(dir,'scenes.ts'),'utf8');
    await assert.rejects(bundleProjectCode(slug), /not trusted/);
    await assert.rejects(approveProjectDigest(slug,'0'.repeat(64)), /digest/);
    await assert.rejects(compileProjectCode(slug,{filename:'scenes.ts',content: "import 'node:fs';\n"+original}), /Project imports/);
    await assert.rejects(saveProjectFile(slug,'scenes.ts',"import 'node:fs';\n"+original), /Project imports/);
    assert.equal(fs.readFileSync(path.join(dir,'scenes.ts'),'utf8'),original);
    await saveProjectFile(slug,'scenes.ts',original+'\n// harmless edited fixture');
    assert.equal(fs.readFileSync(path.join(dir,'scenes.ts'),'utf8'),original+'\n// harmless edited fixture');
    await assert.rejects(bundleProjectCode(slug), /not trusted/);
  } finally {
    for (const f of ALLOWED_PROJECT_FILES) { const name=path.join(dir,f); if(fs.existsSync(name)) fs.unlinkSync(name); }
    fs.rmdirSync(dir);
  }
});

