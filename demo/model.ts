import {makeGuidedConfig,parseVideoSettings} from '../studio/project-settings';
export type DemoProject={id:string;title:string;fps:number;code:string;status:'draft'|'previewed';updatedAt:number};
export type CodeModules=Record<string,string>;
const keys=['project.config.ts','scenes.ts','subtitles.ts'];
export function makeDemoProject(title:string,fps:number,id=crypto.randomUUID().replaceAll('-','').slice(0,24)):DemoProject{
 const settings=parseVideoSettings({title,fps});
 const config=makeGuidedConfig(id,{...settings,quality:'HD',duration:12,style:'3D'});
 config.subtitles.enabled=true;
 const code='import {box3D,sphere3D,drawMeshScene3D} from "../../studio";\nexport const projectConfig='+JSON.stringify(config,null,2)+';\n'+
 'export const subtitles=[{start:0.2,end:4,text:"Welcome to Video Studio!",speaker:"Narrator",voice:"female-en"},{start:5,end:9,text:"Make your own scene with code.",speaker:"Robot",voice:"cartoon-en",pitch:1.1}];\n'+
 'export const scenes=[{id:"intro",title:"Studio demo",duration:12,render:({ctx,width,height,time,dialogue})=>{ctx.fillStyle="#121417";ctx.fillRect(0,0,width,height);drawMeshScene3D(ctx,width,height,[{mesh:box3D(2,2,2),color:"#14b8a6",position:[-1.3,0,0],rotation:[0.4,time,0]},{mesh:sphere3D(1,16,10),color:"#f59e0b",position:[1.3,0,0]}],{camera:{position:[0,0,7],target:[0,0,0],fov:45}});ctx.font="bold 46px Arial";ctx.fillStyle="#ffffff";ctx.textAlign="center";ctx.fillText(dialogue?.speaker||"Code to video",width/2,75);}}];';
 return {id,title:settings.title,fps:settings.fps,code,status:'draft',updatedAt:Date.now()};
}
export function visibleDemoProjects(items:DemoProject[],mode:'new'|'saved'){return items.filter(p=>mode==='new'?p.status==='draft':p.status==='previewed').sort((a,b)=>b.updatedAt-a.updatedAt);}
function unfence(s:string){const t=s.trim();const match=t.match(/^\x60\x60\x60(?:ts|typescript|js|javascript|json)?\s*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i);return match?match[1]:s}
export function parseDemoCode(raw:string):CodeModules{
 const code=unfence(raw);if(code.includes('STUDIO_CINEMATIC_SHOTS_BEGIN'))throw Error('The internal Blender cinematic skill requires desktop Studio and its local renderer.');if(!code.trim()||new TextEncoder().encode(code).length>450000)throw Error('Enter video code under 450 KB.');
 if(!code.trimStart().startsWith('{'))return {'scenes.ts':code};
 let data:unknown;try{data=JSON.parse(code);}catch{throw Error('Invalid complete video JSON.');}
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length!==3||!keys.every(k=>typeof(data as CodeModules)[k]==='string'))throw Error('Video JSON needs the three project code files.');
 return Object.fromEntries(keys.map(k=>[k,unfence((data as CodeModules)[k])]));
}
export function previewDimensions(width:number,height:number){const scale=Math.min(1,960/Math.max(width,height));return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};}
export const storageKey='standard-pro-video-studio-demo-v1';
export function readDemoProjects():DemoProject[]{try{const parsed=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(parsed)?parsed.filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&typeof p.fps==='number'&&typeof p.code==='string'&&['draft','previewed'].includes(p.status)&&Number.isFinite(p.updatedAt)).slice(0,60):[]}catch{return[]}}


