import test from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync,sign} from 'node:crypto';
import {verifyLicense,normalizeMachineId,PRODUCT} from './license-crypto';
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const other=generateKeyPairSync('ed25519');
const mid='00112233445566778899AABBCCDDEEFF',now=Date.UTC(2026,11,26);
const payload={v:1,product:PRODUCT,mid,iat:now-1000,exp:now+3600000};
const token=(p:object=payload,key=privateKey)=>{const b=Buffer.from(JSON.stringify(p)).toString('base64url');return 'SPVS1.'+b+'.'+sign(null,Buffer.from('SPVS1.'+b),key).toString('base64url');};
test('valid signed key matches exact machine and supports lifetime',()=>{
 assert.equal(normalizeMachineId('00112233-4455-6677-8899-aabbccddeeff'),mid);
 assert.equal(verifyLicense(token(),publicKey,mid,now,0).valid,true);
 assert.equal(verifyLicense(token({...payload,exp:null}),publicKey,mid,now,0).valid,true);
});
test('wrong product, machine, attacker signature and malformed tokens fail closed',()=>{
 for(const k of [token({...payload,product:'pharmacy'}),token({...payload,mid:'F'.repeat(32)}),token(payload,other.privateKey),'x',token()+'x',token({...payload,exp:'forever'}),token({...payload,v:2})])assert.equal(verifyLicense(k,publicKey,mid,now,0).valid,false);
});
test('expiry, future issuance and clock rollback fail closed',()=>{
 assert.equal(verifyLicense(token({...payload,exp:now-1}),publicKey,mid,now,0).valid,false);
 assert.equal(verifyLicense(token({...payload,iat:now+120000}),publicKey,mid,now,0).valid,false);
 assert.equal(verifyLicense(token(),publicKey,mid,now,now+120000).valid,false);
 assert.equal(verifyLicense(token(),publicKey,mid,now,now).valid,true);
});
