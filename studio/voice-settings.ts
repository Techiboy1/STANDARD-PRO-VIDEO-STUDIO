import catalog from './voice-catalog.json';
export const VOICES=['male-en','female-en','cartoon-en','urdu-male','urdu-female','urdu-cartoon','auto','male','female','cartoon'] as const;
export type VoiceId=typeof VOICES[number];
export const MAX_DURATION=14400;
export const LANGUAGE_PATTERN=/^(auto|[a-z]{2,3}-[A-Z]{2})$/;
export function resolveVoice(voice:VoiceId,text:string,language?:string){
 if(language&&!LANGUAGE_PATTERN.test(language))throw Error('Choose a language locale such as en-US or ur-PK.');
 const legacyUrdu=voice.startsWith('urdu'),legacyEnglish=voice.endsWith('-en');
 const explicit=language&&language!=='auto'?language:undefined;
 const inferred=legacyUrdu?'ur-PK':legacyEnglish?'en-US':/[\u0679\u0688\u0691\u06ba\u06be\u06c1\u06d2]/u.test(text)?'ur-PK':undefined;
 const nonLatin=/[^\p{Script=Latin}\p{Number}\p{Punctuation}\p{Symbol}\p{White_Space}\p{Mark}]/u.test(text);
 const locale=explicit??inferred??(nonLatin?undefined:'en-US');
 if(!locale)throw Error('Specify the language locale in code; this script is ambiguous.');
 if(!Object.hasOwn(catalog,locale))throw Error('No built-in voice for '+locale+'. Supported: en-US, en-GB, ur-PK.');if(legacyUrdu&&locale!=='ur-PK'||legacyEnglish&&!locale.startsWith('en-'))throw Error('Voice ID and language do not match.');
 const cartoon=voice.includes('cartoon'),female=voice==='female'||voice==='female-en'||voice==='urdu-female';
 const urdu=locale.startsWith('ur-');
 if(urdu){
  if(locale!=='ur-PK')throw Error('Only the Pakistani Urdu offline model is available.');
  if(!/[\u0600-\u06ff]/.test(text))throw Error('For Urdu narration provide spokenText in Urdu script; captions may be Roman Urdu.');

  return {voice:cartoon?'urdu-cartoon' as const:female?'urdu-female' as const:'urdu-male' as const,language:locale,gender:female?'Female' as const:'Male' as const,cartoon};
 }
 if(locale.startsWith('en-')&&/[\u0600-\u06ff]/.test(text))throw Error('English voice cannot read Urdu/Arabic script accurately; set the language and spokenText.');
 return {voice:cartoon?'cartoon-en' as const:female?'female-en' as const:'male-en' as const,language:locale,gender:female||cartoon?'Female' as const:'Male' as const,cartoon};
}