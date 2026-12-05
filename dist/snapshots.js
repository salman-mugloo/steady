export function readSnapshots(){try{return JSON.parse(localStorage.getItem('steady.snapshots')||'[]');}catch{return [];}}
export function automaticBackup(content,force=false){
 if(!content)return;
 const native=window.webkit?.messageHandlers?.automaticBackup;
 if(native){native.postMessage({content,force});return;}
 const entries=readSnapshots(),now=new Date();if(!force&&entries[0]&&now-new Date(entries[0].at)<3600000)return;
 try{localStorage.setItem('steady.snapshots',JSON.stringify([{at:now.toISOString(),content},...entries].slice(0,7)));}catch{document.querySelector('#save-state').textContent='Records saved; automatic backup failed. Export a backup.';}
}
