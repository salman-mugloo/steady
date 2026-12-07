import {savePdfCanvases} from './pdf.js';
const inkWidth=1000, inkHeight=1280;
const inkColors=['#202b31','#235b9e','#266650','#a84439','#f1bc38'];
const validInkColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
const paperStyles=['Blank','Ruled','Grid'];
const noteKinds=['text','handwritten'];
const isTextNote=page=>page?.kind==='text';

export function validateNotebook(pages=[]){
 const ids=new Set();
 const fail=()=>{throw Error('Invalid notebook in backup.');};
 if(!Array.isArray(pages))fail();
 for(const page of pages){
  if(!page||typeof page.id!=='string'||!/^[\w-]{1,100}$/.test(page.id)||ids.has(page.id)||
    typeof page.title!=='string'||!page.title.trim()||page.title.length>100)fail();
  ids.add(page.id);
  if(page.kind!==undefined&&!noteKinds.includes(page.kind))fail();
  if(page.updatedAt!==undefined&&(typeof page.updatedAt!=='string'||page.updatedAt.length>40))fail();
  if(page.lockHash!==undefined&&page.lockHash!==''&&!/^[0-9a-f]{64}$/.test(page.lockHash))fail();
  if(isTextNote(page)){
   if(typeof page.body!=='string'||page.body.length>200000)fail();
   continue;
  }
  if(!paperStyles.includes(page.paper)||!Array.isArray(page.strokes))fail();
  if(page.background!==undefined&&!validInkColor(page.background))fail();
  if(page.textBlocks!==undefined){
   if(!Array.isArray(page.textBlocks))fail();
   for(const b of page.textBlocks){
    if(!b||!Number.isInteger(b.x)||b.x<0||b.x>800||!Number.isInteger(b.y)||b.y<0||b.y>1240||
       typeof b.text!=='string'||b.text.length>20000||!validInkColor(b.color))fail();
   }
  }
  for(const stroke of page.strokes){
   if(!stroke||!['Pen','Highlighter'].includes(stroke.tool)||!validInkColor(stroke.color)||
      (!Number.isInteger(stroke.size)||stroke.size<0||stroke.size>20)||!Array.isArray(stroke.points)||!stroke.points.length||stroke.points.length%3)fail();
   for(let i=0;i<stroke.points.length;i+=3){
    const [x,y,p]=[stroke.points[i],stroke.points[i+1],stroke.points[i+2]];
    if(!Number.isInteger(x)||x<0||x>inkWidth||!Number.isInteger(y)||y<0||y>inkHeight||!Number.isInteger(p)||p<0||p>100)fail();
   }
  }
 }
 return pages;
}

function inkDistance(x,y,ax,ay,bx,by){
 const dx=bx-ax,dy=by-ay;
 const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(x-ax-t*dx,y-ay-t*dy);
}
export function inkHit(stroke,x,y){
 const pts=stroke.points,radius=8+stroke.size*(stroke.tool==='Highlighter'?2:1);
 for(let i=0;i<pts.length;i+=3){
  const j=Math.max(0,i-3);
  if(inkDistance(x,y,pts[j],pts[j+1],pts[i],pts[i+1])<=radius)return true;
 }
 return false;
}

