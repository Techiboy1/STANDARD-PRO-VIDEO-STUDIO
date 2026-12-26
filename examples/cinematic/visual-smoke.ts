import {createCanvas} from '@napi-rs/canvas';
import {renderProjectFrame} from '../../studio';
import {projectConfig,scenes,subtitles} from './cinematic-preview-sample';
import type {StudioCanvasContext} from '../../studio/types';
import fs from 'node:fs';
const p={config:projectConfig,scenes,subtitles};
const sheet=createCanvas(1280,720),tile=createCanvas(640,360),ctx=tile.getContext('2d') as unknown as StudioCanvasContext;
for(const [i,t] of [1.5,6.5,9.5,14.5].entries()){
 renderProjectFrame(ctx,p,t,{overrideWidth:640,overrideHeight:360});sheet.getContext('2d').drawImage(tile,i%2*640,Math.floor(i/2)*360);
}
fs.writeFileSync('output/Cinematic-Cartoon-Storyboard.png',sheet.toBuffer('image/png'));
const full=createCanvas(3840,2160);
renderProjectFrame(full.getContext('2d') as unknown as StudioCanvasContext,{...p,config:{...p.config,width:3840,height:2160}},13.1);
fs.writeFileSync('output/Cinematic-Cartoon-4K-Frame.png',full.toBuffer('image/png'));
console.log('Rendered 4 scene samples and actual 3840x2160 frame.');
