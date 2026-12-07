export function plannedReminders(state,now=Date.now()){
 return Object.entries(state.days).filter(([,day])=>day.planned).flatMap(([date,day])=>day.tasks.filter(t=>!t.done&&!t.skipped).map(t=>({id:date+'/'+t.id,title:t.title,at:new Date(date+'T'+t.start+':00').getTime(),time:t.start+' – '+t.end}))).filter(t=>Number.isFinite(t.at)&&t.at>now).sort((a,b)=>a.at-b.at).slice(0,60);
}
let lastReminderPayload='';
export function syncTaskReminders(state,force=false){syncSalahReminders(state,force);const bridge=window.webkit?.messageHandlers?.taskReminders;if(!bridge)return;const items=plannedReminders(state),payload=JSON.stringify(items);if(!force&&payload===lastReminderPayload)return;bridge.postMessage(items);lastReminderPayload=payload;}


export function salahReminders(state,now=Date.now()){
 if(state.settings?.religion&&state.settings.religion!=='Muslim')return [];
 const names=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
 const country=(state.settings?.salahCountry||'India').trim().toLowerCase();
 const city=(state.settings?.salahCity||'Vadodara').trim()||'Vadodara';
 const tz=country==='india'?'+05:30':'';
 return Object.entries(state.days).flatMap(([date,day])=>names.filter(name=>/^\d{2}:\d{2}$/.test(day.prayerTimes?.[name]||'')).map(name=>({
  id:date+'/'+name,title:name,time:day.prayerTimes[name],city,
  at:new Date(date+'T'+day.prayerTimes[name]+':00'+tz).getTime(),
  sound:state.settings.salahSound===false?'silent':'azan'
 }))).filter(item=>Number.isFinite(item.at)&&item.at>now).sort((a,b)=>a.at-b.at).slice(0,25);
}
let lastSalahPayload='';
export function syncSalahReminders(state,force=false){
 const bridge=window.webkit?.messageHandlers?.salahReminders;
 if(!bridge)return;
 const body={enabled:state.settings.salahNotifications===true,items:salahReminders(state)};
 const payload=JSON.stringify(body);
 if(force||payload!==lastSalahPayload){bridge.postMessage(body);lastSalahPayload=payload;}
}