export function createNotebook({main,state,save,esc,heading,notify}){
 let selected='',filter='all',tool='Pen',size=4,color=inkColors[0],undo=[],redo=[],active=null;
 const unlockedNotes=new Set();
 async function hashNotePassword(id,code){
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('steady.note.lock:'+id+':'+code));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
 }
 const pages=()=>state().notebook??=[];
 const kindOf=item=>isTextNote(item)?'text':'handwritten';
 const visiblePages=()=>filter==='all'?pages():pages().filter(item=>kindOf(item)===filter);
 const page=()=>selected?visiblePages().find(item=>item.id===selected)||null:null;
 function select(id,focusBody=false){
  selected=id;undo=[];redo=[];active=null;render();
  if(focusBody)main.querySelector('#note-body-input')?.focus();
 }
 function stored(){if(save())return true;notify('Could not save the note. Check the storage message.');return false;}
 function history(){
  for(const [name,stack] of [['Undo',undo],['Redo',redo]]){
   const b=main.querySelector('[data-ink="'+name+'"]');if(b)b.disabled=!stack.length;
  }
 }
 function apply(strokes){
  const p=page(),before=p.strokes;p.strokes=strokes;
  if(!stored()){p.strokes=before;return;}
  undo.push(before);if(undo.length>40)undo.shift();redo=[];history();
 }
 function drawStroke(c,s){
  const pts=s.points;
  c.lineCap='round';c.lineJoin='round';c.strokeStyle=c.fillStyle=s.color;
  c.globalAlpha=s.tool==='Highlighter'?0.38:1;
  const width=i=>s.tool==='Highlighter'?s.size*4:s.size*(0.35+1.3*pts[i+2]/100);
  if(pts.length===3){c.beginPath();c.arc(pts[0],pts[1],width(0)/2,0,2*Math.PI);c.fill();}
  else if(s.tool==='Highlighter'){
   c.lineWidth=width(0);c.beginPath();c.moveTo(pts[0],pts[1]);
   for(let i=3;i<pts.length;i+=3)c.lineTo(pts[i],pts[i+1]);c.stroke();
  }else{
   for(let i=3;i<pts.length;i+=3){
    c.lineWidth=(width(i-3)+width(i))/2;c.beginPath();c.moveTo(pts[i-3],pts[i-2]);c.lineTo(pts[i],pts[i+1]);c.stroke();
   }
  }
  c.globalAlpha=1;
 }
 function paint(canvas,strokes){
  const c=canvas.getContext('2d');c.setTransform(canvas.width/inkWidth,0,0,canvas.height/inkHeight,0,0);
  c.clearRect(0,0,inkWidth,inkHeight);for(const s of strokes)drawStroke(c,s);
 }
 function editor(p){
  const canvas=main.querySelector('canvas'),overlay=main.querySelector('.ink-overlay');
  if(!canvas||!overlay)return;
  const redraw=()=>{paint(canvas,p.strokes);paint(overlay,[]);};
  const position=e=>{
   const box=overlay.getBoundingClientRect();
   return [Math.round(Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))*inkWidth),
    Math.round(Math.max(0,Math.min(1,(e.clientY-box.top)/box.height))*inkHeight),
    e.pointerType==='pen'?Math.round(100*e.pressure):50];
  };
  let frame=0;
  function preview(){
   if(frame)return;
   frame=requestAnimationFrame(()=>{frame=0;if(!active||active.canvas!==overlay)return;
    if(active.erase)paint(canvas,active.remaining);else paint(overlay,[active.stroke]);
   });
  }
  function sample(e){
   const [x,y,pressure]=position(e);
   if(active.erase){active.remaining=active.remaining.filter(s=>!inkHit(s,x,y));return;}
   const points=active.stroke.points,i=points.length;
   if(i&&points[i-3]===x&&points[i-2]===y)return;
   points.push(x,y,pressure);
  }
  overlay.onpointerdown=e=>{
   if(tool==='Text'&&e.button===0){const [x,y]=position(e);addText(x,y);return;}
   if(!size&&tool!=='Eraser'&&e.button!==5)return;
   if(active||(e.button!==0&&e.button!==5))return;
   e.preventDefault();overlay.setPointerCapture(e.pointerId);
   active={canvas:overlay,id:e.pointerId,erase:tool==='Eraser'||e.button===5,remaining:p.strokes,
    stroke:{tool,color,size,points:[]}};
   sample(e);preview();
  };
  overlay.onpointermove=e=>{
   if(!active||active.id!==e.pointerId)return;
   const batch=e.getCoalescedEvents?.();for(const point of batch?.length?batch:[e])sample(point);preview();
  };
  function end(e){
   if(!active||active.id!==e.pointerId)return;
   if(e.type==='pointerup')sample(e);
   const a=active;active=null;
   if(e.type!=='pointercancel'){
    if(!a.erase)apply([...p.strokes,a.stroke]);else if(a.remaining.length!==p.strokes.length)apply(a.remaining);
   }
   redraw();
  }
  overlay.onpointerup=overlay.onlostpointercapture=overlay.onpointercancel=end;
  redraw();history();
 }
 function addText(x,y){
  const p=page(),blocks=p.textBlocks??=[];
  blocks.push({x:Math.min(x,800),y:Math.min(y,1240),text:'',color});
  render();
  main.querySelectorAll('[data-ink-text]')[blocks.length-1].focus();
 }
 function fitText(input){
  input.style.height='auto';input.style.height=input.scrollHeight+2+'px';
 }
 function fullTextOf(p){
  if(!p)return '';
  if(p.body)return `${p.title==='Untitled note'?'':p.title}\n${p.body}`;
  return p.title==='Untitled note'?'':p.title;
 }
 function splitNoteText(raw){
  const text=String(raw||'');
  const nl=text.indexOf('\n');
  const firstLine=nl===-1?text:text.slice(0,nl);
  const rest=nl===-1?'':text.slice(nl+1);
  const title=firstLine.trim().slice(0,100)||'Untitled note';
  return {title,body:rest.slice(0,200000)};
 }
 function statsText(raw){
  const text=String(raw||'');
  const words=text.trim()?text.trim().split(/\s+/).length:0;
  return `${words} ${words===1?'word':'words'} · ${text.length} ${text.length===1?'char':'chars'}`;
 }
 function formatUpdated(iso){
  if(!iso)return '';
  const dt=new Date(iso);
  if(Number.isNaN(dt.getTime()))return '';
  return dt.toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 }
 function metaText(p){
  const updated=formatUpdated(p.updatedAt);
  return statsText(fullTextOf(p))+(updated?' · '+updated:'');
 }
 function createNote(kind){
  const inkCount=pages().filter(n=>kindOf(n)==='handwritten').length;
  const n=kind==='text'
   ?{id:crypto.randomUUID(),kind:'text',title:'Untitled note',body:'',updatedAt:new Date().toISOString()}
   :{id:crypto.randomUUID(),kind:'handwritten',title:'Page '+(inkCount+1),paper:'Blank',strokes:[]};
  pages().unshift(n);
  if(!stored()){pages().shift();return;}
  if(filter!=='all'&&filter!==kind)filter='all';
  select(n.id,kind==='text');
 }
 function render(){
  active=null;
  const all=pages(),shown=visiblePages(),p=page();
  const textCount=all.filter(n=>kindOf(n)==='text').length;
  const inkCount=all.length-textCount;
  const button=label=>`<button type="button" class="btn" data-ink="${label}" ${['Pen','Highlighter','Eraser','Text'].includes(label)?'aria-pressed="'+(label===tool)+'"':''}>${label}</button>`;
  const undoIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
  const redoIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>';
  const trashIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>';
  const lockIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  const unlockIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';
  const createActions=`<div class="note-create-actions"><button type="button" class="btn btn-primary" data-ink="New note"><svg aria-hidden="true"><use href="#plus"/></svg> Note</button><button type="button" class="btn" data-ink="New handwritten"><svg aria-hidden="true"><use href="#pen"/></svg> Handwritten</button></div>`;
  const doneAction=`<button type="button" class="btn btn-primary icon-only-btn note-done-btn" data-ink="Done" aria-label="Save and close note" title="Save note"><svg aria-hidden="true"><use href="#check"/></svg></button>`;
  const renameAction=`<button type="button" class="icon-btn note-rename-btn" data-ink="Rename" aria-label="Rename page" title="Rename"><svg aria-hidden="true"><use href="#pen"/></svg></button>`;
  const lockAction=locked=>`<button type="button" class="btn icon-only-btn" data-ink="Lock note" aria-label="${locked?'Manage note lock':'Lock note'}" title="${locked?'Note locked (manage)':'Lock note'}">${locked?lockIcon:unlockIcon}</button>`;
  const deleteAction=label=>`<button type="button" class="btn icon-only-btn" data-ink="Delete page" aria-label="${label}" title="${label}">${trashIcon}</button>`;
  let bodyHtml='';
  if(!all.length){
   bodyHtml=`<section class="panel empty"><h2>Your notes space is ready.</h2><p>Tap <b>Note</b> for a quick typed note (first line is the title) or <b>Handwritten</b> for a blank page.</p></section>`;
  }else if(!p){
   const filters=`<div class="note-filters" role="toolbar" aria-label="Filter notes by type"><button type="button" class="chip" data-note-filter="all" aria-pressed="${filter==='all'}">All (${all.length})</button><button type="button" class="chip" data-note-filter="text" aria-pressed="${filter==='text'}">Notes (${textCount})</button><button type="button" class="chip" data-note-filter="handwritten" aria-pressed="${filter==='handwritten'}">Handwritten (${inkCount})</button></div>`;
   if(!shown.length){
    const label=filter==='text'?'normal':'handwritten';
    bodyHtml=`${filters}<section class="panel empty"><h2>No ${label} notes yet.</h2><p>Tap ${filter==='text'?'<b>Note</b>':'<b>Handwritten</b>'} above to create one, or switch to All.</p></section>`;
   }else{
    bodyHtml=`${filters}<div class="note-grid" role="list" aria-label="Notes">${shown.map(n=>{
     const isText=isTextNote(n),locked=Boolean(n.lockHash)&&!unlockedNotes.has(n.id);
     const preview=locked?'Protected with password':(isText?(n.body||'').trim():`${n.paper} · ${n.strokes.length} ${n.strokes.length===1?'stroke':'strokes'}`);
     const sub=isText?(formatUpdated(n.updatedAt)||'Typed note'):'Handwritten page';
     return `<button type="button" class="panel note-card" data-note-select="${esc(n.id)}" role="listitem"><div class="note-card-top"><span class="note-card-kind"><svg aria-hidden="true"><use href="#${isText?'journal':'pen'}"/></svg>${isText?'Note':'Handwritten'}</span>${n.lockHash?`<span class="note-lock-badge" title="Locked note">${lockIcon}</span>`:''}</div><strong class="note-card-title">${esc(n.title)}</strong><p class="note-card-preview">${esc(preview||(isText?'Empty note':''))}</p><small class="note-card-meta">${esc(sub)}</small></button>`;
    }).join('')}</div>`;
   }
  }else if(isTextNote(p)){
   bodyHtml=`<div class="ink-tools" role="toolbar" aria-label="Note actions"><button type="button" class="btn" data-ink="Copy text">Copy</button><button type="button" class="btn" data-ink="Download TXT">.txt</button>${button('Download PDF')}${lockAction(Boolean(p.lockHash))}${deleteAction('Delete note')}</div>
    <section class="panel note-sheet"><div class="note-sheet-head"><div class="note-sheet-main"><div class="note-sheet-title"><span class="pill">Note</span><h2 id="note-live-title">${esc(p.title)}</h2>${renameAction}</div><small class="muted" id="note-meta">${esc(metaText(p))}</small></div>${doneAction}</div><label class="visually-hidden" for="note-body-input">Note content (first line is the title)</label><textarea id="note-body-input" class="input note-body-input" data-note-body maxlength="200000" placeholder="Title on first line&#10;Start writing your note…">${esc(fullTextOf(p))}</textarea></section>`;
  }else{
   bodyHtml=`<div class="ink-tools" role="toolbar" aria-label="Page actions">${button('Download PDF')}${lockAction(Boolean(p.lockHash))}${deleteAction('Delete page')}</div>
    <section class="panel note-sheet"><div class="note-sheet-head"><div class="note-sheet-main"><div class="note-sheet-title"><span class="pill">Handwritten</span><h2>${esc(p.title)}</h2>${renameAction}</div><small class="muted">${esc(p.paper)} · ${p.strokes.length} ${p.strokes.length===1?'stroke':'strokes'}</small></div>${doneAction}</div>
    <div class="ink-tools" role="toolbar" aria-label="Handwriting tools">${['Pen','Highlighter','Eraser','Text'].map(button).join('')}
    <div class="ink-palette" role="group" aria-label="Ink colours">${inkColors.map((v,i)=>`<button type="button" class="ink-swatch" data-swatch="${v}" aria-label="${['Ink','Blue','Green','Red','Gold'][i]}" aria-pressed="${v===color}" style="background:${v}"></button>`).join('')}<label title="Custom ink colour"><input type="color" aria-label="Custom ink colour" data-ink-field="color" value="${color}"></label></div>
    <label>Width <input type="range" aria-label="Stroke width" data-ink-field="size" min="0" max="20" step="1" value="${size}"><output id="ink-width">${size}</output></label>
    <label>Page colour <input type="color" data-ink-field="background" value="${p.background||'#fffdf6'}"></label>
    <label>Paper <select class="input" data-ink-field="paper">${paperStyles.map(v=>`<option ${v===p.paper?'selected':''}>${v}</option>`).join('')}</select></label>
    <button type="button" class="btn icon-only-btn" data-ink="Undo" aria-label="Undo" title="Undo">${undoIcon}</button>
    <button type="button" class="btn icon-only-btn" data-ink="Redo" aria-label="Redo" title="Redo">${redoIcon}</button></div>
    ${tool==='Text'?'<p>Click the page to type, or <button type="button" class="text-btn" data-ink="Add text">add text at the top</button>.</p>':''}
    <div class="ink-paper" style="background-color:${p.background||'#fffdf6'}" data-paper="${p.paper}"><canvas aria-hidden="true" width="1500" height="1920"></canvas><canvas aria-label="Handwriting surface" class="ink-overlay" width="1500" height="1920"></canvas>${(p.textBlocks||[]).map((b,i)=>`<textarea aria-label="Page text ${i+1}" maxlength="20000" data-ink-text="${i}" ${tool==='Text'?'':'readonly tabindex="-1"'} style="left:${b.x/10}%;top:${b.y/12.8}%;width:${Math.min(65,100-b.x/10)}%;color:${b.color};max-height:${100-b.y/12.8}%">${esc(b.text)}</textarea>`).join('')}</div></section>`;
  }
  main.innerHTML=heading('Learning','Notes',p?'':'Tap Note for a quick typed note or Handwritten for a blank page.',p?'':createActions)+bodyHtml;
  if(p&&!isTextNote(p)){editor(p);main.querySelectorAll('[data-ink-text]').forEach(fitText);}
 }
 function renameDialog(){
  const old=page();if(!old)return;
  const dialog=document.createElement('dialog');
  dialog.className='panel';
  dialog.setAttribute('aria-labelledby','note-dialog-title');
  dialog.innerHTML=`<div class="dialog-head"><h2 id="note-dialog-title">Rename page</h2><button type="button" class="icon-btn" data-note-dialog-cancel aria-label="Close dialog"><svg aria-hidden="true"><use href="#x"/></svg></button></div><form method="dialog"><label class="field" for="note-title-input">Title<input id="note-title-input" class="input" name="title" maxlength="100" required autofocus value="${esc(old.title)}"></label><div class="dialog-actions"><button type="button" class="btn" data-note-dialog-cancel>Cancel</button><button type="submit" class="btn btn-primary">Save</button></div></form>`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.querySelectorAll('[data-note-dialog-cancel]').forEach(btn=>{btn.onclick=()=>dialog.close();});
  const titleInput=dialog.querySelector('#note-title-input');
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault();
   const title=titleInput.value.trim();if(!title)return;
   const previous=old.title;old.title=title;
   if(!stored()){old.title=previous;return;}
   render();dialog.close();
  };
  dialog.showModal();titleInput.select();
 }
 function deleteDialog(p){
  if(!p)return;
  const dialog=document.createElement('dialog');
  dialog.className='panel';
  dialog.setAttribute('aria-labelledby','note-delete-title');
  const title=isTextNote(p)?'Delete note?':'Delete handwritten page?';
  const desc=isTextNote(p)
   ?`Are you sure you want to delete <b>${esc(p.title)}</b>? This cannot be undone.`
   :`Are you sure you want to delete <b>${esc(p.title)}</b> and its handwriting? This cannot be undone.`;
  dialog.innerHTML=`<div class="dialog-head"><h2 id="note-delete-title">${title}</h2><button type="button" class="icon-btn" data-note-dialog-cancel aria-label="Close dialog"><svg aria-hidden="true"><use href="#x"/></svg></button></div><p class="tiny muted">${desc}</p><div class="dialog-actions"><button type="button" class="btn" data-note-dialog-cancel>Cancel</button><button type="button" class="btn danger-btn" data-note-dialog-confirm>${isTextNote(p)?'Delete note':'Delete page'}</button></div>`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.querySelectorAll('[data-note-dialog-cancel]').forEach(btn=>{btn.onclick=()=>dialog.close();});
  dialog.querySelector('[data-note-dialog-confirm]').onclick=()=>{
   const previous=pages();state().notebook=previous.filter(n=>n!==p);
   if(!stored()){state().notebook=previous;return;}
   dialog.close();
   select('');
   notify(isTextNote(p)?'Note deleted.':'Page deleted.');
  };
  dialog.showModal();
 }
 function unlockNoteDialog(target){
  if(!target)return;
  const dialog=document.createElement('dialog');
  dialog.className='panel';
  dialog.setAttribute('aria-labelledby','note-unlock-title');
  dialog.innerHTML=`<div class="dialog-head"><h2 id="note-unlock-title">Requires password</h2><button type="button" class="icon-btn" data-note-dialog-cancel aria-label="Close dialog"><svg aria-hidden="true"><use href="#x"/></svg></button></div><p class="tiny muted">Enter the password for <b>${esc(target.title)}</b>.</p><form method="dialog"><label class="field" for="note-unlock-input">Password<input id="note-unlock-input" class="input" type="password" name="password" required autofocus placeholder="Enter password"></label><div class="error" data-note-error role="alert"></div><div class="dialog-actions"><button type="button" class="btn" data-note-dialog-cancel>Cancel</button><button type="submit" class="btn btn-primary">Unlock</button></div></form>`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.querySelectorAll('[data-note-dialog-cancel]').forEach(btn=>{btn.onclick=()=>dialog.close();});
  const input=dialog.querySelector('#note-unlock-input'),errEl=dialog.querySelector('[data-note-error]');
  input.oninput=()=>{input.classList.remove('is-invalid');errEl.textContent='';};
  dialog.querySelector('form').onsubmit=async e=>{
   e.preventDefault();
   const code=input.value;if(!code){input.classList.add('is-invalid');errEl.textContent='Please enter the password.';input.focus();return;}
   const h=await hashNotePassword(target.id,code);
   if(h!==target.lockHash){input.classList.add('is-invalid');errEl.textContent='Incorrect password. Please try again.';input.select();return;}
   unlockedNotes.add(target.id);
   dialog.close();
   select(target.id,isTextNote(target));
  };
  dialog.showModal();
 }
 function lockSettingsDialog(p){
  if(!p)return;
  const dialog=document.createElement('dialog');
  dialog.className='panel';
  dialog.setAttribute('aria-labelledby','note-lock-title');
  const hasLock=Boolean(p.lockHash);
  dialog.innerHTML=`<div class="dialog-head"><h2 id="note-lock-title">${hasLock?'Note lock':'Lock note'}</h2><button type="button" class="icon-btn" data-note-dialog-cancel aria-label="Close dialog"><svg aria-hidden="true"><use href="#x"/></svg></button></div><p class="tiny muted">${hasLock?`Update or remove the password for <b>${esc(p.title)}</b>.`:`Set a separate password for <b>${esc(p.title)}</b>.`}</p><form method="dialog"><label class="field" for="note-lock-input">${hasLock?'New password':'Password'}<input id="note-lock-input" class="input" type="password" name="password" maxlength="80" required autofocus placeholder="Enter password"></label><div class="error" data-note-error role="alert"></div><div class="dialog-actions"><button type="button" class="btn" data-note-dialog-cancel>Cancel</button>${hasLock?'<button type="button" class="btn danger-btn" data-note-lock-remove>Remove lock</button>':''}<button type="submit" class="btn btn-primary">${hasLock?'Update password':'Lock note'}</button></div></form>`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.querySelectorAll('[data-note-dialog-cancel]').forEach(btn=>{btn.onclick=()=>dialog.close();});
  const input=dialog.querySelector('#note-lock-input'),errEl=dialog.querySelector('[data-note-error]');
  input.oninput=()=>{input.classList.remove('is-invalid');errEl.textContent='';};
  if(hasLock){
   dialog.querySelector('[data-note-lock-remove]').onclick=()=>{
    const prev=p.lockHash;delete p.lockHash;
    if(!stored()){p.lockHash=prev;return;}
    unlockedNotes.delete(p.id);
    dialog.close();render();notify('Note lock removed.');
   };
  }
  dialog.querySelector('form').onsubmit=async e=>{
   e.preventDefault();
   const code=input.value.trim();
   if(!code){input.classList.add('is-invalid');errEl.textContent='Please enter a password.';input.focus();return;}
   const prev=p.lockHash;
   p.lockHash=await hashNotePassword(p.id,code);
   if(!stored()){if(prev)p.lockHash=prev;else delete p.lockHash;return;}
   unlockedNotes.add(p.id);
   dialog.close();render();notify(hasLock?'Note password updated.':'Note locked. It will require this password after you close it.');
  };
  dialog.showModal();
 }
 function safeFilename(title){
  return String(title||'note').replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-|-$/g,'')||'note';
 }
 function exportTextPdf(p){
  const W=1240,H=1754,M=96,maxW=W-M*2,canvases=[];
  const newPage=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d');ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,W,H);canvases.push(c);return ctx;};
  let ctx=newPage(),y=110;
  ctx.fillStyle='#20312b';ctx.font='600 36px -apple-system, system-ui, sans-serif';
  ctx.fillText(p.title||'Note',M,y,maxW);y+=34;
  const meta=metaText(p);
  if(meta){ctx.fillStyle='#5c6e68';ctx.font='18px -apple-system, system-ui, sans-serif';ctx.fillText(meta,M,y,maxW);y+=24;}
  ctx.strokeStyle='#c8d6d0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(M,y);ctx.lineTo(W-M,y);ctx.stroke();y+=48;
  ctx.fillStyle='#222c30';ctx.font='22px -apple-system, system-ui, sans-serif';
  const body=String(p.body||'').trim();
  const pushLine=line=>{
   if(y>H-100){ctx=newPage();y=110;ctx.fillStyle='#222c30';ctx.font='22px -apple-system, system-ui, sans-serif';}
   ctx.fillText(line,M,y);y+=34;
  };
  if(!body){pushLine('(Empty note)');}
  else{
   for(const para of body.split('\n')){
    if(!para){y+=18;continue;}
    let line='';
    for(const word of para.split(/(\s+)/)){
     const test=line+word;
     if(ctx.measureText(test).width>maxW&&line){
      pushLine(line.trimEnd());
      line=word.trimStart();
     }else{
      line=test;
     }
     while(ctx.measureText(line).width>maxW&&line.length>1){
      let cut=line.length-1;
      while(cut>1&&ctx.measureText(line.slice(0,cut)).width>maxW)cut--;
      pushLine(line.slice(0,cut));
      line=line.slice(cut);
     }
    }
    if(line)pushLine(line.trimEnd());
   }
  }
  savePdfCanvases(`steady-note-${safeFilename(p.title)}.pdf`,canvases,notify);
 }
 function exportNoteTxt(p){
  const filename=`steady-note-${safeFilename(p.title)}.txt`;
  const content=fullTextOf(p);
  if(window.webkit?.messageHandlers?.saveFile){
   window.webkit.messageHandlers.saveFile.postMessage({name:filename,content});
   return;
  }
  const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  notify(`Downloaded ${filename}`);
 }
 function exportNotePdf(p){
  if(isTextNote(p)){exportTextPdf(p);return;}
  const out=document.createElement('canvas');out.width=1500;out.height=1920;
  const c=out.getContext('2d');
  c.fillStyle=p.background||'#fffdf6';c.fillRect(0,0,out.width,out.height);
  if(p.paper==='Ruled'||p.paper==='Grid'){
   c.strokeStyle='rgba(32,43,49,0.12)';c.lineWidth=1.5;
   for(let y=90;y<out.height;y+=48){c.beginPath();c.moveTo(0,y);c.lineTo(out.width,y);c.stroke();}
   if(p.paper==='Grid')for(let x=48;x<out.width;x+=48){c.beginPath();c.moveTo(x,0);c.lineTo(x,out.height);c.stroke();}
  }
  c.save();c.scale(out.width/inkWidth,out.height/inkHeight);
  for(const s of p.strokes)drawStroke(c,s);
  for(const b of (p.textBlocks||[])){
   if(!b.text)continue;
   c.fillStyle=b.color||'#202b31';c.font='22px -apple-system, system-ui, sans-serif';
   let ty=b.y+24;
   for(const line of String(b.text).split('\n')){c.fillText(line,b.x,ty,Math.max(150,inkWidth-b.x-20));ty+=28;}
  }
  c.restore();
  savePdfCanvases(`steady-note-${safeFilename(p.title)}.pdf`,[out],notify);
 }
 main.addEventListener('click',async e=>{
  const filterBtn=e.target.closest('[data-note-filter]');
  if(filterBtn){filter=filterBtn.dataset.noteFilter;selected='';render();return;}
  const selectBtn=e.target.closest('[data-note-select]');
  if(selectBtn){
   const target=pages().find(n=>n.id===selectBtn.dataset.noteSelect);
   if(!target)return;
   if(target.lockHash&&!unlockedNotes.has(target.id)){unlockNoteDialog(target);return;}
   select(target.id,isTextNote(target));return;
  }
  const swatch=e.target.closest('[data-swatch]');
  if(swatch){color=swatch.dataset.swatch;render();return;}
  const action=e.target.closest('[data-ink]')?.dataset.ink;if(!action)return;
  if(action==='Done'){const cur=page();if(cur?.lockHash)unlockedNotes.delete(cur.id);stored();select('');return;}
  if(action==='New note'){createNote('text');return;}
  if(action==='New handwritten'||action==='New page'){createNote('handwritten');return;}
  if(action==='Rename'){renameDialog();return;}
  const p=page();if(!p)return;
  if(action==='Lock note'){lockSettingsDialog(p);return;}
  if(action==='Copy text'){
   try{
    if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
    await navigator.clipboard.writeText(fullTextOf(p));
    notify('Note copied to clipboard.');
   }catch{notify('Could not copy note on this device.');}
   return;
  }
  if(action==='Download TXT'){exportNoteTxt(p);return;}
  if(action==='Download PDF'){exportNotePdf(p);return;}
  if(action==='Add text'){addText(30,30);return;}
  if(action==='Delete page'){deleteDialog(p);return;}
  if(action==='Undo'||action==='Redo'){
   const from=action==='Undo'?undo:redo,to=action==='Undo'?redo:undo;if(!from.length)return;
   const before=p.strokes;p.strokes=from.at(-1);if(!stored()){p.strokes=before;return;}
   from.pop();to.push(before);
  }else{
   if(action==='Highlighter'&&tool!=='Highlighter')color=inkColors[4];
   if(action==='Pen'&&tool==='Highlighter'&&color===inkColors[4])color=inkColors[0];
   tool=action;
  }
  render();
 });
 main.addEventListener('input',e=>{
  const input=e.target;
  if(input.dataset.noteBody!==undefined){
   const p=page();if(!p||!isTextNote(p))return;
   const {title,body}=splitNoteText(input.value);
   p.title=title;p.body=body;p.updatedAt=new Date().toISOString();
   const titleEl=main.querySelector('#note-live-title');if(titleEl)titleEl.textContent=title;
   const meta=main.querySelector('#note-meta');if(meta)meta.textContent=metaText(p);
   stored();
   return;
  }
  if(input.dataset.inkField==='size'){size=Number(input.value);main.querySelector('#ink-width').textContent=size;}
  if(input.dataset.inkText!==undefined){
   page().textBlocks[Number(input.dataset.inkText)].text=input.value;fitText(input);stored();
  }
 });
 main.addEventListener('focusout',e=>{
  const input=e.target;
  if(input.dataset.inkText===undefined||input.value||!page())return;
  const index=Number(input.dataset.inkText),blocks=page().textBlocks;
  if(!blocks?.[index]||blocks[index].text)return;
  blocks.splice(index,1);input.remove();
  main.querySelectorAll('[data-ink-text]').forEach((field,i)=>field.dataset.inkText=i);
  stored();
 });
 main.addEventListener('change',e=>{
  const key=e.target.dataset.inkField;if(!key)return;
  const value=e.target.value;if(key==='page'){select(value);return;}
  if(key==='color')color=value;if(key==='size')return;
  if(key==='background'){const p=page(),old=p.background;p.background=value;if(!stored())p.background=old;}
  if(key==='paper'){const p=page(),old=p.paper;p.paper=value;if(!stored())p.paper=old;}
  render();
 });
 return {render};
}
