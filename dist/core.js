export const VERSION=1;
export const categories=['IELTS','Python & ML','Maths','DSA','German','Typing','Internship','Research','Germany','Personal'];
export const prayerNames=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
export function dayKey(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
export function dateLabel(key,options={weekday:'long',day:'numeric',month:'long'}){return new Date(key+'T12:00:00').toLocaleDateString('en-IN',options);}
export function minutes(time){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return NaN;return Number(time.slice(0,2))*60+Number(time.slice(3));}
export function duration(task){return minutes(task.end)-minutes(task.start);}
export function humanMinutes(value){return value>=60?`${Math.floor(value/60)}h${value%60?' '+value%60+'m':''}`:`${value}m`;}
export function emptyState(){return {version:VERSION,ai:{exercises:[],attempts:[],drafts:[]},days:{},lessons:{},typing:[],typingLessons:[],projects:[],books:[],customCourses:[],events:[],speedLibrary:[],speedStats:[],journey:{},settings:{name:'Salman Mugloo',examDate:'2026-12-28',method:'1',prayersOnline:false,solid:false},timer:null};}
export function emptyDay(){return {planned:false,tasks:[],journal:'',learned:'',missed:'',prayers:{},prayerTimes:null};}
export function validatePlan(tasks){if(!tasks.length)return 'Add at least one task to make your plan.';for(const t of tasks){if(!t.title?.trim())return 'Give every task a name, or remove the empty row.';if(!Number.isFinite(minutes(t.start))||!Number.isFinite(minutes(t.end)))return 'Choose a start and end time for every task.';if(duration(t)<=0)return 'End times must be later than start times. Split overnight tasks across days.';}const ordered=[...tasks].sort((a,b)=>minutes(a.start)-minutes(b.start));for(let i=1;i<ordered.length;i++)if(minutes(ordered[i].start)<minutes(ordered[i-1].end))return `“${ordered[i].title}” overlaps with “${ordered[i-1].title}”. Adjust their times.`;return '';}
export function sortedTasks(tasks){return [...tasks].sort((a,b)=>minutes(a.start)-minutes(b.start));}
export function nextTask(tasks,nowMinutes){const pending=sortedTasks(tasks).filter(t=>!t.done);return pending.find(t=>minutes(t.start)<=nowMinutes&&minutes(t.end)>nowMinutes)||pending.find(t=>minutes(t.start)>=nowMinutes)||pending[0]||null;}
export function progress(state,from,to,category='All'){const rows=Object.entries(state.days).filter(([key,day])=>key>=from&&key<=to&&day.planned).sort(([a],[b])=>a.localeCompare(b)).map(([date,day])=>{const tasks=day.tasks.filter(t=>category==='All'||t.category===category);return {date,planned:tasks.length,completed:tasks.filter(t=>t.done).length,minutes:tasks.filter(t=>t.done).reduce((a,t)=>a+duration(t),0)};});return {rows,planned:rows.reduce((a,r)=>a+r.planned,0),completed:rows.reduce((a,r)=>a+r.completed,0),minutes:rows.reduce((a,r)=>a+r.minutes,0)};}
export function validateCoreBackup(value){const fail=()=>{throw new Error('This file is not a valid Steady backup. Your current records have not changed.');};if(!value||value.version!==VERSION||!value.days||typeof value.days!=='object'||Array.isArray(value.days))fail();const text=(v,n=200000)=>typeof v==='string'&&v.length<=n;for(const [key,day] of Object.entries(value.days)){if(!/^\d{4}-\d{2}-\d{2}$/.test(key)||dayKey(new Date(key+'T12:00:00'))!==key||!day||!Array.isArray(day.tasks)||typeof day.planned!=='boolean'||!text(day.journal)||!text(day.learned)||!text(day.missed)||!day.prayers||typeof day.prayers!=='object')fail();if(day.tasks.some(t=>!t.skipped)&&validatePlan(day.tasks.filter(t=>!t.skipped)))fail();const ids=new Set();for(const t of day.tasks){if(!text(t.id,100)||! /^[A-Za-z0-9_-]+$/.test(t.id)||ids.has(t.id)||!text(t.title,120)||!categories.includes(t.category)||typeof t.done!=='boolean'||!text(t.note||''))fail();if(t.skipped!==undefined&&typeof t.skipped!=='boolean')fail();if(t.skipReason!==undefined&&!text(t.skipReason,1000))fail();ids.add(t.id);}for(const [name,status]of Object.entries(day.prayers))if(!prayerNames.includes(name)||!['prayed','missed','unrecorded'].includes(status))fail();if(day.prayerTimes){if(typeof day.prayerTimes!=='object'||!prayerNames.every(p=>Number.isFinite(minutes(day.prayerTimes[p]))))fail();}}if(!value.settings||!text(value.settings.name,80)||!['1','2','3','4','5'].includes(value.settings.method)||typeof value.settings.solid!=='boolean'||typeof value.settings.prayersOnline!=='boolean'||!/^\d{4}-\d{2}-\d{2}$/.test(value.settings.examDate))fail();if(!value.lessons||typeof value.lessons!=='object'||Array.isArray(value.lessons)||!Array.isArray(value.typing)||!Array.isArray(value.projects)||!value.journey||typeof value.journey!=='object')fail();for(const entry of Object.values(value.lessons))if(!entry||!text(entry.date,10)||!text(entry.evidence,10000))fail();for(const t of value.typing)if(!t||!text(t.date,10)||!['Characters','Words','Sentences','IELTS paragraphs','AI lesson'].includes(t.level)||!Number.isFinite(t.wpm)||t.wpm<0||!Number.isFinite(t.accuracy)||t.accuracy<0||t.accuracy>100)fail();for(const p of value.projects)if(!p||!text(p.id,100)||! /^[A-Za-z0-9_-]+$/.test(p.id)||!text(p.title,150)||!text(p.note,10000)||!text(p.due,10)||(p.due!==''&&!/^\d{4}-\d{2}-\d{2}$/.test(p.due))||!['Planned','In progress','Done'].includes(p.status))fail();for(const v of Object.values(value.journey))if(typeof v!=='boolean')fail();if(value.customCourses!==undefined){if(!Array.isArray(value.customCourses))fail();for(const c of value.customCourses){if(!c||!text(c.id,100)||!/^[A-Za-z0-9_-]+$/.test(c.id)||!text(c.name,140)||!c.name.trim()||(c.description!==undefined&&!text(c.description,1000))||(c.resourceUrl!==undefined&&c.resourceUrl!==''&&(!text(c.resourceUrl,500)||!/^https?:\/\//i.test(c.resourceUrl)))||!Array.isArray(c.topics))fail();for(const tp of c.topics)if(!tp||!text(tp.id,100)||!/^[A-Za-z0-9_-]+$/.test(tp.id)||!text(tp.title,180)||!tp.title.trim()||(tp.notes!==undefined&&!text(tp.notes,10000))||typeof tp.done!=='boolean')fail();}}if(value.settings.hiddenLearning!==undefined&&(!Array.isArray(value.settings.hiddenLearning)||!value.settings.hiddenLearning.every(s=>text(s,80))))fail();if(value.settings.deletedLearning!==undefined&&(!Array.isArray(value.settings.deletedLearning)||!value.settings.deletedLearning.every(s=>text(s,80))))fail();if(value.books!==undefined){if(!Array.isArray(value.books))fail();for(const b of value.books)if(!b||!text(b.id,100)||!/^[A-Za-z0-9_-]+$/.test(b.id)||!text(b.title,180)||!b.title.trim()||(b.author!==undefined&&!text(b.author,120))||!text(b.completedDate||'',10)||(b.completedDate&&!/^\d{4}-\d{2}-\d{2}$/.test(b.completedDate))||!text(b.summary||'',20000))fail();}if(value.speedLibrary!==undefined){if(!Array.isArray(value.speedLibrary))fail();for(const item of value.speedLibrary)if(!item||!text(item.id,100)||!/^[A-Za-z0-9_-]+$/.test(item.id)||!text(item.title,160)||!item.title.trim()||!text(item.text,100000)||(item.pos!==undefined&&(!Number.isInteger(item.pos)||item.pos<0)))fail();}if(value.speedStats!==undefined){if(!Array.isArray(value.speedStats))fail();for(const s of value.speedStats)if(!s||!text(s.date,10)||!Number.isFinite(s.words)||s.words<0||!Number.isFinite(s.wpm)||s.wpm<50)fail();}if(value.events!==undefined){if(!Array.isArray(value.events))fail();for(const ev of value.events)if(!ev||!text(ev.id,100)||!/^[A-Za-z0-9_-]+$/.test(ev.id)||!text(ev.title,180)||!ev.title.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(ev.date||'')||(ev.time!==undefined&&ev.time!==''&&!/^\d{2}:\d{2}$/.test(ev.time))||(ev.category!==undefined&&!text(ev.category,40))||(ev.notes!==undefined&&!text(ev.notes,5000)))fail();}if(value.settings.hiddenSections!==undefined&&(!Array.isArray(value.settings.hiddenSections)||!value.settings.hiddenSections.every(s=>['today','calendar','coach','learn','speed','progress','salah','journal','notebook','projects','books','journey'].includes(s))))fail();if(value.settings.prioritySubjects!==undefined&&(!Array.isArray(value.settings.prioritySubjects)||!value.settings.prioritySubjects.every(s=>categories.includes(s))))fail();if(value.typingLessons!==undefined&&!Array.isArray(value.typingLessons))fail();for(const l of value.typingLessons||[]){if(!l||!text(l.id,100)||!text(l.title,140)||!text(l.text,2000)||!Array.isArray(l.focusKeys)||l.focusKeys.length>6||!l.focusKeys.every(k=>typeof k==='string'&&k.length===1)||!Array.isArray(l.tips)||l.tips.length>5||!l.tips.every(t=>text(t,240)))fail();}for(const key of ['salahNotifications','salahSound','onboarded'])if(value.settings[key]!==undefined&&typeof value.settings[key]!=='boolean')fail();for(const key of ['salahCity','salahCountry'])if(value.settings[key]!==undefined&&!text(value.settings[key],100))fail();if(value.settings.salahSchool!==undefined&&!['0','1'].includes(value.settings.salahSchool))fail();if(value.settings.bio!==undefined&&!text(value.settings.bio,160))fail();if(value.settings.accent!==undefined&&!['sage','ocean','amber','violet','rose','slate'].includes(value.settings.accent))fail();if(value.settings.appIcon!==undefined&&!['default','ocean','amber','minimal'].includes(value.settings.appIcon))fail();if(value.settings.lockHash!==undefined&&value.settings.lockHash!==''&&!/^[0-9a-f]{64}$/.test(value.settings.lockHash))fail();const clean=JSON.parse(JSON.stringify(value));clean.ai ||= {exercises:[],attempts:[],drafts:[]};clean.books=Array.isArray(clean.books)?clean.books:[];clean.customCourses=Array.isArray(clean.customCourses)?clean.customCourses:[];clean.events=Array.isArray(clean.events)?clean.events:[];clean.speedLibrary=Array.isArray(clean.speedLibrary)?clean.speedLibrary:[];clean.speedStats=Array.isArray(clean.speedStats)?clean.speedStats:[];clean.typingLessons=Array.isArray(clean.typingLessons)?clean.typingLessons:[];clean.timer=null;return clean;}
export function typingScore(target,input,elapsedMs){let correct=0;for(let i=0;i<input.length;i++)if(input[i]===target[i])correct++;const ms=Math.max(1000,Number.isFinite(elapsedMs)?elapsedMs:0);return {accuracy:input.length?Math.round(correct/input.length*100):0,wpm:Math.min(250,Math.round(correct/5/(ms/60000)))};}
export function typingKeyStats(target,input){
 const stats={};
 for(let i=0;i<input.length;i++){
  const expected=target[i]; if(expected===undefined||/\s/.test(expected))continue;
  const key=/[A-Z]/.test(expected)?expected.toLowerCase():expected;
  if(!stats[key])stats[key]={attempts:0,errors:0};
  stats[key].attempts+=1;
  if(input[i]!==expected)stats[key].errors+=1;
 }
 return stats;
}
export function typingStats(entries,limit=20){
 const rows=Array.isArray(entries)?entries.slice(-Math.max(1,Math.min(100,limit))):[];
 const keys={}; let attempts=0,errors=0,elapsed=0;
 for(const row of rows){
  if(!row||typeof row!=='object')continue;
  elapsed+=Number.isFinite(row.elapsedMs)?Math.max(0,row.elapsedMs):0;
  for(const [key,v] of Object.entries(row.keyStats||{})){
   if(!v||!Number.isFinite(v.attempts)||!Number.isFinite(v.errors))continue;
   if(!keys[key])keys[key]={attempts:0,errors:0};
   keys[key].attempts+=v.attempts; keys[key].errors+=v.errors;
   attempts+=v.attempts; errors+=v.errors;
  }
 }
 const weakKeys=Object.entries(keys)
  .filter(([key,v])=>v.attempts>=3&&v.errors>0&&key.trim())
  .map(([key,v])=>({key,attempts:v.attempts,errors:v.errors,errorRate:Math.round(v.errors/v.attempts*1000)/10}))
  .sort((a,b)=>b.errorRate-a.errorRate||b.errors-a.errors)
  .slice(0,6);
 const valid=rows.filter(r=>r&&Number.isFinite(r.wpm)&&Number.isFinite(r.accuracy));
 return {
  sessions:valid.length,
  avgAccuracy:valid.length?Math.round(valid.reduce((n,r)=>n+r.accuracy,0)/valid.length*10)/10:0,
  avgWpm:valid.length?Math.round(valid.reduce((n,r)=>n+r.wpm,0)/valid.length*10)/10:0,
  bestWpm:valid.length?Math.max(...valid.map(r=>r.wpm)):0,
  totalMinutes:Math.round(elapsed/60000*10)/10,
  last:valid.at(-1)||null,
  recent:valid.slice(-8).map(r=>({date:r.date,level:r.level,wpm:r.wpm,accuracy:r.accuracy})),
  weakKeys,
  totalAttempts:attempts,
  totalErrors:errors,
  hasKeyData:attempts>0
 };
}

