import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../studio';
test('reusable imported geometry inserts inert validated OBJ text with a safe unique binding',()=>{
 assert.equal(typeof (s as any).insertObjAsset,'function');
 const source="export const scenes=[];";
 const input="v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3";
 const a=(s as any).insertObjAsset(source,{id:'crate',name:'Crate',obj:input});assert(a.includes('studioAsset_crate'));assert(a.includes(JSON.stringify(input)));assert(a.endsWith(source));
 assert.throws(()=>(s as any).insertObjAsset(a,{id:'crate',name:'Crate',obj:input}));assert.throws(()=>(s as any).insertObjAsset(source,{id:'x;foo',name:'Bad',obj:input}));
});
