import {academyVideos} from './academy-videos.js';
import {academyTopics} from './academy-content.js';
import {dayKey} from './core.js';
import {shiftDate} from './routine.js';
export const mathIndex=new Map(academyTopics.map(t=>[t.id,t]));
export const mathModules=[...new Set(academyTopics.map(t=>t.module))];
export const freshAcademy=()=>({version:2,records:{},resources:{},active:null});
export const freshMathRecord=()=>({studied:{},practice:[],tests:[],notes:[],finished:'',revisions:[],due:''});
export function mathURL(input){let u;try{u=new URL(input)}catch{throw Error('Enter a full https:// or http:// address.')}if(!['http:','https:'].includes(u.protocol)||!u.hostname||u.username||u.password||u.href.length>2048)throw Error('Use a web address without embedded credentials.');return u.href}
export function mathSources(t){
 const kh={Arithmetic:'arithmetic',Algebra:'algebra',Geometry:'geometry',Mensuration:'geometry',Trigonometry:'trigonometry'}[t.module];
 const ix={'Number System':'numbers',Simplification:'simplification',Percentage:'percentage','Ratio and Proportion':'ratio-and-proportion',Average:'average','Profit and Loss':'profit-and-loss','Time and Work':'time-and-work','Simple and Compound Interest':t.name.startsWith('Compound')||t.name.startsWith('Annual')?'compound-interest':'simple-interest','2D Mensuration':'area','3D Mensuration':'volume-and-surface-area','Heights and Distances':'height-and-distance',Logarithms:'logarithm'}[t.chapter];
 const ref=(platform,type,title,url)=>({platform,type,title,url});
 const a=[ref('Khan Academy','Concept','Course: '+kh+' · look for '+t.name,'https://www.khanacademy.org/math/'+kh),ref('NCERT','Foundation',(t.module==='Arithmetic'?'Classes 6–8':t.module==='Trigonometry'?'Classes 10–12':'Classes 8–11')+' · textbook catalog: '+t.name,'https://ncert.nic.in/textbook.php')];
 if(ix)a.push(ref('IndiaBIX','Practice','Topic practice: '+ix.replaceAll('-',' '),'https://www.indiabix.com/aptitude/'+ix+'/'));
 if(t.module==='Arithmetic'||t.module==='Mensuration')a.push(ref('Abhyas Academy','Practice','Additional quantitative aptitude catalog','https://abhyasacademy.abhyasonline.in/contents/Quantitative%20Aptitude%20Proficiency/Quantitative/'),ref('Quescol','Practice','Placement aptitude catalog','https://quescol.com/placement-preparation/quantitative-aptitude/'));
 a.unshift(academyVideos[t.id]);
 return a;
}
export function mathCorrect(t,item){const a=String(item.response??'').trim();if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(a))return false;return Math.abs(Number(a)-t.bank[item.level][item.index][1])<1e-7}
export function mathScore(t,items){return items.reduce((n,i)=>n+Number(mathCorrect(t,i)),0)}
export function mathMastered(t,r){const last=r.tests.slice(-2);return !!r.finished&&last.length===2&&last[0].date!==last[1].date&&last.every(x=>mathScore(t,x.items)/x.items.length>=.8)}
export function mathStatus(t,r,today=dayKey()){if(!r)return 'Not Started';if(r.due&&r.due<=today)return 'Needs Revision';const recent=r.practice.slice(-3);if(recent.length&&recent.some(i=>!mathCorrect(t,i))&&(!r.tests.length||recent.at(-1).at>r.tests.at(-1).at))return 'Needs Revision';if(r.tests.length&&mathScore(t,r.tests.at(-1).items)/r.tests.at(-1).items.length<.8)return 'Needs Revision';if(mathMastered(t,r))return 'Mastered';return r.finished?'Learning Completed':'In Progress'}
export function mathExam(t,seq,now=Date.now()){return {id:t.id,end:now+5*60000,items:t.bank.map((v,level)=>({level,index:v.length===1?0:1+(seq+level)%(v.length-1),response:''}))}}
export function mathFinish(a,t,now=Date.now()){if(a.active?.id!==t.id)return;const r=a.records[t.id],at=Math.min(now,a.active.end),date=dayKey(new Date(at));const test={date,at,items:a.active.items.map(i=>({...i}))};r.tests.push(test);a.active=null;r.due=shiftDate(date,mathScore(t,test.items)/3<.8?1:mathMastered(t,r)?14:3);return test}
export function mathSummary(a,from='0000',to='9999'){let seconds=0,attempted=0,correct=0,testCount=0,testCorrect=0;const dates=new Set();for(const [id,r]of Object.entries(a.records)){const t=mathIndex.get(id);for(const [d,s]of Object.entries(r.studied))if(d>=from&&d<=to){seconds+=s;dates.add(d)}for(const p of r.practice)if(p.date>=from&&p.date<=to){attempted++;correct+=Number(mathCorrect(t,p));dates.add(p.date)}for(const x of r.tests)if(x.date>=from&&x.date<=to){testCount+=x.items.length;testCorrect+=mathScore(t,x.items);dates.add(x.date)}}let streak=0,d=dayKey();if(!dates.has(d))d=shiftDate(d,-1);while(dates.has(d)){streak++;d=shiftDate(d,-1)}return {seconds,attempted,correct,testCount,testCorrect,streak}}
export function validateAcademy(a){if(a===undefined)return freshAcademy();const fail=()=>{throw Error('Invalid Mathematics Academy backup. Your records have not changed.')},obj=x=>x&&typeof x==='object'&&!Array.isArray(x),str=(x,n)=>typeof x==='string'&&x.length<=n,day=x=>str(x,10)&&/^\d{4}-\d\d-\d\d$/.test(x)&&dayKey(new Date(x+'T12:00:00'))===x,num=x=>Number.isSafeInteger(x)&&x>=0;
 if(!obj(a)||![1,2].includes(a.version)||!obj(a.records)||!obj(a.resources))fail();
 function item(t,i){if(!obj(i)||!num(i.level)||!num(i.index)||!t.bank[i.level]?.[i.index]||!str(i.response,64))fail()}
 for(const [id,r] of Object.entries(a.records)){const t=mathIndex.get(id);if(!t||!obj(r)||!obj(r.studied)||!Array.isArray(r.practice)||!Array.isArray(r.tests)||!Array.isArray(r.notes)||!Array.isArray(r.revisions)||!r.revisions.every(day)||!(r.finished===''||day(r.finished))||!(r.due===''||day(r.due)))fail();for(const [d,sec]of Object.entries(r.studied))if(!day(d)||!num(sec))fail();for(const i of r.practice){item(t,i);if(!day(i.date)||!num(i.at))fail()}for(const x of r.tests){if(!obj(x)||!day(x.date)||!num(x.at)||!Array.isArray(x.items)||x.items.length!==3)fail();x.items.forEach((i,k)=>{item(t,i);if(i.level!==k)fail()})}for(const x of r.notes)if(!obj(x)||!day(x.date)||!str(x.understood,2000)||!str(x.difficulty,2000)||!str(x.revise,2000))fail()}
 for(const [id,links]of Object.entries(a.resources)){if(!mathIndex.has(id)||!Array.isArray(links)||links.length>(a.version===1?40:41))fail();for(const l of links){if(!obj(l)||!str(l.platform,80)||!str(l.title,160)||!['Concept','Practice','Foundation','Video'].includes(l.type)||!str(l.url,2048))fail();mathURL(l.url)}}
 if(a.active!==null){const x=a.active,t=mathIndex.get(x?.id);if(!t||!a.records[x.id]||!num(x.end)||!Array.isArray(x.items)||x.items.length!==3)fail();x.items.forEach((i,k)=>{item(t,i);if(i.level!==k)fail()})}
 if(a.version===1){
  for(const [id,links] of Object.entries(a.resources)){
   const video=academyVideos[id];
   if(!links.some(link=>link.url===video.url))links.unshift({...video});
  }
  a.version=2;
 }
 return a}
