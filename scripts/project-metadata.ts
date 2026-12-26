import {transform} from 'esbuild';
import {projectConfigSchema} from '../studio/schema';
import type {ProjectConfig} from '../studio/types';
// No evaluation of user code. Esbuild strips comments/types first; this reader
// accepts only literal JSON-like object data and returns unknown for computed values.
function parseObjectLiteral(source:string,start:number):{value:unknown;end:number}{
 let at=start;const skip=()=>{while(/\s/.test(source[at]??'')&&at<source.length)at++};
 const token=(p:RegExp)=>{skip();const m=source.slice(at).match(p);if(!m)throw Error('Not static');at+=m[0].length;return m[0]};
 const quoted=()=>{skip();const match=source.slice(at).match(/^"(?:[^"\\\r\n]|\\.)*"/);if(!match)throw Error('Not a plain string');at+=match[0].length;return JSON.parse(match[0]) as string;};
 const value=(depth=0):unknown=>{
  if(depth>20)throw Error('Static config too deep');skip();const ch=source[at];
  if(ch==='{'){
   at++;const out:Record<string,unknown>=Object.create(null);skip();while(source[at]!=='}'){
    const k=source[at]==='"'?quoted():token(/^[A-Za-z_$][\w$]*/);
    if(Object.hasOwn(out,k)||['__proto__','constructor','prototype'].includes(k))throw Error('Duplicate property');skip();if(source[at++]!==':')throw Error('Not literal');
    out[k]=value(depth+1);skip();if(source[at]==='}')break;if(source[at++]!==',')throw Error('Not literal');skip();
   }at++;return out;
  }
  if(ch==='['){at++;const arr:unknown[]=[];skip();while(source[at]!==']'){if(arr.length>10000)throw Error('Static array too large');arr.push(value(depth+1));skip();if(source[at]===']')break;if(source[at++]!==',')throw Error('Not literal');skip();}at++;return arr}
  if(ch==='"')return quoted();
  if(source.startsWith('true',at)){at+=4;return true}if(source.startsWith('false',at)){at+=5;return false}if(source.startsWith('null',at)){at+=4;return null}
  return Number(token(/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i));
 };
 const result=value();return {value:result,end:at};
}
export async function readStaticProjectConfig(source:string):Promise<ProjectConfig|null>{
 try{
  const js=(await transform(source,{loader:'ts',format:'esm',target:'es2022',legalComments:'none'})).code;
  // Only one top-level pretty-printed initializer is eligible. Strings/comments
  // cannot supply a valid actual config; ambiguous/dynamic code waits for preview.
  const matches=[...js.matchAll(/^const projectConfig = \{/gm)];if(matches.length!==1||!/\bexport\s*\{[\s\S]*?\bprojectConfig\b[\s\S]*?\}/.test(js))return null;
  const start=matches[0].index!+matches[0][0].length-1;
  let config:unknown;
  try{const parsed=parseObjectLiteral(js,start);if(!/^\s*;/.test(js.slice(parsed.end)))return null;config=parsed.value;}
  catch{
   // Only the exact managed one-paste cinematic composition is allowed here.
   // Resolve two static literals; never execute source or accept arbitrary spreads.
   const tail=js.slice(start);
   if(!/^\{\s*\.\.\.baseConfig\s*,\s*requiredImages\s*:\s*creative\.requiredImages\s*,\s*audio\s*:\s*\{\s*\.\.\.baseConfig\.audio\s*,\s*blenderDialogue\s*:\s*creative\.dialogue\s*\}\s*\}\s*;/.test(tail))return null;
   const literal=(name:string)=>{
    const matches=[...js.matchAll(new RegExp('^const '+name+' = \\{','gm'))];
    if(matches.length===1){const p=parseObjectLiteral(js,matches[0].index!+matches[0][0].length-1);if(!/^\s*;/.test(js.slice(p.end)))throw Error('Not literal');return p.value as Record<string,unknown>}
    if(name!=='creative')throw Error('Not static');
    const managed=[...js.matchAll(/^const creative = \(\s*(?:\/\* STUDIO_CINEMATIC_ASSETS_BEGIN \*\/\s*)?\{/gm)];if(managed.length!==1)throw Error('Not static');
    const p=parseObjectLiteral(js,managed[0].index!+managed[0][0].length-1);if(!/^\s*\)\s*;/.test(js.slice(p.end)))throw Error('Not literal');return p.value as Record<string,unknown>;
   };
   const base=literal('baseConfig'),creative=literal('creative');if(!base.audio||typeof base.audio!=='object'||!Array.isArray(creative.requiredImages)||!Array.isArray(creative.dialogue))return null;
   config={...base,requiredImages:creative.requiredImages,audio:{...base.audio as object,blenderDialogue:creative.dialogue}};
  }
  const result=projectConfigSchema.safeParse(config);return result.success?result.data as ProjectConfig:null;
 }catch{return null}
}
