import {drawCartoonWorld,drawCartoonActor,drawCartoonAnimal,drawCinematicCartoon3D,cinematicCameraAt,motionAt,type ProjectConfig,type SceneDefinition,type SubtitleCue} from '../../studio';
export const projectConfig:ProjectConfig={id:'cartoon-engine-story',title:'The Little Forest Friend',description:'Original code-only cartoon: characters walk, react, speak and help a rabbit.',category:'2D + native 3D',width:1920,height:1080,aspectRatio:'16:9',fps:24,durationSeconds:16,backgroundColor:'#8bc9eb',palette:{primary:'#287f65',secondary:'#a5d6aa',accent:'#e6a44f',surface:'#253a35',text:'#ffffff',muted:'#b4c6b9'},audio:{musicMood:'none',musicVolume:0,masterVolume:.9,voiceoverVolume:1},sfx:[{at:5.3,kind:'pop',volume:.18},{at:11.8,kind:'bird-chirp',volume:.25}],subtitles:{enabled:true,position:'bottom',fontSizeScale:1.35},renderPreset:'high'};
export const subtitles:SubtitleCue[]=[
 {start:.4,end:3.75,speaker:'Milo',text:'Look, Nora! A little rabbit.',voice:'male',language:'en-US'},
 {start:4.1,end:7.6,speaker:'Nora',text:'Come on, let us help it find home.',voice:'female',language:'en-US'},
 {start:8.45,end:11.55,speaker:'Milo',text:'Here is the forest path, little friend.',voice:'male',language:'en-US'},
 {start:12.1,end:15.6,speaker:'Nora',text:'We did it! You are home now!',voice:'female',language:'en-US'}
];
export const scenes:SceneDefinition[]=[
 {id:'forest-friend',title:'A new friend · 2D',duration:8,transitionIn:'cut',render:({ctx,width,height,sceneTime:t,mouthForSpeaker,motion})=>{
  drawCartoonWorld(ctx,width,height,{place:'forest',time:t,cameraX:motion?.('forestPan',t*9)??t*9,day:'day',seed:3});
  ctx.save();ctx.scale(width/640,height/360);
  const x=motionAt([{at:0,value:94},{at:2.7,value:265,ease:'smooth'},{at:8,value:265,ease:'hold'}],t);
  const y=motionAt([{at:0,value:45},{at:3.7,value:164,ease:'smooth'},{at:8,value:164,ease:'hold'}],t);
  drawCartoonActor(ctx,{x:y,y:317,scale:.98,time:t,action:t<3.7?'walk':t<6?'talk':'wave',emotion:'happy',skin:'#bc805d',hair:'#292e40',shirt:'#9467a7',pants:'#375b73',hairStyle:'long',seed:3,speaker:'Nora',mouth:mouthForSpeaker?.('Nora')});
  drawCartoonActor(ctx,{x,y:317,scale:1.05,time:t,action:t<2.7?'walk':t<4?'point':'talk',emotion:t<2?'curious':'happy',shirt:'#f5ad47',hairStyle:'curly',speaker:'Milo',mouth:mouthForSpeaker?.('Milo')});
  drawCartoonAnimal(ctx,{kind:'rabbit',x:440+Math.sin(t*.6)*6,y:319,scale:.84,time:t,action:t>5?'jump':'idle',facing:-1});
  ctx.restore();
 }},
 {id:'forest-path',title:'Finding home · native 3D',duration:8,transitionIn:'crossfade',transitionDuration:.5,render:({ctx,width,height,sceneTime:t,mouthForSpeaker})=>{
  const camera=cinematicCameraAt(t,[{at:0,position:[3.8,2.8,8.4],target:[0,1,-.15],fov:43},{at:4,position:[2.0,2.0,6.7],target:[0,1.13,.2],fov:40},{at:8,position:[-1.2,2.2,6.6],target:[0,1.1,.15],fov:42}]);
  const move=motionAt([{at:0,value:-.8},{at:3,value:0,ease:'smooth'},{at:8,value:0,ease:'hold'}],t);
  drawCinematicCartoon3D(ctx,width,height,{world:{place:'forest',time:t},camera,day:'sunset',actors:[
   {position:[-1.1+move,0,0],time:t,action:t<3?'walk':'wave',emotion:'happy',yaw:.15,shirt:'#f4aa47',hairStyle:'curly',mouth:mouthForSpeaker?.('Milo')},
   {position:[1.12+move,0,-.2],time:t,action:t<3?'walk':t<5?'talk':'wave',emotion:'happy',yaw:-.34,skin:'#bc805d',hair:'#292e40',shirt:'#9467a7',hairStyle:'long',mouth:mouthForSpeaker?.('Nora')}],
   animals:[{kind:'rabbit',position:[.1+move,0,1.0],scale:.70,time:t,action:t<3?'walk':'jump',yaw:.05}]
  });
 }}
];
