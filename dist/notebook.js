import {savePdfCanvases} from './pdf.js';
const inkWidth=1000, inkHeight=1280;
const inkColors=['#202b31','#235b9e','#266650','#a84439','#f1bc38'];
const validInkColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
const paperStyles=['Blank','Ruled','Grid'];

export function validateNotebook(pages=[]){
 const ids=new Set();
 const fail=()=>{throw Error('Invalid handwritten notebook in backup.');};
 if(!Array.isArray(pages))fail();
 for(const page of pages){
  if(!page||typeof page.id!=='string'||!/^[\w-]{1,100}$/.test(page.id)||ids.has(page.id)||
    typeof page.title!=='string'||!page.title.trim()||page.title.length>100||!paperStyles.includes(page.paper)||!Array.isArray(page.strokes))fail();
  ids.add(page.id);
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
 let selected='',tool='Pen',size=4,color=inkColors[0],undo=[],redo=[],active=null;
 const pages=()=>state().notebook??=[];
 const page=()=>pages().find(item=>item.id===selected);
 function select(id){selected=id;undo=[];redo=[];active=null;render();}
 function stored(){if(save())return true;notify('Could not save the page. Check the storage message.');return false;}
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
 function render(){
  active=null;
  if(!page()&&pages().length){selected=pages()[0].id;undo=[];redo=[];}
  const p=page();
  const button=label=>`<button type="button" class="btn" data-ink="${label}" ${['Pen','Highlighter','Eraser','Text'].includes(label)?'aria-pressed="'+(label===tool)+'"':''}>${label}</button>`;
  main.innerHTML=heading('Learning','Handwritten notes',p?'':'Create a page to write or sketch with your pen.',button('New page'))+
   (p?`<div class="ink-tools"><label>Page <select class="input" data-ink-field="page">${pages().map(n=>`<option value="${esc(n.id)}" ${p.id===n.id?'selected':''}>${esc(n.title)}</option>`).join('')}</select></label>${button('Rename')}${button('Delete page')}${button('Download PDF')}</div>
    <div class="ink-tools">${['Pen','Highlighter','Eraser','Text','Undo','Redo'].map(button).join('')}
    <div class="ink-palette" role="group" aria-label="Ink colours">${inkColors.map((v,i)=>`<button type="button" class="ink-swatch" data-swatch="${v}" aria-label="${['Ink','Blue','Green','Red','Gold'][i]}" aria-pressed="${v===color}" style="background:${v}"></button>`).join('')}<label title="Custom ink colour"><input type="color" aria-label="Custom ink colour" data-ink-field="color" value="${color}"></label></div>
    <label>Width <input type="range" aria-label="Stroke width" data-ink-field="size" min="0" max="20" step="1" value="${size}"><output id="ink-width">${size}</output></label>
    <label>Page colour <input type="color" data-ink-field="background" value="${p.background||'#fffdf6'}"></label>
    <label>Paper <select class="input" data-ink-field="paper">${paperStyles.map(v=>`<option ${v===p.paper?'selected':''}>${v}</option>`).join('')}</select></label></div>
    ${tool==='Text'?'<p>Click the page to type, or <button class="text-btn" data-ink="Add text">add text at the top</button>.</p>':''}
    <div class="ink-paper" style="background-color:${p.background||'#fffdf6'}" data-paper="${p.paper}"><canvas aria-hidden="true" width="1500" height="1920"></canvas><canvas aria-label="Handwriting surface" class="ink-overlay" width="1500" height="1920"></canvas>${(p.textBlocks||[]).map((b,i)=>`<textarea aria-label="Page text ${i+1}" maxlength="20000" data-ink-text="${i}" ${tool==='Text'?'':'readonly tabindex="-1"'} style="left:${b.x/10}%;top:${b.y/12.8}%;width:${Math.min(65,100-b.x/10)}%;color:${b.color};max-height:${100-b.y/12.8}%">${esc(b.text)}</textarea>`).join('')}</div>`:'');
  if(p){editor(p);main.querySelectorAll('[data-ink-text]').forEach(fitText);}
 }
 function titleDialog(rename){
  const old=page(),suggested=rename?old.title:'Page '+(pages().length+1);
  const dialog=document.createElement('dialog');dialog.className='panel';
  dialog.innerHTML=`<form method="dialog"><label class="field">Page title<input class="input" name="title" maxlength="100" required value="${esc(suggested)}"></label><div class="routine-toolbar"><button type="button" class="btn">Cancel</button><button class="btn btn-primary">Save page</button></div></form>`;
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault();const title=dialog.querySelector('input').value.trim();if(!title)return;
   if(rename){const previous=old.title;old.title=title;if(!stored()){old.title=previous;return;}render();}
   else{const n={id:crypto.randomUUID(),title,paper:'Ruled',strokes:[]};pages().push(n);if(!stored()){pages().pop();return;}select(n.id);}
   dialog.close();
  };
  dialog.showModal();dialog.querySelector('input').select();
 }
 function exportNotePdf(p){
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
  const safe=String(p.title||'note').replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-|-$/g,'')||'note';
  savePdfCanvases(`steady-note-${safe}.pdf`,[out],notify);
 }
 main.addEventListener('click',e=>{
  const swatch=e.target.closest('[data-swatch]');
  if(swatch){color=swatch.dataset.swatch;render();return;}
  const action=e.target.closest('[data-ink]')?.dataset.ink;if(!action)return;
  if(action==='New page'||action==='Rename'){titleDialog(action==='Rename');return;}
  const p=page();if(!p)return;
  if(action==='Download PDF'){exportNotePdf(p);return;}
  if(action==='Add text'){addText(30,30);return;}
  if(action==='Delete page'){
   if(!confirm('Delete “'+p.title+'” and its handwriting?'))return;
   const previous=pages();state().notebook=previous.filter(n=>n!==p);
   if(!stored()){state().notebook=previous;return;}select('');return;
  }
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
