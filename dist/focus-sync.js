// A revision protects a newer desktop action from a stale browser update.
export function connectDesktopFocus({read,apply,status,enabled=()=>true}){
 if(location.protocol==='file:')return;
 let revision=null,baseline=JSON.stringify(read()),pending=false;
 async function sync(){
  if(pending||!enabled())return;pending=true;
  try{
   const before=JSON.stringify(read());
   const response=await fetch('http://127.0.0.1:4176/api/focus',{cache:'no-store',signal:AbortSignal.timeout(3000)});if(!response.ok)throw Error();let remote=await response.json();
   if(before!==JSON.stringify(read()))return;
   if(revision===null){revision=remote.revision;if(revision===0&&read())baseline='null';else{apply(remote.timer);baseline=JSON.stringify(read());}}
   const local=JSON.stringify(read());
   if(local!==baseline){
    const sent=await fetch('http://127.0.0.1:4176/api/focus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,timer:read()}),signal:AbortSignal.timeout(3000)});
    if(!sent.ok&&sent.status!==409)throw Error();remote=await sent.json();
    if(local!==JSON.stringify(read())){revision=remote.revision;baseline=local;return;}
    if(sent.status===409)status('Focus changed on your desktop. The latest session is restored.');
   }
   revision=remote.revision;apply(remote.timer);baseline=JSON.stringify(read());
  }catch{/* Browser-only focus remains available when the local service is offline. */}finally{pending=false;}
 }
 sync();setInterval(sync,1000);
}
