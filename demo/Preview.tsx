import {useEffect,useRef,useState,useCallback} from 'react';
import {Play,Pause,Code2,Save,Volume2,VolumeX,RotateCcw} from 'lucide-react';
import {compileDemo,getWorkerSource} from './compiler';
import {validateProjectBundle} from '../studio/schema';
import {validateSceneMetadata,type SceneMetadata} from '../studio/scene-contract';
import type {ProjectConfig,SubtitleCue} from '../studio/types';
import {emotionProsody} from '../studio/emotion';
import {resolveVoice} from '../studio/voice-settings';
import {playProceduralPreview} from '../src/procedural-preview';
import {loadDemoReferences} from './reference-store';
import {previewSize,savedPerformanceMode,savePerformanceMode,type PerformanceMode} from '../studio/performance';
import type {DemoProject} from './model';
type Meta={config:ProjectConfig;cues:SubtitleCue[];scenes:SceneMetadata[];preview:{width:number;height:number}};
const tc=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function speak(c:SubtitleCue):boolean{
 if(!c.voice||!('speechSynthesis' in window))return false;
 let target;try{target=resolveVoice(c.voice,c.spokenText??c.text,c.language)}catch{return false;}
 const list=speechSynthesis.getVoices().filter(v=>v.localService&&v.lang.toLowerCase()===target.language.toLowerCase());
 const chosen=list.find(v=>target.gender==='Male'?/david|male|george|mark|fasih/i.test(v.name)&&!/female/i.test(v.name):/zira|female|susan|hazel|aria/i.test(v.name));
 if(!chosen)return false;
 const u=new SpeechSynthesisUtterance(c.spokenText??c.text);u.voice=chosen;u.lang=chosen.lang;u.pitch=c.pitch??emotionProsody(c.emotion)?.pitch??(target.cartoon?1.25:1);u.rate=c.rate??emotionProsody(c.emotion)?.rate??1;
 speechSynthesis.speak(u);return true;
}
export function DemoPreview({project,onPreviewed,onEdit,onDraft}:{project:DemoProject;onPreviewed:()=>void;onEdit:()=>void;onDraft:()=>void}){
 const [mode,setMode]=useState<PerformanceMode>(savedPerformanceMode);const modeRef=useRef(mode);modeRef.current=mode;
 const iframe=useRef<HTMLIFrameElement>(null),canvas=useRef<HTMLCanvasElement>(null),pending=useRef<string|null>(null),metaRef=useRef<Meta|null>(null),pos=useRef(0),cueRef=useRef<SubtitleCue|null>(null),playingRef=useRef(false);
 const bedCtx=useRef<AudioContext|null>(null),stopBed=useRef<(()=>void)|null>(null);
 const [loaded,setLoaded]=useState(false),[meta,setMeta]=useState<Meta|null>(null),[message,setMessage]=useState('Preparing preview...'),[error,setError]=useState(false),[position,setPosition]=useState(0),[playing,setPlaying]=useState(false),[muted,setMuted]=useState(false),[voiceMessage,setVoiceMessage]=useState('');
 const send=useCallback((m:object)=>iframe.current?.contentWindow?.postMessage(m,'*'),[]);
 const request=useCallback((t:number)=>{if(pending.current||!metaRef.current)return;const id=crypto.randomUUID();pending.current=id;send({type:'frame',request:id,time:t,mode:modeRef.current});},[send]);
 const stopSpeech=()=>{if('speechSynthesis' in window)speechSynthesis.cancel();cueRef.current=null;};
 useEffect(()=>{
  const receive=(event:MessageEvent)=>{if(event.source!==iframe.current?.contentWindow)return;const data=event.data;if(!data||data.request!==pending.current)return;
   if(data.type==='ready'){
    try{
     const v=validateProjectBundle(data.config,data.cues);if(!Array.isArray(data.scenes)||data.scenes.length>600||!data.preview||data.preview.width>960||data.preview.height>960||data.preview.width<1||data.preview.height<1)throw Error('Invalid preview response.');
     const view:Meta={config:v.config,cues:v.subtitles,scenes:validateSceneMetadata(data.scenes,v.config.durationSeconds),preview:{width:data.preview.width,height:data.preview.height}};
     pending.current=null;metaRef.current=view;setMeta(view);setMessage('Preview ready.');onPreviewed();request(0);
    }catch(e){pending.current=null;setError(true);setMessage(e instanceof Error?e.message:'Invalid preview metadata.');}
   }else if(data.type==='frame'){
    pending.current=null;if(data.frame instanceof ImageBitmap){const c=canvas.current;if(c){const ctx=c.getContext('2d');ctx?.drawImage(data.frame,0,0,c.width,c.height);}data.frame.close();}
   }else if(data.type==='error'){
    pending.current=null;setError(true);setMessage(String(data.error||'Preview failed.').slice(0,500));setPlaying(false);playingRef.current=false;stopSpeech();
   }
  };
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[onPreviewed,request]);
 useEffect(()=>{if(!loaded)return;let active=true;setError(false);setMessage('Compiling code in this browser...');
  Promise.all([compileDemo(project.code),getWorkerSource(),loadDemoReferences(project.id)]).then(([modules,workerSource,reference])=>{if(!active)return;const id=crypto.randomUUID();pending.current=id;send({type:'start',request:id,modules,workerSource,reference,id:project.id,title:project.title,fps:project.fps});}).catch(e=>{if(active){setError(true);setMessage(e instanceof Error?e.message:'Unable to compile video code.');}});
  return()=>{active=false;send({type:'stop'});pending.current=null;stopSpeech();stopBed.current?.();stopBed.current=null;};
 },[loaded,project.code,project.id,project.fps,project.title,send]);
 const toggle=()=>{if(!meta||error)return;if(playing){setPlaying(false);playingRef.current=false;stopSpeech();}else{if(pos.current>=meta.config.durationSeconds){pos.current=0;setPosition(0)}setPlaying(true);playingRef.current=true;startBed(pos.current);}};
 const startBed=(t:number)=>{stopBed.current?.();stopBed.current=null;if(!meta||muted)return;try{bedCtx.current??=new AudioContext();stopBed.current=playProceduralPreview(bedCtx.current,meta.config,t);}catch{}};
 const seek=(t:number)=>{stopSpeech();pos.current=t;setPosition(t);request(t);if(playing)startBed(t);};
 useEffect(()=>{if(playing&&!muted&&!stopBed.current)startBed(pos.current);if(!playing||muted){stopBed.current?.();stopBed.current=null;}},[playing,muted,meta]);
 useEffect(()=>()=>{stopBed.current?.();void bedCtx.current?.close().catch(()=>{});},[]);
 useEffect(()=>{
  if(!playing||!meta)return;
  let last=performance.now();
  const timer=setInterval(()=>{const now=performance.now();const t=Math.min(meta.config.durationSeconds,pos.current+(now-last)/1000);last=now;pos.current=t;setPosition(t);request(t);
   const cue=meta.cues.find(c=>c.voice&&t>=c.start&&t<c.end)??null;
   if(cue!==cueRef.current){if('speechSynthesis'in window)speechSynthesis.cancel();cueRef.current=cue;if(cue&&!muted&&t-cue.start<0.55){setVoiceMessage(speak(cue)?'Browser voice preview':'No matching local browser voice; caption only.');}}
   if(t>=meta.config.durationSeconds){setPlaying(false);playingRef.current=false;stopSpeech();}
  },100);
  return()=>{clearInterval(timer);stopSpeech()};
 },[playing,meta,muted,request]);
 useEffect(()=>{request(pos.current)},[mode,request]);
 const toggleMute=()=>{stopSpeech();setMuted(m=>!m);};
 return <main className="flex-1 min-h-0 overflow-auto p-5 space-y-4"><iframe ref={iframe} src="/sandbox.html" sandbox="allow-scripts" onLoad={()=>setLoaded(true)} title="Isolated preview engine" className="hidden" aria-hidden="true"/>
 <div className="flex flex-wrap items-center justify-between"><div><h1 className="font-bold text-xl">{project.title}</h1><p className="text-sm text-[#AAB5BF]">Live code preview{meta?' · '+meta.config.width+' × '+meta.config.height+' · '+meta.config.fps+' FPS':''}</p></div><div className="flex gap-2"><button onClick={onEdit} className="demo-secondary"><Code2 size={15}/>Edit in Code</button><button onClick={onDraft} className="demo-secondary"><Save size={15}/>Save as Draft</button></div></div>
 <div className="relative flex items-center justify-center bg-[#090B0D] rounded-xl border border-[#333A42] overflow-hidden min-h-[250px]" style={{maxHeight:480}}>
  {meta?<canvas ref={canvas} width={previewSize(meta.config.width,meta.config.height,mode).width} height={previewSize(meta.config.width,meta.config.height,mode).height} className="max-w-full max-h-[480px] object-contain" aria-label="Video preview"/>:<p className={'p-8 '+(error?'text-red-300':'text-[#AAB5BF]')} role={error?'alert':'status'}>{message}</p>}
  <span className="absolute right-3 top-3 pointer-events-none text-xs bg-black/75 text-white px-3 py-1.5 rounded">DEMO · PREVIEW ONLY</span>
 </div>
 {error&&meta&&<p role="alert" className="text-red-300">{message}</p>}
 <div className="rounded-xl border border-[#333A42] p-4 bg-[#1C2025] space-y-3">
 <div className="flex gap-3 items-center"><label className="text-xs">Preview <select aria-label="Preview performance" value={mode} onChange={e=>{const m=e.target.value as PerformanceMode;setMode(m);savePerformanceMode(m)}} className="border rounded p-1 bg-[#121417]"><option value="eco">Eco</option><option value="balanced">Balanced</option><option value="detail">Detail</option></select></label><button disabled={!meta||error} onClick={()=>seek(0)} className="demo-secondary" title="Restart"><RotateCcw size={17}/></button><button disabled={!meta||error} onClick={toggle} className="demo-primary">{playing?<Pause size={17}/>:<Play size={17}/>} {playing?'Pause':'Play'}</button><button onClick={toggleMute} className="demo-secondary" title={muted?'Unmute':'Mute'}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button><span className="font-mono text-sm">{tc(position)} / {tc(meta?.config.durationSeconds??0)}</span></div>
 <input aria-label="Video timeline" type="range" min={0} max={meta?.config.durationSeconds||1} step=".1" value={position} disabled={!meta} onChange={e=>seek(Number(e.target.value))} className="w-full accent-teal-500"/>
 <div className="flex gap-1 overflow-hidden">{meta?.scenes.map((s,i)=><div key={i} className="bg-[#14B8A6]/15 border border-[#14B8A6]/30 rounded px-2 py-1 truncate text-xs" style={{flex:Math.max(.1,s.duration)}}>{s.title} · {s.transitionIn}</div>)}</div>
 <p className="text-xs text-[#AAB5BF]">{voiceMessage||'Voice preview uses local voices available in your browser.'} MP4 export is available only in the desktop software.</p>
 </div></main>;
}

