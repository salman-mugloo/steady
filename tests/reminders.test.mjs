import test from 'node:test';
import assert from 'node:assert/strict';
import {plannedReminders,salahReminders} from '../dist/reminders.js';
const task=(id,start,done=false)=>({id,title:'Study '+id,start,end:'23:59',done});
const now=new Date('2026-11-07T09:00:00').getTime();
test('only saved, future, incomplete tasks produce reminders in chronological order',()=>{
 const state={days:{'2026-11-07':{planned:true,tasks:[task('late','12:00'),task('past','08:00'),task('done','11:00',true),task('soon','10:00')]},'2026-11-08':{planned:false,tasks:[task('draft','10:00')]}}};
 assert.deepEqual(plannedReminders(state,now).map(r=>r.id),['2026-11-07/soon','2026-11-07/late']);
 assert.equal(plannedReminders(state,now)[0].at,new Date('2026-11-07T10:00:00').getTime());
});
test('edits retain the same reminder identity; deletion and completion remove reminders',()=>{
 const t=task('a','10:00'),state={days:{'2026-11-07':{planned:true,tasks:[t]}}};const old=plannedReminders(state,now)[0];t.start='11:00';const edited=plannedReminders(state,now)[0];assert.equal(edited.id,old.id);assert.equal(edited.at-old.at,3600000);t.done=true;assert.deepEqual(plannedReminders(state,now),[]);state.days['2026-11-07'].tasks=[];assert.deepEqual(plannedReminders(state,now),[]);
});
test('pending schedule is bounded to the next 60 reminders',()=>{const tasks=Array.from({length:100},(_,i)=>task(String(i),'10:00'));assert.equal(plannedReminders({days:{'2026-11-07':{planned:true,tasks}}},now).length,60);});

test('Salah reminders use India time, saved prayer times and independent sound settings',()=>{
 const state={settings:{salahSound:true},days:{'2026-11-18':{planned:false,prayerTimes:{Fajr:'05:30',Dhuhr:'12:30',Asr:'16:00',Maghrib:'18:00',Isha:'19:30'}}}};
 const rows=salahReminders(state,Date.parse('2026-11-18T00:00:00+05:30'));
 assert.equal(rows.length,5);
 assert.equal(rows[0].at,Date.parse('2026-11-18T00:00:00Z'));
 assert.equal(rows[0].id,'2026-11-18/Fajr');
 assert.equal(rows[0].sound,'azan');
 state.settings.salahSound=false;
 assert.equal(salahReminders(state,rows[0].at)[0].sound,'silent');
 assert.equal(salahReminders(state,rows[0].at)[0].title,'Dhuhr');
});
test('missing and invalid prayer times do not produce reminders',()=>{
 assert.deepEqual(salahReminders({settings:{},days:{'2026-11-18':{prayerTimes:{Fajr:'99:99'}}}},0),[]);
});
test('Salah reminders support custom city and non-India local times',()=>{
 const state={settings:{salahCity:'London',salahCountry:'United Kingdom',salahSound:true},days:{'2026-11-18':{planned:false,prayerTimes:{Fajr:'05:45'}}}};
 const rows=salahReminders(state,new Date('2026-11-18T00:00:00').getTime());
 assert.equal(rows.length,1);
 assert.equal(rows[0].city,'London');
 assert.equal(rows[0].at,new Date('2026-11-18T05:45:00').getTime());
});
