import {validateProfessionalCast,type ProfessionalCastActor} from './professional-cast';
import {validateCinematicCast,type CinematicCastActor} from './cinematic-cast';
import {atlasPixels,BLENDER_ATLAS_PIXEL_LIMIT} from './blender-clip';
import {VOICES,resolveVoice,type VoiceId} from './voice-settings';
import type {SubtitleCue} from './types';
import {GENERIC_SCENE_EXAMPLE,validateBlenderScene,type BlenderSceneSpec} from './blender-scene';
export const BLENDER_SHAPES=['sphere','cube','torus','robot','bird','cutaway','scene','character','library-cast'] as const;
export const BLENDER_RESOLUTIONS=['360p','480p','720p','1080p','4k'] as const;
export const BLENDER_FRAMINGS=['wide','medium','close','detail'] as const;
export const BLENDER_ACTIONS=['idle','react','wave','walk','talk','flow'] as const;
export const BLENDER_EMOTIONS=['neutral','happy','sad','angry','surprised','curious'] as const;
export const BLENDER_MOTIONS=['orbit','turntable','static','dolly','truck','sweep','crane','pullback'] as const;
export const BLENDER_ASPECTS=['16:9','9:16','1:1'] as const;
type Shape=typeof BLENDER_SHAPES[number]; type Resolution=typeof BLENDER_RESOLUTIONS[number];
export type BlenderShot={mode:'still'|'clip';shape:Shape;resolution:Resolution;color:string;background:string;material:'matte'|'metal'|'gloss';lighting:'studio'|'warm'|'cool';motion:typeof BLENDER_MOTIONS[number];seconds:1|2|4;fps:24|30;quality:'draft'|'balanced'|'high';aspectRatio?:typeof BLENDER_ASPECTS[number];framing?:typeof BLENDER_FRAMINGS[number];action?:typeof BLENDER_ACTIONS[number];emotion?:typeof BLENDER_EMOTIONS[number];depthOfField?:boolean;speech?:SubtitleCue;scene?:BlenderSceneSpec;cast?:CinematicCastActor[];focus?:string;libraryRig?:'rain'|'forest-bird';libraryCast?:ProfessionalCastActor[];dialogues?:SubtitleCue[]};
export const BLENDER_SHOT_PRESETS:Record<'product'|'robot'|'abstract'|'bird'|'cutaway'|'custom'|'character'|'cast',BlenderShot>={
 product:{mode:'still',shape:'sphere',resolution:'720p',color:'#14b8a6',background:'#102137',material:'metal',lighting:'studio',motion:'orbit',seconds:1,fps:24,quality:'balanced'},
 robot:{mode:'still',shape:'robot',resolution:'720p',color:'#f59e0b',background:'#28304d',material:'gloss',lighting:'warm',motion:'turntable',seconds:1,fps:24,quality:'balanced'},
 abstract:{mode:'still',shape:'torus',resolution:'720p',color:'#8b5cf6',background:'#15152f',material:'gloss',lighting:'cool',motion:'orbit',seconds:1,fps:24,quality:'balanced'},
 bird:{mode:'still',shape:'bird',resolution:'360p',color:'#499f91',background:'#79937d',material:'matte',lighting:'warm',motion:'dolly',seconds:1,fps:24,quality:'draft',aspectRatio:'9:16',framing:'close',action:'react',emotion:'surprised',depthOfField:true},
 cutaway:{mode:'still',shape:'cutaway',resolution:'360p',color:'#71899d',background:'#273645',material:'metal',lighting:'studio',motion:'dolly',seconds:1,fps:24,quality:'draft',aspectRatio:'9:16',framing:'medium',action:'flow',emotion:'neutral',depthOfField:false},
 character:{mode:'still',shape:'character',libraryRig:'rain',resolution:'480p',color:'#ffffff',background:'#283747',material:'matte',lighting:'warm',motion:'static',seconds:1,fps:24,quality:'draft',aspectRatio:'16:9',framing:'medium',action:'wave',emotion:'happy',depthOfField:true},
 cast:{mode:'still',shape:'library-cast',resolution:'360p',color:'#ffffff',background:'#283747',material:'matte',lighting:'warm',motion:'dolly',seconds:1,fps:24,quality:'draft',aspectRatio:'16:9',framing:'wide',action:'idle',emotion:'happy',libraryCast:[{id:'Rain',rig:'rain',position:[-.43,0,0],scale:1,yaw:20,action:'wave',emotion:'happy',lookAt:'Bird'},{id:'Bird',rig:'forest-bird',position:[.50,0,0],scale:7,yaw:-25,action:'react',emotion:'curious',lookAt:'Rain'}]},
 custom:{mode:'still',shape:'scene',resolution:'360p',color:'#14b8a6',background:'#172b41',material:'metal',lighting:'studio',motion:'static',seconds:1,fps:24,quality:'draft',aspectRatio:'16:9',framing:'medium',action:'idle',depthOfField:true,scene:GENERIC_SCENE_EXAMPLE}
};
export function shotDimensions(res:Resolution,aspect:BlenderShot['aspectRatio']='16:9'):[number,number]{
 const [w,h]={'360p':[640,360],'480p':[854,480],'720p':[1280,720],'1080p':[1920,1080],'4k':[3840,2160]}[res];
 return aspect==='9:16'?[h,w]:aspect==='1:1'?[h,h]:[w,h];
}
export function blenderShotBudget(spec:BlenderShot,existing=0){
 const [w,h]=shotDimensions(spec.resolution,spec.aspectRatio),frames=spec.mode==='still'?1:spec.seconds*spec.fps;
 const pixels=atlasPixels(w,h,frames);
 return {width:w,height:h,frames,pixels,fits:Number.isFinite(existing)&&existing>=0&&pixels+existing<=BLENDER_ATLAS_PIXEL_LIMIT};
}
export function availableShotActions(shape:Shape):readonly BlenderShot['action'][]{
 return shape==='bird'||shape==='character'?['idle','react','wave','walk','talk']:shape==='cutaway'?['idle','flow']:shape==='scene'?['idle','talk']:['idle'];
}
function validateShotCue(raw:unknown,seconds:number):SubtitleCue{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid talking shot dialogue.');
 const c=raw as Record<string,unknown>, allowed=['speaker','text','spokenText','voice','language','start','end','emotion','pitch','rate'];
  if(Object.keys(c).some(k=>!allowed.includes(k))||typeof c.speaker!=='string'||!c.speaker.trim()||c.speaker.length>60||typeof c.text!=='string'||!c.text.trim()||c.text.length>300||!VOICES.includes(c.voice as VoiceId)||!['en-US','en-GB','ur-PK'].includes(c.language as string)||typeof c.start!=='number'||typeof c.end!=='number'||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end>seconds||c.end-c.start<.25)throw Error('Invalid talking shot dialogue, voice or timing.');
  if(c.spokenText!==undefined&&(typeof c.spokenText!=='string'||!c.spokenText.trim()||c.spokenText.length>300))throw Error('Invalid spoken text.');
  if(c.emotion!==undefined&&!BLENDER_EMOTIONS.includes(c.emotion as any))throw Error('Invalid dialogue emotion.');
  if(c.pitch!==undefined&&(typeof c.pitch!=='number'||!Number.isFinite(c.pitch)||c.pitch<.75||c.pitch>1.5))throw Error('Invalid dialogue pitch.');
  if(c.rate!==undefined&&(typeof c.rate!=='number'||!Number.isFinite(c.rate)||c.rate<.8||c.rate>1.25))throw Error('Invalid dialogue rate.');
  const v=resolveVoice(c.voice as VoiceId,(c.spokenText??c.text) as string,c.language as string);
  if(v.language==='ur-PK'&&!/[\u0600-\u06ff]/.test((c.spokenText??c.text) as string))throw Error('Provide Urdu script for Urdu speech.');
 return c as unknown as SubtitleCue;
}
export function shotDialogueCues(shot:BlenderShot):SubtitleCue[]{return shot.dialogues??(shot.speech?[shot.speech]:[])}

