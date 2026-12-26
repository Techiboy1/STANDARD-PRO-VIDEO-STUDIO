import assert from 'node:assert/strict';
import {test} from 'node:test';
import {initialHistory, goTo, stepHistory, forgetProject} from '../src/navigation';
test('back and forward retain exact screen and project; new navigation truncates forward history',()=>{
 let h=initialHistory();
 h=goTo(h,{module:'recent',tab:'projects',slug:''});
 h=goTo(h,{module:'recent',tab:'code',slug:'fixture'});
 h=goTo(h,{module:'recent',tab:'preview',slug:'fixture'});
 h=stepHistory(h,-1);assert.equal(h.entries[h.index].tab,'code');
 h=stepHistory(h,1);assert.equal(h.entries[h.index].tab,'preview');
 h=stepHistory(h,-1);h=goTo(h,{module:'updates',tab:'updates',slug:''});
 assert.equal(h.index,h.entries.length-1);assert.equal(stepHistory(h,1),h);
 h=forgetProject(h,'fixture');assert(!h.entries.some(r=>r.slug==='fixture'));
 assert.equal(h.entries[h.index].module,'updates');
});
