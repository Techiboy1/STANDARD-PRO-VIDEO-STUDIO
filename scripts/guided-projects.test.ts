import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GuidedProjectsView } from '../src/components/GuidedProjectsView';
import type { ProjectSummary } from '../src/types';
const output={filename:'done-latest.mp4',sizeBytes:8,updatedAt:'2026-12-25T00:00:00Z',url:'/api/outputs/done-latest.mp4'};
const fixture=(id:string,title:string,latestOutput?:ProjectSummary['latestOutput'],updatedAt='2026-12-24T00:00:00Z'):ProjectSummary=>({id,title,description:'Fixture',category:'Video',width:1280,height:720,aspectRatio:'16:9',fps:24,durationSeconds:60,sceneCount:1,subtitleCount:0,musicMood:'none',updatedAt,latestOutput});
const projects=[fixture('draft','Unfinished Robot'),fixture('done','Finished Robot',output),fixture('revised','Revised Robot',output,'2026-12-26T00:00:00Z')];
const render=(mode:'new'|'saved',items=projects)=>renderToStaticMarkup(createElement(GuidedProjectsView,{mode,projects:items,onCreate:async()=>{},onDelete:async()=>{},onOpen:()=>{}}));
test('New Projects uses one creation button and shows only unfinished or edited drafts',()=>{
 const markup=render('new');
 assert.equal((markup.match(/<button[^>]*>[^<]*(?:<svg[\s\S]*?<\/svg>)?New Project<\/button>/g)??[]).length,1);
 assert(!markup.includes('Create New Project'));
 assert(markup.includes('Unfinished Robot'));
 assert(markup.includes('Delete Draft'));
 assert(markup.includes('Revised Robot'));
 assert(!markup.includes('Finished Robot'));
});
test('Saved Projects shows only currently completed exports',()=>{
 const markup=render('saved');
 assert(!markup.includes('Unfinished Robot'));
 assert(markup.includes('Finished Robot'));
 assert(!markup.includes('Revised Robot'));
 assert(markup.includes('MP4 saved'));
});
test('empty New Projects page explains how to start without a duplicate creation button',()=>{
 const markup=render('new',[]);
 assert(markup.includes('No unfinished projects'));
 assert(!markup.includes('Create New Project'));
});

