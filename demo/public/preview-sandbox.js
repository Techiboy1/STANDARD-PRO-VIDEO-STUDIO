'use strict';
let worker=null,current=null,timeout=null,streamed=false;
const send=(data,transfer=[])=>parent.postMessage(data,'*',transfer);
function stop(){if(timeout)clearTimeout(timeout);timeout=null;if(worker)worker.terminate();worker=null;current=null}
window.addEventListener('message',e=>{
 if(e.source!==parent||!e.data||typeof e.data!=='object')return;
 const m=e.data;
 if(m.type==='stop'){stop();return;}
 if(m.type==='start'){
  stop();streamed=Array.isArray(m.shared)&&m.shared.some(x=>x&&x.streamed===true);
  try{
   if(typeof m.workerSource!=='string'||m.workerSource.length>4000000)throw Error('Preview engine unavailable.');
   const url=URL.createObjectURL(new Blob([m.workerSource],{type:'text/javascript'}));worker=new Worker(url);URL.revokeObjectURL(url);
   worker.onmessage=event=>{
    const v=event.data;if(!v||!current||v.request!==current)return;
    if(v.type==='frame'&&v.frame instanceof ImageBitmap){clearTimeout(timeout);current=null;send({type:'frame',request:v.request,frame:v.frame},[v.frame]);}
    else if(v.type==='page'){send({type:'page',request:v.request,name:v.name});}
    else if(v.type==='ready'||v.type==='error'){clearTimeout(timeout);current=null;send(v);}
   };
   worker.onerror=()=>{send({type:'error',request:current,error:'Video code stopped unexpectedly.'});stop();};
   current=m.request;timeout=setTimeout(()=>{send({type:'error',request:m.request,error:'Code execution timed out. Simplify the scene.'});stop()},30000);
   worker.postMessage({type:'prepare',request:m.request,modules:m.modules,id:m.id,title:m.title,fps:m.fps,reference:m.reference,shared:m.shared});
  }catch(err){send({type:'error',request:m.request,error:String(err.message||err)});stop()}
  return;
 }
 if(m.type==='page-data'&&worker&&current===m.request){worker.postMessage(m);return;}
 if(m.type==='timing'&&worker){worker.postMessage({type:'timing',track:m.track});return;}
 if(m.type==='frame'&&worker&&!current){current=m.request;timeout=setTimeout(()=>{send({type:'error',request:m.request,error:'Frame exceeded preview time limit.'});stop()},streamed?10000:2000);worker.postMessage({type:'frame',time:m.time,request:m.request,captions:m.captions,mode:m.mode});}
});
send({type:'sandbox-ready'});

