import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ico=()=>readFileSync(new URL('./studio-mark.ico',import.meta.url));
test('Studio Windows icon contains all expected real RGBA sizes',()=>{
 const b=ico(); assert.equal(b.readUInt16LE(0),0);assert.equal(b.readUInt16LE(2),1);assert.equal(b.readUInt16LE(4),7);
 const sizes=[];for(let i=0;i<7;i++){const p=6+i*16,s=b[p]||256; sizes.push(s);assert.equal(b[p+1]||256,s);assert.equal(b.readUInt16LE(p+6),32);const len=b.readUInt32LE(p+8),o=b.readUInt32LE(p+12);assert.ok(o+len<=b.length);assert.equal(b.readInt32LE(o+4),s);assert.equal(b.readInt32LE(o+8),s*2);assert.equal(b.readUInt16LE(o+14),32);assert.ok(b.subarray(o+40,o+40+s*s*4).some((v,j)=>j%4===3&&v===255));}
 assert.deepEqual(sizes,[16,24,32,48,64,128,256]);
});
test('installer, launcher, tray and shortcuts use the same app mark',()=>{
 const n=readFileSync(new URL('./StudioSetup.nsi',import.meta.url),'utf8'),p=readFileSync(new URL('./stage_installer.py',import.meta.url),'utf8'),c=readFileSync(new URL('./StudioLauncher.cs',import.meta.url),'utf8');
 assert.match(n,/MUI_ICON.*studio-mark\.ico/);assert.match(n,/MUI_UNICON.*studio-mark\.ico/);assert.match(n,/DisplayIcon/);assert.match(p,/\/win32icon:/);assert.match(c,/Icon\.ExtractAssociatedIcon/);
});