export function validateBlenderShot(raw:unknown):BlenderShot{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Paste a JSON Blender shot object.');
 const r={...(raw as Record<string,unknown>)}, keys=['mode','shape','resolution','color','background','material','lighting','motion','seconds','fps','quality'];
 const optional=['aspectRatio','framing','action','emotion','depthOfField','speech','scene','cast','focus','libraryRig','libraryCast','dialogues'];
 if(keys.some(k=>!Object.prototype.hasOwnProperty.call(r,k))||Object.keys(r).some(k=>![...keys,...optional].includes(k)))throw Error('Only the documented Blender shot fields are supported. Scripts and file paths are not accepted.');
 const one=(key:string,values:readonly unknown[])=>{if(!values.includes(r[key]))throw Error('Invalid Blender shot '+key+'.')};
 one('mode',['still','clip']);one('shape',BLENDER_SHAPES);one('resolution',BLENDER_RESOLUTIONS);one('material',['matte','metal','gloss']);one('lighting',['studio','warm','cool']);one('motion',BLENDER_MOTIONS);one('seconds',[1,2,4]);one('fps',[24,30]);one('quality',['draft','balanced','high']);
 if(r.aspectRatio!==undefined)one('aspectRatio',BLENDER_ASPECTS);if(r.framing!==undefined)one('framing',BLENDER_FRAMINGS);
 if(r.action!==undefined)one('action',availableShotActions(r.shape as Shape));if(r.emotion!==undefined)one('emotion',BLENDER_EMOTIONS);
 if(r.depthOfField!==undefined&&typeof r.depthOfField!=='boolean')throw Error('Depth of field must be true or false.');
 for(const key of ['color','background'])if(typeof r[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(r[key] as string))throw Error('Choose a valid hex color.');
 if(r.shape==='library-cast'){
  if(r.motion==='turntable')throw Error('Professional cast does not rotate the entire set.');
  const actors=validateProfessionalCast(r.libraryCast,r.seconds as number);r.libraryCast=actors;
  if(r.focus!==undefined&&!actors.some(a=>a.id===r.focus))throw Error('Camera focus must name another cast actor.');
  if(r.speech!==undefined)throw Error('Use dialogues array with a professional cast, not the single-character speech field.');
  if(r.dialogues!==undefined){
   if(r.mode!=='clip'||!Array.isArray(r.dialogues)||r.dialogues.length>8||r.dialogues.length<1)throw Error('Use 1–8 timed dialogue lines on a cast clip.');
   const cues=r.dialogues.map(c=>validateShotCue(c,r.seconds as number)).sort((a,b)=>a.start-b.start);
   const signatures=new Map<string,string>();
   for(let i=0;i<cues.length;i++){const c=cues[i];if(!actors.some(a=>a.id===c.speaker)||i>0&&c.start<cues[i-1].end-1e-8)throw Error('Cast dialogue requires exact actor names and non-overlapping dialogue slots.');const v=resolveVoice(c.voice!,c.spokenText??c.text,c.language);const identity=v.language+'|'+v.gender+'|'+v.cartoon,prev=signatures.get(c.speaker!);if(prev&&prev!==identity)throw Error('A cast speaker cannot change voice or accent.');signatures.set(c.speaker!,identity);}
   r.dialogues=cues;
  }
 }else if(r.libraryCast!==undefined||r.dialogues!==undefined)throw Error('Professional cast and multi-speaker dialogue require library-cast shape.');
 if(r.shape==='character'){one('libraryRig',['rain','forest-bird']);if(r.motion==='turntable')throw Error('Library rig uses a fixed character. Choose orbit, dolly, truck or static.');}else if(r.libraryRig!==undefined)throw Error('Library rig requires the character shape.');
 if(r.shape==='scene'){if(['sweep','crane','pullback'].includes(r.motion as string))throw Error('Custom scenes use authored camera keys instead of these camera presets.');r.scene=validateBlenderScene(r.scene,r.seconds as number);}else if(r.scene!==undefined)throw Error('Custom scene data requires shape scene.');
 if(r.cast!==undefined){if(r.shape!=='bird')throw Error('Cast is only supported by original articulated bird scenes.');r.cast=validateCinematicCast(r.cast,r.seconds as number);const cast=r.cast as CinematicCastActor[];if(r.focus!==undefined&&!cast.some(a=>a.id===r.focus))throw Error('Camera focus must name a cast actor.');if(r.motion==='turntable')throw Error('Cast shots do not rotate the entire set. Use orbit or dolly.');const speakers=cast.filter(a=>a.action==='talk');if(r.action==='talk'){if(speakers.length!==1||!r.speech||speakers[0].id!==(r.speech as SubtitleCue).speaker)throw Error('Talking cast requires exactly one matching named speaker.');}else if(speakers.length)throw Error('Use shot action talk for a speaking cast actor.');}else if(r.focus!==undefined&&r.shape!=='library-cast')throw Error('Camera focus requires a cast.');
 if(r.action==='talk'){
  if(r.mode!=='clip'||!['bird','scene','character'].includes(r.shape as string)||!r.speech||typeof r.speech!=='object'||Array.isArray(r.speech))throw Error('Talking clips require one timed local dialogue cue.');
  if(r.shape==='scene'&&!(r.scene as BlenderSceneSpec).speechRig?.length)throw Error('Custom talking scenes require a valid speechRig of named mesh morphs.');
  r.speech=validateShotCue(r.speech,r.seconds as number);
 }else if(r.speech!==undefined)throw Error('Dialogue is only supported on talking character clips.');
 if(r.mode==='clip'&&r.resolution==='4k')throw Error('4K is available for still images only in the optional Blender shot tool. Use native Studio export for 4K video.');
 return Object.fromEntries([...keys,...optional.filter(k=>r[k]!==undefined)].map(k=>[k,r[k]])) as BlenderShot;
}


export function blenderProgressEstimate(completed:number,total:number,elapsedSeconds:number){
 const n=Math.max(0,Math.min(total,Math.floor(completed))),elapsed=Math.max(0,Math.floor(elapsedSeconds));
 if(!Number.isFinite(n)||!Number.isInteger(total)||total<1||!Number.isFinite(elapsed))throw Error('Invalid render progress.');
 return {completed:n,total,elapsedSeconds:elapsed,etaSeconds:n===total?0:n===0?null:Math.ceil(elapsed/n*(total-n))};
}



