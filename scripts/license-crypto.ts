import {verify,type KeyLike} from 'node:crypto';
export const PRODUCT='standard-pro-video-studio';
export const PREFIX='SPVS1';
export const CLOCK_TOLERANCE=60000;
export type LicensePayload={v:1;product:string;mid:string;iat:number;exp:number|null};
export type LicenseResult={valid:true;payload:LicensePayload;lastSeen:number}|{valid:false;reason:string};
export function normalizeMachineId(value:unknown):string {
 if(typeof value!=='string')return '';
 const mid=value.trim().toUpperCase().replace(/[\s-]/g,'');
 return /^[0-9A-F]{32}$/.test(mid)?mid:'';
}
const fail=(reason:string):LicenseResult=>({valid:false,reason});
export function verifyLicense(token:unknown,key:KeyLike,mid:string,now=Date.now(),lastSeen=0):LicenseResult{
 try{
  if(!Number.isSafeInteger(now)||now<=0||!Number.isSafeInteger(lastSeen)||lastSeen<0||!normalizeMachineId(mid))return fail('Machine identity or system clock is unavailable.');
  if(typeof token!=='string'||token.length>4096)return fail('Invalid license key.');
  const parts=token.trim().split('.');
  if(parts.length!==3||parts[0]!==PREFIX||!parts.slice(1).every(p=>/^[A-Za-z0-9_-]+$/.test(p)))return fail('Invalid license key.');
  const data=Buffer.from(parts[1],'base64url'),signature=Buffer.from(parts[2],'base64url');
  if(data.length>1024||signature.length!==64||data.toString('base64url')!==parts[1]||signature.toString('base64url')!==parts[2])return fail('Invalid license key.');
  if(!verify(null,Buffer.from(PREFIX+'.'+parts[1],'ascii'),key,signature))return fail('Invalid license signature.');
  const p=JSON.parse(data.toString('utf8')) as LicensePayload;
  if(!p||Object.keys(p).sort().join(',')!=='exp,iat,mid,product,v'||p.v!==1||p.product!==PRODUCT||
   !normalizeMachineId(p.mid)||p.mid!==normalizeMachineId(p.mid)||!Number.isSafeInteger(p.iat)||p.iat<=0||
   !(p.exp===null||(Number.isSafeInteger(p.exp)&&p.exp>p.iat)))return fail('Invalid Studio license data.');
  if(p.mid!==normalizeMachineId(mid))return fail('License belongs to a different PC.');
  if(now+CLOCK_TOLERANCE<lastSeen||now+CLOCK_TOLERANCE<p.iat)return fail('System clock rollback detected. Correct date and time.');
  if(p.exp!==null&&now>p.exp)return fail('This license has expired.');
  return {valid:true,payload:p,lastSeen:Math.max(now,lastSeen)};
 }catch{return fail('Invalid license key.');}
}
