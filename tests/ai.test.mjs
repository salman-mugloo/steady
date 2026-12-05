import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAIResult,learningContext,writingStarters,schemas} from '../dist/ai.js';
import {emptyState,emptyDay} from '../dist/core.js';
import {validateBackup} from '../dist/backup.js';
import {promptFor} from '../server.mjs';
test('AI plans reject overlaps, wrong categories and missing times',()=>{
 const t={title:'Writing',category:'IELTS',start:'09:00',end:'10:00'};
 assert.equal(validateAIResult('plan',{explanation:'Start small.',tasks:[t]}).tasks.length,1);
 assert.throws(()=>validateAIResult('plan',{explanation:'Plan',tasks:[t,{...t,start:'09:30'}]}));
 assert.throws(()=>validateAIResult('plan',{explanation:'Plan',tasks:[{...t,category:'Invented'}]}));
 assert.throws(()=>validateAIResult('plan',{explanation:'Plan',tasks:[{...t,end:''}]}));
});
test('coach context excludes journal, missed reasons, task reflections and Salah',()=>{
 const s=emptyState(),d=s.days['2026-11-06']=emptyDay();Object.assign(d,{journal:'SECRET',learned:'SECRET',missed:'SECRET',prayers:{Fajr:'prayed'},tasks:[{title:'Practice',category:'IELTS',start:'09:00',end:'10:00',done:true,note:'SECRET'}]});
 const c=learningContext(s,'2026-11-06');assert.equal(JSON.stringify(c).includes('SECRET'),false);assert.equal(JSON.stringify(c).includes('Fajr'),false);assert.equal(c.tasks[0].done,true);
});
test('old backups migrate and writing attempts survive round trips',()=>{
 const s=emptyState();delete s.ai;assert.deepEqual(validateBackup(s).ai,{exercises:[],attempts:[],drafts:[]});
 s.ai={exercises:[],attempts:[{id:'a',exerciseId:'study',date:'2026-11-06',text:'My answer.'}],drafts:[]};assert.equal(validateBackup(JSON.parse(JSON.stringify(s))).ai.attempts[0].text,'My answer.');
 s.ai.exercises.push({id:'bad'});assert.throws(()=>validateBackup(s));
});
test('IELTS paragraph typing history is valid backup data',()=>{const s=emptyState();s.typing.push({level:'IELTS paragraphs',date:'2026-11-06',wpm:30,accuracy:98});assert.equal(validateBackup(s).typing.length,1);});
test('request boundary rejects missing writing and reversed availability',()=>{assert.throws(()=>promptFor('feedback',{text:'',prompt:'Write'}));assert.throws(()=>promptFor('plan',{priorities:'IELTS',start:'17:00',end:'09:00'}));assert.throws(()=>promptFor('unknown',{}));});
test('chart sample matches the source data and sums to 100 each year',()=>{const e=writingStarters.find(e=>e.chart);assert.equal(e.chart.reduce((n,r)=>n+r.before,0),100);assert.equal(e.chart.reduce((n,r)=>n+r.after,0),100);assert.ok(e.passage.includes('15 percentage points'));});
test('AI exercises require definitions and schedules leave break gaps',()=>{
 assert.throws(()=>validateAIResult('review',{text:'You are Steady, a supportive coach. Return only JSON matching the schema.'}));assert.doesNotThrow(()=>validateAIResult('plan',{explanation:'Practise a concept.',tasks:[{title:'Break down matrix multiplication',category:'Maths',start:'09:00',end:'10:00'}]}));const e=writingStarters[0];assert.throws(()=>validateAIResult('passage',{...e,vocabulary:['curriculum']}));
 assert.throws(()=>validateAIResult('plan',{explanation:'Rest',tasks:[{title:'Lunch break',category:'Research',start:'09:00',end:'10:00'}]}));
 assert.throws(()=>validateAIResult('plan',{explanation:'Learn',tasks:[{title:'Write',category:'IELTS',start:'09:00',end:'10:00'},{title:'Type',category:'Typing',start:'10:00',end:'10:15'}]}));
});
test('plan schema constrains task count, concise titles and 24-hour time format',()=>{
 const plan=schemas.plan.properties.tasks;
 assert.equal(plan.minItems,1);assert.equal(plan.maxItems,5);assert.equal(plan.items.properties.title.maxLength,120);
 assert.ok(new RegExp(plan.items.properties.start.pattern).test('08:30'));
 assert.ok(!new RegExp(plan.items.properties.start.pattern).test('8:30 AM'));
 const t={title:'Practise algebra',category:'Maths',start:'08:00',end:'08:30'};
 assert.throws(()=>validateAIResult('plan',{explanation:'Plan',tasks:Array(6).fill(t)}),/one and five/);
});
