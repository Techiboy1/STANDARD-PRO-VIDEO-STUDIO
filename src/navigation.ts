import type {StudioModule, StudioTab} from './types';
export type Screen = {module:StudioModule;tab:StudioTab;slug:string};
export type History = {entries:Screen[];index:number};
export const initialHistory=():History=>({entries:[{module:'new',tab:'projects',slug:''}],index:0});
export function goTo(h:History,screen:Screen):History{
 const old=h.entries[h.index];
 if(old.module===screen.module&&old.tab===screen.tab&&old.slug===screen.slug)return h;
 const entries=[...h.entries.slice(0,h.index+1),screen].slice(-100);
 return {entries,index:entries.length-1};
}
export function stepHistory(h:History,delta:-1|1):History{
 const index=h.index+delta;return index<0||index>=h.entries.length?h:{...h,index};
}
export function forgetProject(h:History,slug:string):History{
 const entries=h.entries.filter(r=>r.slug!==slug);
 const index=h.entries.slice(0,h.index+1).filter(r=>r.slug!==slug).length-1;
 return entries.length?{entries,index:Math.max(0,index)}:initialHistory();
}
