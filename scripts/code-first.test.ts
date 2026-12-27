import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NewProjectFields} from '../src/components/GuidedProjectsView';
import {parseVideoSettings,makeGuidedConfig} from '../studio/project-settings';
import {buildVideoCodePrompt} from '../src/video-code-prompt';
test('new project only asks for title and FPS, with FPS guidance',()=>{
 const html=renderToStaticMarkup(createElement(NewProjectFields,{settings:{title:'Robot',fps:24},onChange:()=>{}}));
 assert.equal((html.match(/<input\b/g)??[]).length,1);
 assert.equal((html.match(/<select\b/g)??[]).length,1);
 assert(html.includes('Video Title')&&html.includes('FPS')&&html.includes('Frames per second'));
 assert(!html.includes('Animation Style')&&!html.includes('Video Quality')&&!html.includes('Aspect Ratio')&&!html.includes('Duration (seconds)'));
});
test('title and FPS create valid placeholder config only',()=>{
 const settings=parseVideoSettings({title:'My Robot',fps:30});
 const config=makeGuidedConfig('my-robot',settings);
 assert.equal(config.title,'My Robot');assert.equal(config.fps,30);
 assert.equal(config.audio.musicMood,'none');assert.equal(config.durationSeconds,15);
 assert.throws(()=>parseVideoSettings({title:'Bad',fps:80}));
 assert.throws(()=>parseVideoSettings({title:'Bad',fps:24,quality:'4K'}));
});
test('AI prompt asks full bundle even for silent videos and gives code-defined settings',()=>{
 const prompt=buildVideoCodePrompt('export const projectConfig = {"id":"robot","fps":24};');
 for(const term of ['project.config.ts','scenes.ts','subtitles.ts','durationSeconds','3840','2160','category','aspectRatio','FPS','placeholder','spokenText'])assert(prompt.includes(term),term);
 assert(!prompt.includes('For silent animations output only scenes.ts'));
});


import {STUDIO_CODER_BRIEF} from '../studio/coder-brief';
import packageInfo from '../package.json';
test('copied coder brief is versioned, beginner-guided and requires real output verification',()=>{
 assert(STUDIO_CODER_BRIEF.includes('v'+packageInfo.version));
 for(const text of ['ONE numbered action at a time','exact Studio module, button label','Stop after each action','Ask only about missing','Save & Make Video','Open Code File','Export MP4','unsupported','8 GB RAM','separate sound/music/voice levels'])assert(STUDIO_CODER_BRIEF.toLowerCase().includes(text.toLowerCase()),text);
});
