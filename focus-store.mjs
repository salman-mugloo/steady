import fs from 'node:fs';
import path from 'node:path';
export function validTimer(t){
 if(t===null)return null;
 if(!t||typeof t.taskId!=='string'||!t.taskId||t.taskId.length>120||typeof t.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(t.day)||typeof t.title!=='string'||!t.title.trim()||t.title.length>200||typeof t.running!=='boolean'||!Number.isFinite(t.remaining)||t.remaining<0||t.remaining>86400000||!Number.isFinite(t.endAt)||t.endAt<0||t.endAt>Date.now()+86400000||(t.running&&t.endAt===0))throw Error('Invalid focus session.');
 const total=t.total??t.remaining;if(!Number.isFinite(total)||total<0||total>86400000)throw Error('Invalid focus duration.');
 return {total,taskId:t.taskId,day:t.day,title:t.title,remaining:t.remaining,endAt:t.endAt,running:t.running};
}
export function focusStore(file){
 let state={revision:0,timer:null};
 if(fs.existsSync(file)){state=JSON.parse(fs.readFileSync(file,'utf8'));validTimer(state.timer);if(!Number.isSafeInteger(state.revision)||state.revision<0)throw Error('Invalid focus revision.');}
 return {read:()=>structuredClone(state),write(input){if(input.revision!==state.revision)return {conflict:true,...this.read()};const next={revision:state.revision+1,timer:validTimer(input.timer)};fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});fs.renameSync(file+'.tmp',file);state=next;return this.read();}};
}
