import assert from 'node:assert/strict';import test from 'node:test';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {UpdatesView} from '../src/components/UpdatesView';
test('updates has only Updates and User Guide tabs with version before update button and release history below',()=>{const html=renderToStaticMarkup(React.createElement(UpdatesView,{updates:{info:null,busy:false,error:'',check:()=>{}}}));assert.equal((html.match(/role="tab"/g)||[]).length,2);assert(html.indexOf('Current version')>=0);assert(html.indexOf('Current version')<html.indexOf('Check for updates'));assert(html.indexOf('Check for updates')<html.indexOf('Release Notes'));});

import {StudioHeader} from '../src/components/StudioHeader';
test('desktop red update badge appears only when a newer official release is confirmed',()=>{const props={activeModule:'new' as const,theme:'dark' as const,onToggleTheme:()=>{},onSelectTab:()=>{},canBack:false,canForward:false,navigationLocked:false,onBack:()=>{},onForward:()=>{},onSelectModule:()=>{}};assert(!renderToStaticMarkup(React.createElement(StudioHeader,{...props,updateAvailable:false})).includes('New Studio update available'));const html=renderToStaticMarkup(React.createElement(StudioHeader,{...props,updateAvailable:true}));assert(html.includes('New Studio update available')&&html.includes('bg-red-500'));});

import fs from 'node:fs';
test('neon treatment is scoped to the Studio header and preserves controls in both themes',()=>{
 const props={activeModule:'new' as const,theme:'dark' as const,onToggleTheme:()=>{},onSelectTab:()=>{},canBack:true,canForward:true,navigationLocked:false,onBack:()=>{},onForward:()=>{},onSelectModule:()=>{}};
 for(const theme of ['dark','light'] as const){const html=renderToStaticMarkup(React.createElement(StudioHeader,{...props,theme,updateAvailable:true}));assert.match(html,/<header class="[^"]*studio-neon-topbar/);assert.match(html,/studio-header-control/);assert(html.includes('Select module')&&html.includes('New Studio update available'));assert(!html.includes('bg-[#047857]'));}
 const css=fs.readFileSync('src/index.css','utf8');assert.match(css,/\.studio-neon-topbar\s*\{[^}]*linear-gradient/s);assert.match(css,/\.studio-neon-topbar \.studio-header-control/);
});
test('updates identifies the installed build rather than mislabeling it as workspace',()=>{
 const info={currentVersion:'1.0.9',latestVersion:'1.0.10',available:true,status:'Update available',installerUpdates:true,downloadable:true};
 const html=renderToStaticMarkup(React.createElement(UpdatesView,{updates:{info,busy:false,error:'',check:()=>{}}}));assert(html.includes('Installed desktop'));assert(!html.includes('Local workspace'));assert(html.includes('Download Update'));
});
test('verified pending release offers direct install and restart, never manual tray exit',()=>{
 const info={currentVersion:'1.0.9',latestVersion:'1.0.10',available:true,status:'Update available',installerUpdates:true,downloadable:true,pendingVersion:'1.0.10',restartSupported:true};
 const html=renderToStaticMarkup(React.createElement(UpdatesView,{updates:{info,busy:false,error:'',check:()=>{}}}));
 assert(html.includes('Install &amp; Restart'));assert(!html.includes('exit Studio from the tray'));
});


test('current installed version remains distinct from pending release and raw Markdown is not displayed',()=>{
 const info={currentVersion:'1.0.11',latestVersion:'1.0.12',available:true,status:'Update available',installerUpdates:true,downloadable:true,pendingVersion:'1.0.12',restartSupported:true,notes:'## Update details\n- Safe notes'};
 const html=renderToStaticMarkup(React.createElement(UpdatesView,{updates:{info,busy:false,error:'',check:()=>{}}}));
 assert(html.includes('Current version: 1.0.11'));assert(html.includes('Latest release: 1.0.12'));assert(html.includes('Current version stays 1.0.11 until Studio restarts')); assert(html.includes('Update details')&&!html.includes('## Update details'));assert(html.includes('Install &amp; Restart'));
});
