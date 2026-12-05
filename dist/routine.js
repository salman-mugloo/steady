import {dayKey,minutes,duration,validatePlan,categories} from './core.js';
export const obstacleOptions=['Too much planned','Task unclear','Low energy','Distraction','Unexpected commitment','Other'];
export function shiftDate(date,days){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return dayKey(d);}
export function capacity(tasks,hours=6,buffer=60){const planned=tasks.filter(t=>!t.skipped).reduce((n,t)=>n+Math.max(0,duration(t)||0),0);const available=Math.max(0,Math.round(hours*60-buffer));return {planned,available,over:Math.max(0,planned-available)};}
export function recoverTask(state,date,id,choice){
 const task=state.days[date]?.tasks.find(t=>t.id===id);if(!task||task.done)throw Error('Choose an unfinished task.');
 if(!['move','shorten','skip'].includes(choice.mode))throw Error('Choose move, shorten or skip.');
 if(!choice.reason?.trim())throw Error('Record why you are adjusting this task.');
 const copy=structuredClone(state),original=copy.days[date].tasks.find(t=>t.id===id);
 if(choice.mode==='skip'){original.skipped=true;original.skipReason=choice.reason.trim();}
 else {
  const targetDate=choice.date||date;if(!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)||dayKey(new Date(targetDate+'T12:00:00'))!==targetDate)throw Error('Choose a valid date.');
  const moved={...original,start:choice.start,end:choice.end,skipped:false};
  if(choice.mode==='shorten'&&(targetDate!==date||duration(moved)>=duration(original)))throw Error('Choose a shorter session on the same day.');
  const destination=copy.days[targetDate]||{planned:true,tasks:[],journal:'',learned:'',missed:'',prayers:{},prayerTimes:null};
  const tasks=destination.tasks.filter(t=>!(targetDate===date&&t.id===id));
  if(targetDate!==date&&tasks.some(t=>t.id===id))throw Error('This task already exists on the target day.');
  const error=validatePlan([...tasks,moved].filter(t=>!t.skipped));if(error)throw Error(error);
  if(targetDate!==date)copy.days[date].tasks=copy.days[date].tasks.filter(t=>t.id!==id);
  destination.tasks=[...tasks,moved].sort((a,b)=>minutes(a.start)-minutes(b.start));destination.planned=true;copy.days[targetDate]=destination;
 }
 copy.routine ||= {days:{},cards:[],evidence:[],weeks:{},recovery:[]};
 copy.routine.recovery.push({date,id,title:task.title,category:task.category,mode:choice.mode,reason:choice.reason.trim(),from:{start:task.start,end:task.end},to:choice.mode==='skip'?null:{date:choice.date||date,start:choice.start,end:choice.end},at:new Date().toISOString()});return copy;
}
export function reviewCard(card,rating,today=dayKey()){
 if(!['again','hard','good'].includes(rating))throw Error('Choose a review result.');
 const interval=rating==='again'?1:rating==='hard'?Math.max(1,Math.round((card.interval||1)*1.2)):Math.min(90,(card.interval||0)?card.interval*2:3);
 return {...card,interval,due:shiftDate(today,interval),reviews:(card.reviews||0)+1,lapses:(card.lapses||0)+(rating==='again'?1:0),lastReviewed:today,lastRating:rating};
}
export function weeklyReview(state,end){const start=shiftDate(end,-6),rows=Object.entries(state.days).filter(([d,v])=>d>=start&&d<=end&&v.planned);let planned=0,completed=0;const byCategory={};for(const [,day]of rows)for(const t of day.tasks){const b=byCategory[t.category]||={planned:0,completed:0};b.planned+=duration(t);planned+=duration(t);if(t.done&&!t.skipped){b.completed+=duration(t);completed+=duration(t);}}
 const obstacles={};for(const [date,d]of Object.entries(state.routine?.days||{}))if(date>=start&&date<=end&&d.obstacle)obstacles[d.obstacle]=(obstacles[d.obstacle]||0)+1;
 const priorities=state.settings.prioritySubjects||['IELTS','Python & ML','German'];
 return {start,end,planned,completed,days:rows.length,byCategory,obstacles,neglected:priorities.filter(c=>!byCategory[c]?.completed),suggestion:!planned?'Plan a small first week before drawing conclusions.':completed/planned<.7?'Try fewer commitments next week. Keep one main learning session each day.':'Keep a similar workload and protect time for revision.'};}
export function evidenceSkills(state){return (state.routine?.evidence||[]).map(e=>({...e,status:e.kind==='project'&&state.projects.some(p=>p.id===e.projectId&&p.status==='Done'&&p.note.trim().length>=15)?'Demonstrated in a project':'Practising'}));}
export function validateRoutine(value){
 const r=value??{days:{},cards:[],evidence:[],weeks:{},recovery:[]};const fail=()=>{throw Error('Invalid routine records in this backup.');};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v),str=(v,n)=>typeof v==='string'&&v.length<=n,date=v=>str(v,10)&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&dayKey(new Date(v+'T12:00:00'))===v;
 if(!obj(r)||!obj(r.days)||!obj(r.weeks)||!Array.isArray(r.cards)||!Array.isArray(r.evidence)||!Array.isArray(r.recovery))fail();
 for(const [k,d]of Object.entries(r.days)){if(!date(k)||!obj(d)||!Number.isFinite(d.hours)||d.hours<.5||d.hours>24||!Number.isFinite(d.buffer)||d.buffer<0||d.buffer>1440||!Array.isArray(d.outcomes)||d.outcomes.length>3||!d.outcomes.every(x=>str(x,200))||!str(d.next||'',2000)||!str(d.obstacle||'',100)||!str(d.adjustment||'',2000))fail();}
 const ids=new Set();for(const c of r.cards){if(!obj(c)||!str(c.id,100)||ids.has(c.id)||!str(c.prompt,1000)||!str(c.answer,4000)||!categories.includes(c.category)||!date(c.due)||!Number.isFinite(c.interval)||c.interval<0||c.interval>90||!Number.isInteger(c.reviews)||c.reviews<0||!Number.isInteger(c.lapses)||c.lapses<0)fail();ids.add(c.id);}
 for(const e of r.evidence)if(!obj(e)||!str(e.id,100)||!str(e.skill,150)||!str(e.proof,4000)||!date(e.date)||!['practice','project'].includes(e.kind)||!str(e.projectId,100))fail();
 for(const [k,w]of Object.entries(r.weeks))if(!date(k)||!obj(w)||!str(w.adjustment,4000))fail();
 for(const h of r.recovery)if(!obj(h)||!date(h.date)||!str(h.id,100)||!str(h.title,120)||!categories.includes(h.category)||!['move','shorten','skip'].includes(h.mode)||!str(h.reason,1000)||!str(h.at,40)||!obj(h.from)||!Number.isFinite(minutes(h.from.start))||!Number.isFinite(minutes(h.from.end))||(h.to!==null&&(!obj(h.to)||!date(h.to.date)||!Number.isFinite(minutes(h.to.start))||!Number.isFinite(minutes(h.to.end)))))fail();
 return r;
}
