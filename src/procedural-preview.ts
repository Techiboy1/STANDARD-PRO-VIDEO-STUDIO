import {synthesizeProjectAudio} from '../studio/audio';
import type {ProjectConfig} from '../studio/types';
/** Start a bounded, seekable original procedural bed on the local audio device. */
export function playProceduralPreview(ctx:AudioContext,config:ProjectConfig,offset:number):()=>void{
 if(config.audio.musicMood==='none'&&!config.sfx.length)return()=>{};
 const rate=22050,total=Math.ceil(config.durationSeconds*rate),initial=Math.max(0,Math.min(total,Math.round(offset*rate)));
 const sources=new Set<AudioBufferSourceNode>();
 let stopped=false,timer:ReturnType<typeof setInterval>|undefined,position=initial,anchor=0;
 const stop=()=>{stopped=true;if(timer!==undefined)clearInterval(timer);for(const s of sources){try{s.stop();}catch{}s.disconnect();}sources.clear();};
 const pump=()=>{
  if(stopped)return;
  try{
   // If the tab was paused by the OS, skip expired chunks rather than catching up hours of audio.
   position=Math.min(total,Math.max(position,initial+Math.floor(Math.max(0,ctx.currentTime-anchor)*rate)-rate));
   while(position<total&&anchor+(position-initial)/rate<ctx.currentTime+2.5){
    const end=Math.min(total,position+rate*2);
    const result=synthesizeProjectAudio(config.durationSeconds,config.audio,config.sfx,rate,{startSample:position,endSample:end});
    const buffer=ctx.createBuffer(2,result.left.length,rate);buffer.getChannelData(0).set(result.left);buffer.getChannelData(1).set(result.right);
    const scheduled=anchor+(position-initial)/rate,late=Math.max(0,ctx.currentTime-scheduled);
    if(late<buffer.duration){const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);sources.add(source);source.onended=()=>{sources.delete(source);source.disconnect()};source.start(Math.max(ctx.currentTime,scheduled),late);}
    position=end;
   }
   if(position>=total&&timer!==undefined)clearInterval(timer);
  }catch{stop();}
 };
 void ctx.resume().then(()=>{if(stopped)return;anchor=ctx.currentTime+.08;pump();if(!stopped&&position<total)timer=setInterval(pump,200);}).catch(stop);
 return stop;
}