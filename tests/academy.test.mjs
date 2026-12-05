import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,dayKey} from '../dist/core.js';
import {validateBackup} from '../dist/backup.js';
import {mathIndex,mathModules,mathSources,mathURL,mathCorrect,mathScore,mathExam,mathMastered,mathStatus,mathFinish,mathSummary,freshAcademy,freshMathRecord} from '../dist/academy-core.js';

test('all five modules contain the requested chapters, usable practice and resources',()=>{
 const topics=[...mathIndex.values()];
 assert.equal(topics.length,106);
 assert.deepEqual(mathModules.map(m=>new Set(topics.filter(t=>t.module===m).map(t=>t.chapter)).size),[8,15,13,2,13]);
 for(const t of topics){
  assert.ok(t.concept&&t.formula&&t.name);
  assert.equal(t.bank.length,3);
  for(const [level,variants] of t.bank.entries()){
   assert.ok(variants.length);
   for(const [index,[problem,answer,reason]] of variants.entries()){
    assert.ok(problem&&reason&&Number.isFinite(answer),t.name);
    assert.ok(mathCorrect(t,{level,index,response:String(answer)}));
    assert.equal(mathCorrect(t,{level,index,response:''}),false);
   }
  }
  const links=mathSources(t);assert.ok(links.length>=2);
  assert.equal(new Set(links.map(l=>mathURL(l.url))).size,links.length);
 }
});
test('assessments require successful recall on different days and schedule revisions',()=>{
 const a=freshAcademy(),t=mathIndex.get('arithmetic-basic-percentages'),r=a.records[t.id]=freshMathRecord();
 const attempt=(day,responses)=>{
  const at=new Date(day+'T12:00:00').getTime();a.active=mathExam(t,0,at);
  assert.equal(a.active.end-at,300000);
  a.active.items.forEach((i,k)=>i.response=responses[k]);
  return mathFinish(a,t,at+1000);
 };
 r.finished='2026-11-09';
 assert.equal(mathScore(t,attempt(r.finished,['30','25','bad']).items),2);
 assert.equal(r.due,'2026-11-10');assert.equal(mathStatus(t,r,r.finished),'Needs Revision');
 attempt(r.finished,['30','25','500']);attempt(r.finished,['30','25','500']);
 assert.equal(mathMastered(t,r),false);
 attempt('2026-11-10',['30','25','500']);assert.equal(mathMastered(t,r),true);
 assert.equal(r.due,'2026-11-24');assert.equal(mathStatus(t,r,r.due),'Needs Revision');
 assert.equal(mathSummary(a).testCorrect,11);assert.equal(mathSummary(a).testCount,12);
 assert.equal(mathFinish(a,t),undefined);
});
test('older backups migrate and in-flight exams, notes, resource edits and progress round trip',()=>{
 const state=validateBackup(emptyState()),a=state.academy,t=[...mathIndex.values()][0],r=a.records[t.id]=freshMathRecord();
 const d=dayKey();r.studied[d]=75;r.notes.push({date:d,understood:'Integer signs',difficulty:'Order',revise:'Negative values'});
 a.active=mathExam(t,5);a.active.items[0].response='2';a.resources[t.id]=mathSources(t).slice(1);
 assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(state))).academy,a);
 a.active.items[0].index=9999;assert.throws(()=>validateBackup(state));a.active=null;
 a.resources[t.id][0].url='javascript:alert(1)';assert.throws(()=>validateBackup(state));
 assert.throws(()=>mathURL('https://name:secret@example.com/path'));
});

test('each topic offers a named video and customized resource lists migrate only once',()=>{
 const state=emptyState(),a=state.academy=freshAcademy();a.version=1;
 const topic=mathIndex.values().next().value;
 const custom={platform:'My notes',type:'Concept',title:'Notes',url:'https://example.org/notes'};
 a.resources[topic.id]=[custom];
 for(const t of mathIndex.values()){
  const video=mathSources(t).find(r=>r.type==='Video');
  assert.ok(video?.title&&video.platform,t.id);
  assert.equal(new URL(video.url).protocol,'https:');
  assert.doesNotMatch(video.url,/\.\.\.|\/search\b/);
 }
 const migrated=validateBackup(state);
 assert.deepEqual(migrated.academy.resources[topic.id],[mathSources(topic)[0],custom]);
 const restored=validateBackup(migrated);
 assert.deepEqual(restored.academy,migrated.academy);
 restored.academy.resources[topic.id].shift();
 assert.deepEqual(validateBackup(restored).academy.resources[topic.id],[custom]);
});
