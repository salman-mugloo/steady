import {savePdfCanvases} from './pdf.js';
const inkWidth=1000, inkHeight=1280, minSheetHeight=640, maxSheetHeight=5120;
const sheetHeight=sh=>Number.isInteger(sh?.height)?sh.height:inkHeight;
const inkColors=['#202b31','#235b9e','#266650','#a84439','#f1bc38'];
const validInkColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
const paperStyles=['Blank','Ruled','Grid'];
const noteKinds=['text','handwritten'];
const shapeTypes=[
 'line','dashedLine','arrow','doubleArrow','curvedArrow','elbowArrow',
 'rect','roundedRect','ellipse','triangle','rightTriangle','diamond',
 'pentagon','hexagon','octagon','parallelogram','trapezoid',
 'star4','star5','star6','heart','cloud','callout',
 'cylinder','cube','cone','bracketLeft','bracketRight',
 'axes','checkmark','cross','plus'
];
const shapeLabels={
 line:'Line',dashedLine:'Dashed line',arrow:'Arrow',doubleArrow:'Double arrow',curvedArrow:'Curved arrow',elbowArrow:'Elbow arrow',
 rect:'Rectangle',roundedRect:'Rounded rectangle',ellipse:'Circle / Ellipse',triangle:'Triangle',rightTriangle:'Right triangle',diamond:'Diamond',
 pentagon:'Pentagon',hexagon:'Hexagon',octagon:'Octagon',parallelogram:'Parallelogram',trapezoid:'Trapezoid',
 star4:'4-point star',star5:'5-point star',star6:'6-point star',heart:'Heart',cloud:'Cloud',callout:'Speech bubble',
 cylinder:'Cylinder',cube:'3D Cube',cone:'Cone',bracketLeft:'Left brace',bracketRight:'Right brace',
 axes:'Coordinate axes',checkmark:'Checkmark',cross:'Cross',plus:'Plus'
};
const textFontKeys=['sans','rounded','geometric','humanist','serif','editorial','slab','mono','typewriter','hand','marker','script'];
const textFonts={
 sans:"-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
 rounded:"ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif",
 geometric:"'Avenir Next', 'Century Gothic', Futura, sans-serif",
 humanist:"'Gill Sans', Optima, 'Trebuchet MS', sans-serif",
 serif:"Georgia, 'Times New Roman', serif",
 editorial:"Palatino, 'Palatino Linotype', 'Book Antiqua', serif",
 slab:"Rockwell, 'Courier New', Georgia, serif",
 mono:"ui-monospace, 'SFMono-Regular', Menlo, monospace",
 typewriter:"'American Typewriter', 'Courier New', monospace",
 hand:"'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive",
 marker:"'Marker Felt', 'Chalkboard SE', 'Comic Sans MS', cursive",
 script:"'Snell Roundhand', 'Apple Chancery', cursive"
};
const textFontLabels={
 sans:'Sans',rounded:'Rounded',geometric:'Geometric',humanist:'Humanist',
 serif:'Serif',editorial:'Editorial',slab:'Slab',mono:'Mono',
 typewriter:'Typewriter',hand:'Handwritten',marker:'Marker',script:'Calligraphy'
};
const textSizes=[14,18,20,24,30,38,48];
const isTextNote=page=>page?.kind==='text';

function validateInkSheet(sheet,fail){
 if(!paperStyles.includes(sheet.paper)||!Array.isArray(sheet.strokes))fail();
 if(sheet.height!==undefined&&(!Number.isInteger(sheet.height)||sheet.height<minSheetHeight||sheet.height>maxSheetHeight))fail();
 const shH=sheetHeight(sheet);
 if(sheet.background!==undefined&&!validInkColor(sheet.background))fail();
 if(sheet.textBlocks!==undefined){
  if(!Array.isArray(sheet.textBlocks))fail();
  for(const b of sheet.textBlocks){
   if(!b||!Number.isInteger(b.x)||b.x<0||b.x>950||!Number.isInteger(b.y)||b.y<0||b.y>Math.max(1240,shH-40)||
      typeof b.text!=='string'||b.text.length>20000||!validInkColor(b.color))fail();
   if(b.fontFamily!==undefined&&!textFontKeys.includes(b.fontFamily))fail();
   if(b.fontSize!==undefined&&(!Number.isInteger(b.fontSize)||b.fontSize<10||b.fontSize>72))fail();
   if(b.bold!==undefined&&typeof b.bold!=='boolean')fail();
   if(b.italic!==undefined&&typeof b.italic!=='boolean')fail();
   if(b.underline!==undefined&&typeof b.underline!=='boolean')fail();
  }
 }
 if(sheet.shapes!==undefined){
  if(!Array.isArray(sheet.shapes))fail();
  for(const sh of sheet.shapes){
   if(!sh||!shapeTypes.includes(sh.type)||!validInkColor(sh.color)||
      !Number.isInteger(sh.size)||sh.size<0||sh.size>20||
      !Number.isInteger(sh.x1)||sh.x1<0||sh.x1>inkWidth||
      !Number.isInteger(sh.y1)||sh.y1<0||sh.y1>shH||
      !Number.isInteger(sh.x2)||sh.x2<0||sh.x2>inkWidth||
      !Number.isInteger(sh.y2)||sh.y2<0||sh.y2>shH)fail();
  }
 }
 for(const stroke of sheet.strokes){
  if(!stroke||!['Pen','Highlighter'].includes(stroke.tool)||!validInkColor(stroke.color)||
     (!Number.isInteger(stroke.size)||stroke.size<0||stroke.size>20)||!Array.isArray(stroke.points)||!stroke.points.length||stroke.points.length%3)fail();
  for(let i=0;i<stroke.points.length;i+=3){
   const [x,y,p]=[stroke.points[i],stroke.points[i+1],stroke.points[i+2]];
   if(!Number.isInteger(x)||x<0||x>inkWidth||!Number.isInteger(y)||y<0||y>shH||!Number.isInteger(p)||p<0||p>100)fail();
  }
 }
}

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
  validateInkSheet(page,fail);
  if(page.pages!==undefined){
   if(!Array.isArray(page.pages)||page.pages.length>100)fail();
   for(const sub of page.pages){
    if(!sub||typeof sub!=='object')fail();
    validateInkSheet(sub,fail);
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
function regularPolyPts(cx,cy,rx,ry,n,offset=-Math.PI/2){
 const pts=[];
 for(let i=0;i<n;i++){const a=offset+i*2*Math.PI/n;pts.push([cx+rx*Math.cos(a),cy+ry*Math.sin(a)]);}
 return pts;
}
function starPts(cx,cy,rx,ry,n,inner=0.45){
 const pts=[];
 for(let i=0;i<n*2;i++){
  const a=-Math.PI/2+i*Math.PI/n,r=i%2===0?1:inner;
  pts.push([cx+rx*r*Math.cos(a),cy+ry*r*Math.sin(a)]);
 }
 return pts;
}
function shapePolygon(sh){
 const minX=Math.min(sh.x1,sh.x2),maxX=Math.max(sh.x1,sh.x2);
 const minY=Math.min(sh.y1,sh.y2),maxY=Math.max(sh.y1,sh.y2);
 const w=maxX-minX,h=maxY-minY,cx=(minX+maxX)/2,cy=(minY+maxY)/2;
 if(sh.type==='rect'||sh.type==='roundedRect')return [[minX,minY],[maxX,minY],[maxX,maxY],[minX,maxY]];
 if(sh.type==='triangle')return [[cx,minY],[maxX,maxY],[minX,maxY]];
 if(sh.type==='rightTriangle')return [[minX,minY],[maxX,maxY],[minX,maxY]];
 if(sh.type==='diamond')return [[cx,minY],[maxX,cy],[cx,maxY],[minX,cy]];
 if(sh.type==='pentagon')return regularPolyPts(cx,cy,w/2,h/2,5);
 if(sh.type==='hexagon')return regularPolyPts(cx,cy,w/2,h/2,6,0);
 if(sh.type==='octagon')return regularPolyPts(cx,cy,w/2,h/2,8,Math.PI/8);
 if(sh.type==='parallelogram')return [[minX+w*0.2,minY],[maxX,minY],[maxX-w*0.2,maxY],[minX,maxY]];
 if(sh.type==='trapezoid')return [[minX+w*0.2,minY],[maxX-w*0.2,minY],[maxX,maxY],[minX,maxY]];
 if(sh.type==='star4')return starPts(cx,cy,w/2,h/2,4,0.38);
 if(sh.type==='star5')return starPts(cx,cy,w/2,h/2,5,0.42);
 if(sh.type==='star6')return starPts(cx,cy,w/2,h/2,6,0.5);
 return null;
}
function polyHit(pts,x,y,tol){
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length];
  if(inkDistance(x,y,a[0],a[1],b[0],b[1])<=tol)return true;
 }
 return false;
}
export function shapeHit(sh,x,y){
 const tol=10+(sh.size||3);
 const minX=Math.min(sh.x1,sh.x2),maxX=Math.max(sh.x1,sh.x2);
 const minY=Math.min(sh.y1,sh.y2),maxY=Math.max(sh.y1,sh.y2);
 const w=maxX-minX,h=maxY-minY,cx=(minX+maxX)/2,cy=(minY+maxY)/2;
 if(['line','dashedLine','arrow','doubleArrow'].includes(sh.type))return inkDistance(x,y,sh.x1,sh.y1,sh.x2,sh.y2)<=tol;
 if(sh.type==='elbowArrow'){
  return inkDistance(x,y,sh.x1,sh.y1,sh.x2,sh.y1)<=tol||inkDistance(x,y,sh.x2,sh.y1,sh.x2,sh.y2)<=tol;
 }
 if(sh.type==='axes'){
  return inkDistance(x,y,minX,minY,minX,maxY)<=tol||inkDistance(x,y,minX,maxY,maxX,maxY)<=tol;
 }
 if(sh.type==='checkmark'){
  return inkDistance(x,y,minX,minY+h*0.55,minX+w*0.38,maxY)<=tol||inkDistance(x,y,minX+w*0.38,maxY,maxX,minY)<=tol;
 }
 if(sh.type==='cross'){
  return inkDistance(x,y,minX,minY,maxX,maxY)<=tol||inkDistance(x,y,maxX,minY,minX,maxY)<=tol;
 }
 if(sh.type==='plus'){
  return inkDistance(x,y,cx,minY,cx,maxY)<=tol||inkDistance(x,y,minX,cy,maxX,cy)<=tol;
 }
 const poly=shapePolygon(sh);
 if(poly)return polyHit(poly,x,y,tol);
 if(sh.type==='ellipse'){
  const rx=Math.max(4,w/2),ry=Math.max(4,h/2);
  const norm=Math.hypot((x-cx)/rx,(y-cy)/ry);
  return Math.abs(norm-1)*Math.min(rx,ry)<=tol;
 }
 return x>=minX-tol&&x<=maxX+tol&&y>=minY-tol&&y<=maxY+tol;
}
function pointInPolygon(x,y,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,yi]=poly[i],[xj,yj]=poly[j];
  if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/((yj-yi)||1e-9)+xi))inside=!inside;
 }
 return inside;
}
function strokeBounds(s){
 let minX=inkWidth,minY=inkHeight,maxX=0,maxY=0;
 const pad=Math.max(4,(s.size||2)*(s.tool==='Highlighter'?2:1));
 for(let i=0;i<s.points.length;i+=3){
  const x=s.points[i],y=s.points[i+1];
  if(x<minX)minX=x;if(y<minY)minY=y;if(x>maxX)maxX=x;if(y>maxY)maxY=y;
 }
 return {minX:Math.max(0,minX-pad),minY:Math.max(0,minY-pad),maxX:Math.min(inkWidth,maxX+pad),maxY:Math.min(inkHeight,maxY+pad)};
}
function shapeBounds(sh){
 const pad=Math.max(6,sh.size||3);
 return {
  minX:Math.max(0,Math.min(sh.x1,sh.x2)-pad),
  minY:Math.max(0,Math.min(sh.y1,sh.y2)-pad),
  maxX:Math.min(inkWidth,Math.max(sh.x1,sh.x2)+pad),
  maxY:Math.min(inkHeight,Math.max(sh.y1,sh.y2)+pad)
 };
}
function textBlockBounds(b){
 const fs=b.fontSize||20;
 const lines=String(b.text||'').split('\n');
 const maxChars=Math.max(4,...lines.map(l=>l.length));
 const w=Math.min(650,Math.max(90,Math.round(maxChars*fs*0.58)));
 const h=Math.max(fs*1.4,Math.round(lines.length*fs*1.35));
 return {minX:b.x,minY:b.y,maxX:Math.min(inkWidth,b.x+w),maxY:Math.min(inkHeight,b.y+h)};
}
function cloneSheetData(sheet){
 return {
  strokes:JSON.parse(JSON.stringify(sheet.strokes||[])),
  shapes:JSON.parse(JSON.stringify(sheet.shapes||[])),
  textBlocks:JSON.parse(JSON.stringify(sheet.textBlocks||[]))
 };
}

export function createNotebook({main,state,save,esc,heading,notify}){
 let selected='',filter='all',tool='Pen',shapeType='rect',shapesMenuOpen=false,size=4,color=inkColors[0];
 let textStyle={fontFamily:'sans',fontSize:20,bold:false,italic:false,underline:false};
 let activePageIndex=0,activeText={pageIndex:-1,index:-1},selection=null;
 let undo=[],redo=[],active=null;
 const unlockedNotes=new Set();
 async function hashNotePassword(id,code){
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('steady.note.lock:'+id+':'+code));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
 }
 const pages=()=>state().notebook??=[];
 const kindOf=item=>isTextNote(item)?'text':'handwritten';
 const visiblePages=()=>filter==='all'?pages():pages().filter(item=>kindOf(item)===filter);
 const page=()=>selected?visiblePages().find(item=>item.id===selected)||null:null;
 const notePages=p=>p?[p,...(Array.isArray(p.pages)?p.pages:[])]:[];
 const currentSheet=p=>{const list=notePages(p);return list[Math.min(activePageIndex,Math.max(0,list.length-1))]||p;};
 function select(id,focusBody=false){
  selected=id;activePageIndex=0;activeText={pageIndex:-1,index:-1};selection=null;undo=[];redo=[];active=null;render();
  if(focusBody)main.querySelector('#note-body-input')?.focus();
 }
 function stored(){if(save())return true;notify('Could not save the note. Check the storage message.');return false;}
 function history(){
  for(const [name,stack] of [['Undo',undo],['Redo',redo]]){
   const b=main.querySelector('[data-ink="'+name+'"]');if(b)b.disabled=!stack.length;
  }
 }
 function pushSnapshot(pageIdx,before){
  undo.push({pageIndex:pageIdx,...before});
  if(undo.length>40)undo.shift();
  redo=[];
  history();
 }
 function applySheetChange(pageIdx,mutator){
  const p=page(),sheets=notePages(p),sheet=sheets[pageIdx];
  if(!sheet)return false;
  const before=cloneSheetData(sheet);
  mutator(sheet);
  if(!stored()){
   sheet.strokes=before.strokes;sheet.shapes=before.shapes;sheet.textBlocks=before.textBlocks;
   return false;
  }
  pushSnapshot(pageIdx,before);
  return true;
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
 function drawShape(c,sh){
  c.save();
  c.strokeStyle=sh.color;c.fillStyle=sh.color;
  c.lineWidth=Math.max(1.5,sh.size||3);c.lineCap='round';c.lineJoin='round';
  const {x1,y1,x2,y2}=sh;
  const minX=Math.min(x1,x2),maxX=Math.max(x1,x2),minY=Math.min(y1,y2),maxY=Math.max(y1,y2);
  const w=maxX-minX,h=maxY-minY,cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const drawHead=(tx,ty,angle)=>{
   const head=Math.max(12,c.lineWidth*3.8);
   c.beginPath();
   c.moveTo(tx-head*Math.cos(angle-Math.PI/6),ty-head*Math.sin(angle-Math.PI/6));
   c.lineTo(tx,ty);
   c.lineTo(tx-head*Math.cos(angle+Math.PI/6),ty-head*Math.sin(angle+Math.PI/6));
   c.stroke();
  };
  const poly=sh.type!=='rect'&&sh.type!=='roundedRect'?shapePolygon(sh):null;
  if(poly){
   c.beginPath();c.moveTo(poly[0][0],poly[0][1]);
   for(let i=1;i<poly.length;i++)c.lineTo(poly[i][0],poly[i][1]);
   c.closePath();c.stroke();
  }else if(sh.type==='line'||sh.type==='dashedLine'){
   if(sh.type==='dashedLine')c.setLineDash([Math.max(8,c.lineWidth*3),Math.max(6,c.lineWidth*2.2)]);
   c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
  }else if(sh.type==='arrow'||sh.type==='doubleArrow'){
   c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
   const angle=Math.atan2(y2-y1,x2-x1);
   drawHead(x2,y2,angle);
   if(sh.type==='doubleArrow')drawHead(x1,y1,angle+Math.PI);
  }else if(sh.type==='curvedArrow'){
   const mx=(x1+x2)/2,my=Math.min(y1,y2)-Math.max(24,Math.abs(x2-x1)*0.28);
   c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo(mx,my,x2,y2);c.stroke();
   drawHead(x2,y2,Math.atan2(y2-my,x2-mx));
  }else if(sh.type==='elbowArrow'){
   c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y1);c.lineTo(x2,y2);c.stroke();
   drawHead(x2,y2,y2>=y1?Math.PI/2:-Math.PI/2);
  }else if(sh.type==='rect'){
   c.strokeRect(minX,minY,w,h);
  }else if(sh.type==='roundedRect'){
   const r=Math.min(20,w*0.2,h*0.2);
   c.beginPath();c.roundRect(minX,minY,w,h,r);c.stroke();
  }else if(sh.type==='ellipse'){
   c.beginPath();c.ellipse(cx,cy,Math.max(1,w/2),Math.max(1,h/2),0,0,2*Math.PI);c.stroke();
  }else if(sh.type==='heart'){
   c.beginPath();
   c.moveTo(cx,minY+h*0.3);
   c.bezierCurveTo(cx-w*0.05,minY,minX,minY,minX,minY+h*0.32);
   c.bezierCurveTo(minX,minY+h*0.62,cx,minY+h*0.82,cx,maxY);
   c.bezierCurveTo(cx,minY+h*0.82,maxX,minY+h*0.62,maxX,minY+h*0.32);
   c.bezierCurveTo(maxX,minY,cx+w*0.05,minY,cx,minY+h*0.3);
   c.stroke();
  }else if(sh.type==='cloud'){
   c.beginPath();
   c.moveTo(minX+w*0.25,maxY-h*0.18);
   c.bezierCurveTo(minX,maxY-h*0.18,minX,minY+h*0.42,minX+w*0.22,minY+h*0.42);
   c.bezierCurveTo(minX+w*0.24,minY+h*0.1,minX+w*0.56,minY+h*0.08,minX+w*0.62,minY+h*0.3);
   c.bezierCurveTo(minX+w*0.78,minY+h*0.18,maxX,minY+h*0.34,maxX-w*0.04,minY+h*0.56);
   c.bezierCurveTo(maxX,maxY-h*0.18,maxX-w*0.22,maxY-h*0.18,minX+w*0.25,maxY-h*0.18);
   c.stroke();
  }else if(sh.type==='callout'){
   const bh=h*0.78,r=Math.min(14,w*0.15,bh*0.2);
   c.beginPath();
   c.moveTo(minX+r,minY);c.lineTo(maxX-r,minY);c.quadraticCurveTo(maxX,minY,maxX,minY+r);
   c.lineTo(maxX,minY+bh-r);c.quadraticCurveTo(maxX,minY+bh,maxX-r,minY+bh);
   c.lineTo(minX+w*0.36,minY+bh);c.lineTo(minX+w*0.18,maxY);c.lineTo(minX+w*0.22,minY+bh);
   c.lineTo(minX+r,minY+bh);c.quadraticCurveTo(minX,minY+bh,minX,minY+bh-r);
   c.lineTo(minX,minY+r);c.quadraticCurveTo(minX,minY,minX+r,minY);
   c.stroke();
  }else if(sh.type==='cylinder'){
   const ry=Math.max(4,Math.min(h*0.18,22)),rx=Math.max(1,w/2);
   c.beginPath();c.ellipse(cx,minY+ry,rx,ry,0,0,2*Math.PI);c.stroke();
   c.beginPath();c.moveTo(minX,minY+ry);c.lineTo(minX,maxY-ry);
   c.ellipse(cx,maxY-ry,rx,ry,0,Math.PI,0,true);
   c.lineTo(maxX,minY+ry);c.stroke();
  }else if(sh.type==='cube'){
   const dx=w*0.24,dy=h*0.22;
   c.strokeRect(minX,minY+dy,w-dx,h-dy);
   c.strokeRect(minX+dx,minY,w-dx,h-dy);
   c.beginPath();
   c.moveTo(minX,minY+dy);c.lineTo(minX+dx,minY);
   c.moveTo(maxX-dx,minY+dy);c.lineTo(maxX,minY);
   c.moveTo(maxX-dx,maxY);c.lineTo(maxX,maxY-dy);
   c.moveTo(minX,maxY);c.lineTo(minX+dx,maxY-dy);
   c.stroke();
  }else if(sh.type==='cone'){
   const ry=Math.max(4,Math.min(h*0.16,20)),rx=Math.max(1,w/2);
   c.beginPath();c.moveTo(cx,minY);c.lineTo(minX,maxY-ry);c.moveTo(cx,minY);c.lineTo(maxX,maxY-ry);c.stroke();
   c.beginPath();c.ellipse(cx,maxY-ry,rx,ry,0,0,2*Math.PI);c.stroke();
  }else if(sh.type==='bracketLeft'||sh.type==='bracketRight'){
   const s=sh.type==='bracketLeft'?1:-1,bx=sh.type==='bracketLeft'?maxX:minX,ex=sh.type==='bracketLeft'?minX:maxX,mx=(bx+ex)/2;
   c.beginPath();c.moveTo(bx,minY);
   c.quadraticCurveTo(mx,minY,mx,minY+h*0.25);c.lineTo(mx,cy-h*0.08);c.lineTo(ex,cy);
   c.lineTo(mx,cy+h*0.08);c.lineTo(mx,maxY-h*0.25);c.quadraticCurveTo(mx,maxY,bx,maxY);
   c.stroke();
  }else if(sh.type==='axes'){
   c.beginPath();c.moveTo(minX,minY);c.lineTo(minX,maxY);c.lineTo(maxX,maxY);c.stroke();
   drawHead(minX,minY,-Math.PI/2);drawHead(maxX,maxY,0);
  }else if(sh.type==='checkmark'){
   c.beginPath();c.moveTo(minX,minY+h*0.55);c.lineTo(minX+w*0.38,maxY);c.lineTo(maxX,minY);c.stroke();
  }else if(sh.type==='cross'){
   c.beginPath();c.moveTo(minX,minY);c.lineTo(maxX,maxY);c.moveTo(maxX,minY);c.lineTo(minX,maxY);c.stroke();
  }else if(sh.type==='plus'){
   c.beginPath();c.moveTo(cx,minY);c.lineTo(cx,maxY);c.moveTo(minX,cy);c.lineTo(maxX,cy);c.stroke();
  }
  c.restore();
 }
 function paintSheet(canvas,strokes=[],shapes=[],shH=inkHeight){
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/inkWidth,0,0,canvas.height/shH,0,0);
  c.clearRect(0,0,inkWidth,shH);
  for(const s of strokes)drawStroke(c,s);
  for(const sh of shapes)drawShape(c,sh);
 }
 function drawOverlayBox(overlay,bounds,dx=0,dy=0){
  const c=overlay.getContext('2d');
  c.save();
  c.strokeStyle='#235b9e';c.fillStyle='rgba(35,91,158,0.08)';c.lineWidth=2;c.setLineDash([8,6]);
  const x=bounds.minX+dx,y=bounds.minY+dy,w=bounds.maxX-bounds.minX,h=bounds.maxY-bounds.minY;
  c.fillRect(x,y,w,h);c.strokeRect(x,y,w,h);
  c.setLineDash([]);c.fillStyle='#ffffff';
  for(const [cx,cy] of [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]){
   c.beginPath();c.arc(cx,cy,6,0,2*Math.PI);c.fill();c.stroke();
  }
  c.restore();
 }
 function hitSelectionHandle(bounds,x,y){
  if(!bounds)return null;
  const corners=[['nw',bounds.minX,bounds.minY],['ne',bounds.maxX,bounds.minY],['se',bounds.maxX,bounds.maxY],['sw',bounds.minX,bounds.maxY]];
  for(const [name,cx,cy] of corners){
   if(Math.hypot(x-cx,y-cy)<=18)return name;
  }
  return null;
 }
 function computeResizedBounds(orig,handle,x,y,keepAspect=false,shH=inkHeight){
  const minSize=24;
  const ax=handle.includes('w')?orig.maxX:orig.minX;
  const ay=handle.includes('n')?orig.maxY:orig.minY;
  let tx=Math.max(0,Math.min(inkWidth,x));
  let ty=Math.max(0,Math.min(shH,y));
  if(handle.includes('w'))tx=Math.min(tx,ax-minSize);else tx=Math.max(tx,ax+minSize);
  if(handle.includes('n'))ty=Math.min(ty,ay-minSize);else ty=Math.max(ty,ay+minSize);
  if(keepAspect){
   const ow=Math.max(1,orig.maxX-orig.minX),oh=Math.max(1,orig.maxY-orig.minY);
   const s=Math.max(Math.abs(tx-ax)/ow,Math.abs(ty-ay)/oh);
   tx=Math.max(0,Math.min(inkWidth,Math.round(ax+(handle.includes('w')?-1:1)*ow*s)));
   ty=Math.max(0,Math.min(shH,Math.round(ay+(handle.includes('n')?-1:1)*oh*s)));
  }
  return {
   minX:Math.round(Math.min(ax,tx)),
   minY:Math.round(Math.min(ay,ty)),
   maxX:Math.round(Math.max(ax,tx)),
   maxY:Math.round(Math.max(ay,ty))
  };
 }
 function scalePoint(px,py,orig,next,shH=inkHeight){
  const ow=Math.max(1,orig.maxX-orig.minX),oh=Math.max(1,orig.maxY-orig.minY);
  const nw=next.maxX-next.minX,nh=next.maxY-next.minY;
  return [
   Math.round(Math.max(0,Math.min(inkWidth,next.minX+((px-orig.minX)/ow)*nw))),
   Math.round(Math.max(0,Math.min(shH,next.minY+((py-orig.minY)/oh)*nh)))
  ];
 }
 function computeSelectionBounds(sheet,sel){
  const shH=sheetHeight(sheet);
  let minX=inkWidth,minY=shH,maxX=0,maxY=0,any=false;
  const expand=b=>{any=true;if(b.minX<minX)minX=b.minX;if(b.minY<minY)minY=b.minY;if(b.maxX>maxX)maxX=b.maxX;if(b.maxY>maxY)maxY=b.maxY;};
  for(const idx of sel.strokes)if(sheet.strokes[idx])expand(strokeBounds(sheet.strokes[idx]));
  for(const idx of sel.shapes)if(sheet.shapes?.[idx])expand(shapeBounds(sheet.shapes[idx]));
  for(const idx of sel.textBlocks)if(sheet.textBlocks?.[idx])expand(textBlockBounds(sheet.textBlocks[idx]));
  return any?{minX:Math.max(0,minX-8),minY:Math.max(0,minY-8),maxX:Math.min(inkWidth,maxX+8),maxY:Math.min(shH,maxY+8)}:null;
 }
 function redrawAllPages(){
  const p=page();if(!p||isTextNote(p))return;
  const sheets=notePages(p),papers=main.querySelectorAll('.ink-paper');
  papers.forEach((paperEl,idx)=>{
   const sheet=sheets[idx];if(!sheet)return;
   const shH=sheetHeight(sheet);
   const canvas=paperEl.querySelector('canvas:not(.ink-overlay)'),overlay=paperEl.querySelector('.ink-overlay');
   if(!canvas||!overlay)return;
   paintSheet(canvas,sheet.strokes||[],sheet.shapes||[],shH);
   paintSheet(overlay,[],[],shH);
   if(selection&&selection.pageIndex===idx&&selection.bounds)drawOverlayBox(overlay,selection.bounds);
  });
 }
 function editor(p){
  const sheets=notePages(p);
  const paperEls=main.querySelectorAll('.ink-paper');
  if(!paperEls.length)return;
  paperEls.forEach((paperEl,pageIdx)=>{
   const sheet=sheets[pageIdx];if(!sheet)return;
   const shH=sheetHeight(sheet);
   const canvas=paperEl.querySelector('canvas:not(.ink-overlay)'),overlay=paperEl.querySelector('.ink-overlay');
   if(!canvas||!overlay)return;
   const redraw=()=>{
    paintSheet(canvas,sheet.strokes||[],sheet.shapes||[],shH);
    paintSheet(overlay,[],[],shH);
    if(selection&&selection.pageIndex===pageIdx&&selection.bounds)drawOverlayBox(overlay,selection.bounds);
   };
   const position=e=>{
    const box=overlay.getBoundingClientRect();
    return [Math.round(Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))*inkWidth),
     Math.round(Math.max(0,Math.min(1,(e.clientY-box.top)/box.height))*shH),
     e.pointerType==='pen'?Math.round(100*e.pressure):50];
   };
   let frame=0;
   function preview(){
    if(frame)return;
    frame=requestAnimationFrame(()=>{
     frame=0;if(!active||active.canvas!==overlay)return;
     if(active.mode==='erase'){
      paintSheet(canvas,active.remainingStrokes,active.remainingShapes,shH);
     }else if(active.mode==='draw'){
      paintSheet(overlay,[active.stroke],[],shH);
     }else if(active.mode==='shape'){
      paintSheet(overlay,[],[active.shape],shH);
     }else if(active.mode==='lasso'){
      paintSheet(overlay,[],[],shH);
      const c=overlay.getContext('2d'),pts=active.lasso;
      if(pts.length>1){
       c.save();c.strokeStyle='#235b9e';c.fillStyle='rgba(35,91,158,0.12)';c.lineWidth=2.5;c.setLineDash([8,6]);
       c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
       for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
       c.closePath();c.fill();c.stroke();c.restore();
      }
     }else if(active.mode==='move'){
      const sel=selection,{dx,dy}=active;
      const staticStrokes=(sheet.strokes||[]).filter((_,i)=>!sel.strokes.has(i));
      const staticShapes=(sheet.shapes||[]).filter((_,i)=>!sel.shapes.has(i));
      paintSheet(canvas,staticStrokes,staticShapes,shH);
      const movedStrokes=(sheet.strokes||[]).filter((_,i)=>sel.strokes.has(i)).map(s=>({
       ...s,points:s.points.map((v,k)=>k%3===0?v+dx:k%3===1?v+dy:v)
      }));
      const movedShapes=(sheet.shapes||[]).filter((_,i)=>sel.shapes.has(i)).map(sh=>({
       ...sh,x1:sh.x1+dx,y1:sh.y1+dy,x2:sh.x2+dx,y2:sh.y2+dy
      }));
      paintSheet(overlay,movedStrokes,movedShapes,shH);
      drawOverlayBox(overlay,sel.bounds,dx,dy);
      paperEl.querySelectorAll('[data-ink-text]').forEach(el=>{
       const idx=Number(el.dataset.inkText);
       if(sel.textBlocks.has(idx)){
        const b=sheet.textBlocks[idx];
        el.style.left=((b.x+dx)/10)+'%';
        el.style.top=((b.y+dy)/(shH/100))+'%';
       }
      });
     }else if(active.mode==='resize'){
      const sel=selection,{orig,next}=active;
      const ow=Math.max(1,orig.maxX-orig.minX),oh=Math.max(1,orig.maxY-orig.minY);
      const scaleAvg=(((next.maxX-next.minX)/ow)+((next.maxY-next.minY)/oh))/2;
      const staticStrokes=(sheet.strokes||[]).filter((_,i)=>!sel.strokes.has(i));
      const staticShapes=(sheet.shapes||[]).filter((_,i)=>!sel.shapes.has(i));
      paintSheet(canvas,staticStrokes,staticShapes,shH);
      const resizedStrokes=(sheet.strokes||[]).filter((_,i)=>sel.strokes.has(i)).map(s=>({
       ...s,
       points:s.points.map((v,k)=>{
        if(k%3===2)return v;
        if(k%3===0)return scalePoint(v,s.points[k+1],orig,next,shH)[0];
        return scalePoint(s.points[k-1],v,orig,next,shH)[1];
       })
      }));
      const resizedShapes=(sheet.shapes||[]).filter((_,i)=>sel.shapes.has(i)).map(sh=>{
       const [nx1,ny1]=scalePoint(sh.x1,sh.y1,orig,next,shH);
       const [nx2,ny2]=scalePoint(sh.x2,sh.y2,orig,next,shH);
       return {...sh,x1:nx1,y1:ny1,x2:nx2,y2:ny2};
      });
      paintSheet(overlay,resizedStrokes,resizedShapes,shH);
      drawOverlayBox(overlay,next);
      paperEl.querySelectorAll('[data-ink-text]').forEach(el=>{
       const idx=Number(el.dataset.inkText);
       if(sel.textBlocks.has(idx)){
        const b=sheet.textBlocks[idx];
        const [nx,ny]=scalePoint(b.x,b.y,orig,next,shH);
        const nfs=Math.round(Math.max(10,Math.min(72,(b.fontSize||20)*scaleAvg)));
        el.style.left=(nx/10)+'%';
        el.style.top=(ny/(shH/100))+'%';
        el.style.fontSize=(nfs/10)+'cqw';
       }
      });
     }
    });
   }
   function sample(e){
    const [x,y,pressure]=position(e);
    if(active.mode==='erase'){
     active.remainingStrokes=active.remainingStrokes.filter(s=>!inkHit(s,x,y));
     active.remainingShapes=active.remainingShapes.filter(sh=>!shapeHit(sh,x,y));
     return;
    }
    if(active.mode==='shape'){
     let tx=x,ty=y;
     if(e.shiftKey){
      const dx=x-active.shape.x1,dy=y-active.shape.y1;
      if(['rect','roundedRect','ellipse','triangle','rightTriangle','diamond','pentagon','hexagon','octagon','star4','star5','star6'].includes(active.shape.type)){
       const side=Math.max(Math.abs(dx),Math.abs(dy));
       tx=Math.max(0,Math.min(inkWidth,active.shape.x1+(dx<0?-side:side)));
       ty=Math.max(0,Math.min(shH,active.shape.y1+(dy<0?-side:side)));
      }else{
       const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*(Math.PI/4),dist=Math.hypot(dx,dy);
       tx=Math.max(0,Math.min(inkWidth,Math.round(active.shape.x1+Math.cos(angle)*dist)));
       ty=Math.max(0,Math.min(shH,Math.round(active.shape.y1+Math.sin(angle)*dist)));
      }
     }
     active.shape.x2=tx;active.shape.y2=ty;return;
    }
    if(active.mode==='lasso'){
     const last=active.lasso[active.lasso.length-1];
     if(!last||Math.hypot(x-last[0],y-last[1])>=5)active.lasso.push([x,y]);
     return;
    }
    if(active.mode==='move'){
     const b=selection.bounds;
     active.dx=Math.round(Math.max(-b.minX,Math.min(inkWidth-b.maxX,x-active.startX)));
     active.dy=Math.round(Math.max(-b.minY,Math.min(shH-b.maxY,y-active.startY)));
     return;
    }
    if(active.mode==='resize'){
     active.next=computeResizedBounds(active.orig,active.handle,x,y,e.shiftKey,shH);
     return;
    }
    const points=active.stroke.points,i=points.length;
    if(i&&points[i-3]===x&&points[i-2]===y)return;
    points.push(x,y,pressure);
   }
   overlay.onpointerdown=e=>{
    activePageIndex=pageIdx;
    if(tool==='Text'&&e.button===0){const [x,y]=position(e);addText(pageIdx,x,y);return;}
    if(active||(e.button!==0&&e.button!==5))return;
    const [x,y]=position(e);
    const isEraser=tool==='Eraser'||e.button===5;
    if((tool==='Select'||tool==='Shapes')&&!isEraser){
     if(selection&&selection.pageIndex===pageIdx&&selection.bounds){
      const handle=hitSelectionHandle(selection.bounds,x,y);
      if(handle){
       e.preventDefault();overlay.setPointerCapture(e.pointerId);
       active={mode:'resize',pageIndex:pageIdx,canvas:overlay,id:e.pointerId,handle,orig:{...selection.bounds},next:{...selection.bounds}};
       preview();return;
      }
      if(x>=selection.bounds.minX-12&&x<=selection.bounds.maxX+12&&
         y>=selection.bounds.minY-12&&y<=selection.bounds.maxY+12){
       e.preventDefault();overlay.setPointerCapture(e.pointerId);
       active={mode:'move',pageIndex:pageIdx,canvas:overlay,id:e.pointerId,startX:x,startY:y,dx:0,dy:0};
       preview();return;
      }
     }
     if(tool==='Select'){
      selection=null;
      e.preventDefault();overlay.setPointerCapture(e.pointerId);
      active={mode:'lasso',pageIndex:pageIdx,canvas:overlay,id:e.pointerId,lasso:[[x,y]]};
      preview();return;
     }
    }
    if(!size&&!isEraser)return;
    e.preventDefault();overlay.setPointerCapture(e.pointerId);
    if(isEraser){
     active={mode:'erase',pageIndex:pageIdx,canvas:overlay,id:e.pointerId,
      remainingStrokes:sheet.strokes||[],remainingShapes:sheet.shapes||[]};
     sample(e);preview();return;
    }
    if(tool==='Shapes'){
     selection=null;
     active={mode:'shape',pageIndex:pageIdx,canvas:overlay,id:e.pointerId,
      shape:{type:shapeType,color,size:Math.max(1,size),x1:x,y1:y,x2:x,y2:y}};
     preview();return;
    }
    active={mode:'draw',pageIndex:pageIdx,canvas:overlay,id:e.pointerId,
     stroke:{tool,color,size,points:[]}};
    sample(e);preview();
   };
   overlay.onpointermove=e=>{
    if(!active){
     if((tool==='Select'||tool==='Shapes')&&selection&&selection.pageIndex===pageIdx&&selection.bounds){
      const [x,y]=position(e),h=hitSelectionHandle(selection.bounds,x,y);
      if(h)overlay.style.cursor=(h==='nw'||h==='se')?'nwse-resize':'nesw-resize';
      else if(x>=selection.bounds.minX-12&&x<=selection.bounds.maxX+12&&y>=selection.bounds.minY-12&&y<=selection.bounds.maxY+12)overlay.style.cursor='move';
      else overlay.style.cursor='';
     }else if(overlay.style.cursor)overlay.style.cursor='';
     return;
    }
    if(active.id!==e.pointerId)return;
    const batch=e.getCoalescedEvents?.();
    for(const point of batch?.length?batch:[e])sample(point);
    preview();
   };
   function end(e){
    if(!active||active.id!==e.pointerId)return;
    if(e.type==='pointerup')sample(e);
    const a=active;active=null;
    if(e.type!=='pointercancel'){
     if(a.mode==='draw'){
      applySheetChange(pageIdx,sh=>{sh.strokes=[...(sh.strokes||[]),a.stroke];});
     }else if(a.mode==='shape'){
      if(Math.hypot(a.shape.x2-a.shape.x1,a.shape.y2-a.shape.y1)>=6){
       let newIdx=-1;
       applySheetChange(pageIdx,sh=>{
        const nextShapes=[...(sh.shapes||[]),a.shape];
        sh.shapes=nextShapes;
        newIdx=nextShapes.length-1;
       });
       if(newIdx>=0){
        const sel={pageIndex:pageIdx,strokes:new Set(),shapes:new Set([newIdx]),textBlocks:new Set(),bounds:null};
        sel.bounds=computeSelectionBounds(sheet,sel);
        selection=sel.bounds?sel:null;
        render();return;
       }
      }else{
       const cx=a.shape.x1,cy=a.shape.y1,shapesList=sheet.shapes||[];
       let hitIdx=-1;
       for(let i=shapesList.length-1;i>=0;i--){
        const sh=shapesList[i],b=shapeBounds(sh);
        if(shapeHit(sh,cx,cy)||(cx>=b.minX&&cx<=b.maxX&&cy>=b.minY&&cy<=b.maxY)){hitIdx=i;break;}
       }
       if(hitIdx>=0){
        const sel={pageIndex:pageIdx,strokes:new Set(),shapes:new Set([hitIdx]),textBlocks:new Set(),bounds:null};
        sel.bounds=computeSelectionBounds(sheet,sel);
        selection=sel.bounds?sel:null;
       }else{
        selection=null;
       }
       render();return;
      }
     }else if(a.mode==='erase'){
      if(a.remainingStrokes.length!==(sheet.strokes||[]).length||a.remainingShapes.length!==(sheet.shapes||[]).length){
       applySheetChange(pageIdx,sh=>{sh.strokes=a.remainingStrokes;sh.shapes=a.remainingShapes;});
      }
     }else if(a.mode==='lasso'){
      selectByLasso(pageIdx,a.lasso);
      render();return;
     }else if(a.mode==='move'){
      if(a.dx||a.dy){
       const sel=selection;
       applySheetChange(pageIdx,sh=>{
        for(const idx of sel.strokes){
         const s=sh.strokes[idx];if(!s)continue;
         for(let i=0;i<s.points.length;i+=3){
          s.points[i]=Math.max(0,Math.min(inkWidth,s.points[i]+a.dx));
          s.points[i+1]=Math.max(0,Math.min(shH,s.points[i+1]+a.dy));
         }
        }
        for(const idx of sel.shapes){
         const sp=sh.shapes?.[idx];if(!sp)continue;
         sp.x1=Math.max(0,Math.min(inkWidth,sp.x1+a.dx));sp.y1=Math.max(0,Math.min(shH,sp.y1+a.dy));
         sp.x2=Math.max(0,Math.min(inkWidth,sp.x2+a.dx));sp.y2=Math.max(0,Math.min(shH,sp.y2+a.dy));
        }
        for(const idx of sel.textBlocks){
         const tb=sh.textBlocks?.[idx];if(!tb)continue;
         tb.x=Math.max(0,Math.min(950,tb.x+a.dx));tb.y=Math.max(0,Math.min(Math.max(1240,shH-40),tb.y+a.dy));
        }
       });
       selection.bounds=computeSelectionBounds(sheet,selection);
       render();return;
      }
     }else if(a.mode==='resize'){
      const {orig,next}=a;
      if(orig.minX!==next.minX||orig.minY!==next.minY||orig.maxX!==next.maxX||orig.maxY!==next.maxY){
       const sel=selection;
       const ow=Math.max(1,orig.maxX-orig.minX),oh=Math.max(1,orig.maxY-orig.minY);
       const scaleAvg=(((next.maxX-next.minX)/ow)+((next.maxY-next.minY)/oh))/2;
       applySheetChange(pageIdx,sh=>{
        for(const idx of sel.strokes){
         const s=sh.strokes[idx];if(!s)continue;
         for(let i=0;i<s.points.length;i+=3){
          const [nx,ny]=scalePoint(s.points[i],s.points[i+1],orig,next,shH);
          s.points[i]=nx;s.points[i+1]=ny;
         }
        }
        for(const idx of sel.shapes){
         const sp=sh.shapes?.[idx];if(!sp)continue;
         const [nx1,ny1]=scalePoint(sp.x1,sp.y1,orig,next,shH);
         const [nx2,ny2]=scalePoint(sp.x2,sp.y2,orig,next,shH);
         sp.x1=nx1;sp.y1=ny1;sp.x2=nx2;sp.y2=ny2;
        }
        for(const idx of sel.textBlocks){
         const tb=sh.textBlocks?.[idx];if(!tb)continue;
         const [nx,ny]=scalePoint(tb.x,tb.y,orig,next,shH);
         tb.x=Math.min(950,nx);tb.y=Math.min(Math.max(1240,shH-40),ny);
         tb.fontSize=Math.round(Math.max(10,Math.min(72,(tb.fontSize||20)*scaleAvg)));
        }
       });
       selection.bounds=computeSelectionBounds(sheet,selection);
       render();return;
      }
     }
    }
    redraw();
   }
   overlay.onpointerup=overlay.onlostpointercapture=overlay.onpointercancel=end;
   const resizeBar=paperEl.parentElement?.querySelector(`[data-ink-page-resize="${pageIdx}"]`);
   if(resizeBar){
    let rState=null;
    resizeBar.onpointerdown=e=>{
     if(e.button!==0)return;
     e.preventDefault();resizeBar.setPointerCapture(e.pointerId);
     rState={id:e.pointerId,startY:e.clientY,startH:shH,pxPerUnit:paperEl.getBoundingClientRect().width/inkWidth,nextH:shH};
    };
    resizeBar.onpointermove=e=>{
     if(!rState||rState.id!==e.pointerId)return;
     const dyUnits=(e.clientY-rState.startY)/(rState.pxPerUnit||1);
     const minUsed=Math.max(minSheetHeight,...(sheet.strokes||[]).flatMap(s=>s.points.filter((_,k)=>k%3===1)),...(sheet.shapes||[]).flatMap(sh=>[sh.y1,sh.y2]),...(sheet.textBlocks||[]).map(b=>b.y+40));
     rState.nextH=Math.round(Math.max(minUsed,Math.min(maxSheetHeight,rState.startH+dyUnits)));
     paperEl.style.aspectRatio=`1000 / ${rState.nextH}`;
    };
    const endResize=e=>{
     if(!rState||rState.id!==e.pointerId)return;
     const finalH=rState.nextH;rState=null;
     if(e.type!=='pointercancel'&&finalH!==shH){
      const prev=sheet.height;
      if(finalH===inkHeight)delete sheet.height;else sheet.height=finalH;
      if(!stored()){if(prev!==undefined)sheet.height=prev;else delete sheet.height;}
      render();
     }
    };
    resizeBar.onpointerup=resizeBar.onlostpointercapture=resizeBar.onpointercancel=endResize;
    resizeBar.ondblclick=()=>{
     const minUsed=Math.max(minSheetHeight,...(sheet.strokes||[]).flatMap(s=>s.points.filter((_,k)=>k%3===1)),...(sheet.shapes||[]).flatMap(sh=>[sh.y1,sh.y2]),...(sheet.textBlocks||[]).map(b=>b.y+40));
     if(minUsed<=inkHeight&&sheet.height!==undefined){
      const prev=sheet.height;delete sheet.height;
      if(!stored())sheet.height=prev;else render();
     }
    };
   }
   redraw();
  });
  history();
 }
 function selectByLasso(pageIdx,poly){
  const p=page(),sheet=notePages(p)[pageIdx];
  if(!sheet){selection=null;return;}
  const xs=poly.map(pt=>pt[0]),ys=poly.map(pt=>pt[1]);
  const span=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  const sel={pageIndex:pageIdx,strokes:new Set(),shapes:new Set(),textBlocks:new Set(),bounds:null};
  if(poly.length<3||span<14){
   const [x,y]=poly[0]||[0,0];
   (sheet.textBlocks||[]).forEach((b,i)=>{
    const bb=textBlockBounds(b);
    if(x>=bb.minX&&x<=bb.maxX&&y>=bb.minY&&y<=bb.maxY)sel.textBlocks.add(i);
   });
   if(!sel.textBlocks.size){
    for(let i=(sheet.shapes||[]).length-1;i>=0;i--){
     if(shapeHit(sheet.shapes[i],x,y)){sel.shapes.add(i);break;}
    }
   }
   if(!sel.textBlocks.size&&!sel.shapes.size){
    for(let i=(sheet.strokes||[]).length-1;i>=0;i--){
     if(inkHit(sheet.strokes[i],x,y)){sel.strokes.add(i);break;}
    }
   }
  }else{
   (sheet.strokes||[]).forEach((s,i)=>{
    for(let k=0;k<s.points.length;k+=3){
     if(pointInPolygon(s.points[k],s.points[k+1],poly)){sel.strokes.add(i);break;}
    }
   });
   (sheet.shapes||[]).forEach((sh,i)=>{
    const cx=(sh.x1+sh.x2)/2,cy=(sh.y1+sh.y2)/2;
    const pts=[[cx,cy],[sh.x1,sh.y1],[sh.x2,sh.y2],[sh.x1,sh.y2],[sh.x2,sh.y1]];
    if(pts.some(([px,py])=>pointInPolygon(px,py,poly)))sel.shapes.add(i);
   });
   (sheet.textBlocks||[]).forEach((b,i)=>{
    const bb=textBlockBounds(b);
    const cx=(bb.minX+bb.maxX)/2,cy=(bb.minY+bb.maxY)/2;
    if(pointInPolygon(cx,cy,poly)||pointInPolygon(b.x,b.y,poly))sel.textBlocks.add(i);
   });
  }
  const bounds=computeSelectionBounds(sheet,sel);
  selection=bounds?{...sel,bounds}:null;
 }
 function moveSelectionBy(dx,dy){
  if(!selection)return;
  const p=page(),sheet=notePages(p)[selection.pageIndex];
  if(!sheet||!selection.bounds)return;
  const b=selection.bounds,shH=sheetHeight(sheet);
  const cdx=Math.max(-b.minX,Math.min(inkWidth-b.maxX,dx));
  const cdy=Math.max(-b.minY,Math.min(shH-b.maxY,dy));
  if(!cdx&&!cdy)return;
  applySheetChange(selection.pageIndex,sh=>{
   for(const idx of selection.strokes){
    const s=sh.strokes[idx];if(!s)continue;
    for(let i=0;i<s.points.length;i+=3){
     s.points[i]=Math.max(0,Math.min(inkWidth,s.points[i]+cdx));
     s.points[i+1]=Math.max(0,Math.min(shH,s.points[i+1]+cdy));
    }
   }
   for(const idx of selection.shapes){
    const sp=sh.shapes?.[idx];if(!sp)continue;
    sp.x1=Math.max(0,Math.min(inkWidth,sp.x1+cdx));sp.y1=Math.max(0,Math.min(shH,sp.y1+cdy));
    sp.x2=Math.max(0,Math.min(inkWidth,sp.x2+cdx));sp.y2=Math.max(0,Math.min(shH,sp.y2+cdy));
   }
   for(const idx of selection.textBlocks){
    const tb=sh.textBlocks?.[idx];if(!tb)continue;
    tb.x=Math.max(0,Math.min(950,tb.x+cdx));tb.y=Math.max(0,Math.min(Math.max(1240,shH-40),tb.y+cdy));
   }
  });
  selection.bounds=computeSelectionBounds(sheet,selection);
  render();
 }
 function deleteSelection(){
  if(!selection)return;
  const pageIdx=selection.pageIndex,sel=selection;
  applySheetChange(pageIdx,sh=>{
   sh.strokes=(sh.strokes||[]).filter((_,i)=>!sel.strokes.has(i));
   sh.shapes=(sh.shapes||[]).filter((_,i)=>!sel.shapes.has(i));
   sh.textBlocks=(sh.textBlocks||[]).filter((_,i)=>!sel.textBlocks.has(i));
  });
  selection=null;
  render();
 }
 function addText(pageIdx,x,y){
  const p=page(),sheet=notePages(p)[pageIdx];if(!sheet)return;
  const blocks=sheet.textBlocks??=[],shH=sheetHeight(sheet);
  blocks.push({x:Math.min(x,920),y:Math.min(y,Math.max(1240,shH-40)),text:'',color,...textStyle});
  activePageIndex=pageIdx;
  activeText={pageIndex:pageIdx,index:blocks.length-1};
  render();
  const fields=main.querySelectorAll(`.ink-paper[data-ink-page="${pageIdx}"] [data-ink-text]`);
  fields[blocks.length-1]?.focus();
 }
 function addBlankPage(){
  const p=page();if(!p||isTextNote(p))return;
  const sheets=notePages(p),last=sheets[sheets.length-1];
  const next={paper:last.paper||'Blank',background:last.background||'#fffdf6',strokes:[],textBlocks:[],shapes:[]};
  if(!Array.isArray(p.pages))p.pages=[];
  p.pages.push(next);
  if(!stored()){p.pages.pop();if(!p.pages.length)delete p.pages;return;}
  activePageIndex=p.pages.length;
  selection=null;
  render();
  const papers=main.querySelectorAll('.ink-paper');
  papers[activePageIndex]?.scrollIntoView({behavior:'smooth',block:'nearest'});
 }
 function removeExtraPage(pageIdx){
  const p=page();if(!p||isTextNote(p)||!Array.isArray(p.pages)||pageIdx<1)return;
  const removed=p.pages.splice(pageIdx-1,1)[0];
  if(!p.pages.length)delete p.pages;
  if(!stored()){
   if(!Array.isArray(p.pages))p.pages=[];
   p.pages.splice(pageIdx-1,0,removed);
   return;
  }
  if(activePageIndex>=notePages(p).length)activePageIndex=Math.max(0,notePages(p).length-1);
  if(selection&&selection.pageIndex===pageIdx)selection=null;
  undo=[];redo=[];
  render();
  notify('Page removed.');
 }
 function fitText(input){
  input.style.height='auto';input.style.height=input.scrollHeight+2+'px';
 }
 function styleForBlock(b,shH=inkHeight){
  const ff=textFonts[b.fontFamily||'sans']||textFonts.sans;
  const fs=b.fontSize||20,pct=shH/100;
  return `left:${b.x/10}%;top:${b.y/pct}%;width:${Math.min(65,100-b.x/10)}%;color:${b.color};max-height:${100-b.y/pct}%;font-family:${ff};font-size:${fs/10}cqw;font-weight:${b.bold?'700':'400'};font-style:${b.italic?'italic':'normal'};text-decoration:${b.underline?'underline':'none'}`;
 }
 function syncActiveTextStyle(patch){
  Object.assign(textStyle,patch);
  const p=page();if(!p||isTextNote(p))return;
  const sheets=notePages(p);
  let changed=false;
  if(activeText.pageIndex>=0&&activeText.index>=0){
   const sheet=sheets[activeText.pageIndex],b=sheet?.textBlocks?.[activeText.index];
   if(b){
    Object.assign(b,patch);changed=true;
    const el=main.querySelector(`.ink-paper[data-ink-page="${activeText.pageIndex}"] [data-ink-text="${activeText.index}"]`);
    if(el){el.setAttribute('style',styleForBlock(b,sheetHeight(sheet)));fitText(el);}
   }
  }else if(selection&&selection.textBlocks.size){
   const sheet=sheets[selection.pageIndex];
   for(const idx of selection.textBlocks){
    const b=sheet?.textBlocks?.[idx];
    if(b){Object.assign(b,patch);changed=true;}
   }
   if(changed){stored();render();return;}
  }
  if(changed)stored();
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
  const mainTools=['Pen','Highlighter','Eraser','Text','Shapes','Select'];
  const svg=(body,sw=2)=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const toolIcons={
   Pen:svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
   Highlighter:svg('<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>'),
   Eraser:svg('<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>'),
   Text:svg('<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>'),
   Shapes:svg('<rect x="3" y="11" width="9" height="9" rx="1.5"/><circle cx="16" cy="8" r="4.5"/>'),
   Select:svg('<path d="M7 5a7 4.5 0 1 0 10 0" stroke-dasharray="3 2.5"/><path d="M4 11c0 4 3.5 7 8 7s8-3 8-7c0-3.5-3.5-6-8-6" stroke-dasharray="3 2.5"/><path d="m14 14 6 2.5-2.5 1.2-1.2 2.5Z"/>'),
   'Download PDF':svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>')
  };
  const shapeIcons={
   line:svg('<line x1="5" y1="19" x2="19" y2="5"/>'),
   dashedLine:svg('<line x1="5" y1="19" x2="19" y2="5" stroke-dasharray="3 3"/>'),
   arrow:svg('<path d="M5 19 19 5"/><path d="M11 5h8v8"/>'),
   doubleArrow:svg('<path d="M5 19 19 5"/><path d="M12 5h7v7"/><path d="M5 12v7h7"/>'),
   curvedArrow:svg('<path d="M4 17c3-9 11-11 15-7"/><path d="M14 6h5v5"/>'),
   elbowArrow:svg('<path d="M5 6h12v12"/><path d="m13 14 4 4 4-4"/>'),
   rect:svg('<rect x="4" y="5" width="16" height="14" rx="1"/>'),
   roundedRect:svg('<rect x="4" y="5" width="16" height="14" rx="4.5"/>'),
   ellipse:svg('<circle cx="12" cy="12" r="8"/>'),
   triangle:svg('<polygon points="12,4 20,19 4,19"/>'),
   rightTriangle:svg('<polygon points="5,4 19,19 5,19"/>'),
   diamond:svg('<polygon points="12,3 21,12 12,21 3,12"/>'),
   pentagon:svg('<polygon points="12,3 21,10 17,20 7,20 3,10"/>'),
   hexagon:svg('<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5"/>'),
   octagon:svg('<polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8"/>'),
   parallelogram:svg('<polygon points="7,6 21,6 17,18 3,18"/>'),
   trapezoid:svg('<polygon points="7,6 17,6 21,18 3,18"/>'),
   star4:svg('<polygon points="12,2 14.5,9.5 22,12 14.5,14.5 12,22 9.5,14.5 2,12 9.5,9.5"/>'),
   star5:svg('<polygon points="12,3 14.8,9 21.2,9.8 16.5,14.2 17.8,20.6 12,17.4 6.2,20.6 7.5,14.2 2.8,9.8 9.2,9"/>'),
   star6:svg('<polygon points="12,2 15,7 20.5,7 17.5,12 20.5,17 15,17 12,22 9,17 3.5,17 6.5,12 3.5,7 9,7"/>'),
   heart:svg('<path d="M12 20s-7-4.5-8.5-9A5 5 0 0 1 12 6.5 5 5 0 0 1 20.5 11C19 15.5 12 20 12 20Z"/>'),
   cloud:svg('<path d="M7 18h10a4 4 0 0 0 .5-7.9A5.5 5.5 0 0 0 6.8 8.5 4 4 0 0 0 7 18Z"/>'),
   callout:svg('<path d="M4 5h16v11H9l-4 4v-4H4z"/>'),
   cylinder:svg('<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/>'),
   cube:svg('<path d="M4 8h11v11H4z"/><path d="M9 3h11v11H9z"/><path d="M4 8l5-5M15 8l5-5M15 19l5-5M4 19l5-5"/>'),
   cone:svg('<path d="M12 4 5 18"/><path d="m12 4 7 14"/><ellipse cx="12" cy="18" rx="7" ry="2.5"/>'),
   bracketLeft:svg('<path d="M15 4c-3 0-3 2-3 4v2.5c0 1.5-2 1.5-2 1.5s2 0 2 1.5V16c0 2 0 4 3 4"/>'),
   bracketRight:svg('<path d="M9 4c3 0 3 2 3 4v2.5c0 1.5 2 1.5 2 1.5s-2 0-2 1.5V16c0 2 0 4-3 4"/>'),
   axes:svg('<path d="M5 4v15h15"/><path d="m3 6 2-2 2 2"/><path d="m18 17 2 2-2 2"/>'),
   checkmark:svg('<path d="m4 13 5 5L20 6"/>'),
   cross:svg('<path d="M5 5 19 19M19 5 5 19"/>'),
   plus:svg('<path d="M12 4v16M4 12h16"/>')
  };
  const toolTitles={Pen:'Pen',Highlighter:'Highlighter',Eraser:'Eraser',Text:'Text',Shapes:'Shapes',Select:'Select & move (encircle)','Download PDF':'Download PDF'};
  const toolShort={Pen:'Pen',Highlighter:'Marker',Eraser:'Eraser',Text:'Text',Shapes:'Shapes',Select:'Select','Download PDF':'PDF'};
  const shapeShort={
   line:'Line',dashedLine:'Dash',arrow:'Arrow',doubleArrow:'2-Arr',curvedArrow:'Curve',elbowArrow:'Elbow',
   rect:'Rect',roundedRect:'Round',ellipse:'Circle',triangle:'Tri',rightTriangle:'R-Tri',diamond:'Diam',
   pentagon:'Pent',hexagon:'Hex',octagon:'Oct',parallelogram:'Para',trapezoid:'Trap',
   star4:'4-Star',star5:'5-Star',star6:'6-Star',heart:'Heart',cloud:'Cloud',callout:'Note',
   cylinder:'Cyl',cube:'Cube',cone:'Cone',bracketLeft:'{',bracketRight:'}',
   axes:'Axes',checkmark:'Check',cross:'Cross',plus:'Plus'
  };
  const iconBtn=(attrs,icon,label,extra='')=>`<button type="button" class="btn icon-only-btn ink-labeled-btn${extra?' '+extra:''}" ${attrs}>${icon}<span class="ink-btn-label" aria-hidden="true">${label}</span></button>`;
  const button=label=>{
   if(label==='Shapes'){
    return iconBtn(`data-ink="Shapes" aria-label="Shapes (${shapeLabels[shapeType]})" title="Shapes (${shapeLabels[shapeType]})" aria-pressed="${tool==='Shapes'}" aria-expanded="${Boolean(tool==='Shapes'&&shapesMenuOpen)}"`,shapeIcons[shapeType]||toolIcons.Shapes,'Shapes');
   }
   return toolIcons[label]
    ?iconBtn(`data-ink="${label}" aria-label="${toolTitles[label]||label}" title="${toolTitles[label]||label}" ${mainTools.includes(label)?'aria-pressed="'+(label===tool)+'"':''}`,toolIcons[label],toolShort[label]||label)
    :`<button type="button" class="btn" data-ink="${label}">${label}</button>`;
  };
  const copyIcon=svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>');
  const txtIcon=svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>');
  const checkIcon=svg('<polyline points="20 6 9 17 4 12"/>');
  const undoIcon=svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>');
  const redoIcon=svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>');
  const trashIcon=svg('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>');
  const clearIcon=svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');
  const addTextIcon=svg('<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/><path d="M19 14v6"/><path d="M16 17h6"/>');
  const lockIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  const unlockIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';
  const createActions=`<div class="note-create-actions"><button type="button" class="btn btn-primary" data-ink="New note"><svg aria-hidden="true"><use href="#plus"/></svg> Note</button><button type="button" class="btn" data-ink="New handwritten"><svg aria-hidden="true"><use href="#pen"/></svg> Handwritten</button></div>`;
  const doneAction=iconBtn('data-ink="Done" aria-label="Save and close note" title="Save note"',checkIcon,'Done','btn-primary note-done-btn');
  const renameAction=`<button type="button" class="icon-btn note-rename-btn" data-ink="Rename" aria-label="Rename page" title="Rename"><svg aria-hidden="true"><use href="#pen"/></svg></button>`;
  const lockAction=locked=>iconBtn(`data-ink="Lock note" aria-label="${locked?'Manage note lock':'Lock note'}" title="${locked?'Note locked (manage)':'Lock note'}"`,locked?lockIcon:unlockIcon,locked?'Locked':'Lock');
  const deleteAction=label=>iconBtn(`data-ink="Delete page" aria-label="${label}" title="${label}"`,trashIcon,'Delete');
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
     const sheets=isText?[]:notePages(n);
     const totalStrokes=isText?0:sheets.reduce((sum,sh)=>sum+(sh.strokes?.length||0),0);
     const pageMeta=sheets.length>1?`${sheets.length} pages · `:'';
     const preview=locked?'Protected with password':(isText?(n.body||'').trim():`${n.paper} · ${pageMeta}${totalStrokes} ${totalStrokes===1?'stroke':'strokes'}`);
     const sub=isText?(formatUpdated(n.updatedAt)||'Typed note'):(sheets.length>1?`${sheets.length} handwritten pages`:'Handwritten page');
     return `<button type="button" class="panel note-card" data-note-select="${esc(n.id)}" role="listitem"><div class="note-card-top"><span class="note-card-kind"><svg aria-hidden="true"><use href="#${isText?'journal':'pen'}"/></svg>${isText?'Note':'Handwritten'}</span>${n.lockHash?`<span class="note-lock-badge" title="Locked note">${lockIcon}</span>`:''}</div><strong class="note-card-title">${esc(n.title)}</strong><p class="note-card-preview">${esc(preview||(isText?'Empty note':''))}</p><small class="note-card-meta">${esc(sub)}</small></button>`;
    }).join('')}</div>`;
   }
  }else if(isTextNote(p)){
   bodyHtml=`<div class="ink-tools" role="toolbar" aria-label="Note actions">${iconBtn('data-ink="Copy text" aria-label="Copy note text" title="Copy"',copyIcon,'Copy')}${iconBtn('data-ink="Download TXT" aria-label="Download as .txt" title="Download .txt"',txtIcon,'.txt')}${button('Download PDF')}${lockAction(Boolean(p.lockHash))}${deleteAction('Delete note')}</div>
    <section class="panel note-sheet"><div class="note-sheet-head"><div class="note-sheet-main"><div class="note-sheet-title"><span class="pill">Note</span><h2 id="note-live-title">${esc(p.title)}</h2>${renameAction}</div><small class="muted" id="note-meta">${esc(metaText(p))}</small></div>${doneAction}</div><label class="visually-hidden" for="note-body-input">Note content (first line is the title)</label><textarea id="note-body-input" class="input note-body-input" data-note-body maxlength="200000" placeholder="Title on first line&#10;Start writing your note…">${esc(fullTextOf(p))}</textarea></section>`;
  }else{
   const sheets=notePages(p),cur=currentSheet(p);
   const totalStrokes=sheets.reduce((sum,sh)=>sum+(sh.strokes?.length||0),0);
   const curBlock=activeText.pageIndex>=0&&activeText.index>=0?sheets[activeText.pageIndex]?.textBlocks?.[activeText.index]:null;
   const tStyle=curBlock?{
    fontFamily:curBlock.fontFamily||'sans',fontSize:curBlock.fontSize||20,
    bold:Boolean(curBlock.bold),italic:Boolean(curBlock.italic),underline:Boolean(curBlock.underline)
   }:textStyle;
   const shapeSubbar=(tool==='Shapes'&&shapesMenuOpen)?`<div class="ink-shapes-window" role="dialog" aria-label="Choose a shape"><div class="ink-shapes-grid">${shapeTypes.map(t=>iconBtn(`data-ink-shape="${t}" aria-pressed="${t===shapeType}" aria-label="${shapeLabels[t]}" title="${shapeLabels[t]} (hold Shift to constrain)"`,shapeIcons[t],shapeShort[t]||t)).join('')}</div></div>`:'';
   const textSubbar=(tool==='Text'||curBlock||(selection&&selection.textBlocks.size))?`<div class="ink-subtools" role="toolbar" aria-label="Text formatting">
    <label>Font <select class="input" data-ink-text-style="fontFamily">${textFontKeys.map(k=>`<option value="${k}" ${k===tStyle.fontFamily?'selected':''}>${textFontLabels[k]}</option>`).join('')}</select></label>
    <label>Size <select class="input" data-ink-text-style="fontSize">${textSizes.map(sz=>`<option value="${sz}" ${sz===tStyle.fontSize?'selected':''}>${sz}</option>`).join('')}</select></label>
    <button type="button" class="btn icon-only-btn ink-fmt-btn" data-ink="Toggle bold" aria-pressed="${Boolean(tStyle.bold)}" aria-label="Bold" title="Bold (Ctrl/Cmd+B)"><strong>B</strong></button>
    <button type="button" class="btn icon-only-btn ink-fmt-btn" data-ink="Toggle italic" aria-pressed="${Boolean(tStyle.italic)}" aria-label="Italic" title="Italic (Ctrl/Cmd+I)"><em>I</em></button>
    <button type="button" class="btn icon-only-btn ink-fmt-btn" data-ink="Toggle underline" aria-pressed="${Boolean(tStyle.underline)}" aria-label="Underline" title="Underline (Ctrl/Cmd+U)"><u>U</u></button>
    ${tool==='Text'?iconBtn('data-ink="Add text" aria-label="Add text box" title="Add text box"',addTextIcon,'+Text'):''}
   </div>`:'';
   const selectSubbar=tool==='Select'?`<div class="ink-subtools" role="toolbar" aria-label="Selection actions">
    <span class="tiny muted">${selection?'Drag inside box to move, drag corners to resize, or use arrow keys.':'Encircle items on the page to select, move, or resize them.'}</span>
    ${selection?iconBtn('data-ink="Delete selected" aria-label="Delete selected" title="Delete selected"',trashIcon,'Delete')+iconBtn('data-ink="Deselect" aria-label="Clear selection" title="Clear selection"',clearIcon,'Clear'):''}
   </div>`:'';
   const pagesHtml=sheets.map((sh,idx)=>{
    const shH=sheetHeight(sh),cH=Math.round(shH*1.5);
    return `<div class="ink-page-wrap">
    ${sheets.length>1?`<div class="ink-page-bar"><span class="tiny muted">Page ${idx+1} of ${sheets.length}</span>${idx>0?`<button type="button" class="text-btn" data-ink-remove-page="${idx}" aria-label="Remove page ${idx+1}">Remove page</button>`:''}</div>`:''}
    <div class="ink-paper" data-ink-page="${idx}" style="aspect-ratio:1000/${shH};background-color:${sh.background||'#fffdf6'}" data-paper="${sh.paper}"><canvas aria-hidden="true" width="1500" height="${cH}"></canvas><canvas aria-label="Handwriting surface${sheets.length>1?' page '+(idx+1):''}" class="ink-overlay" width="1500" height="${cH}"></canvas>${(sh.textBlocks||[]).map((b,i)=>`<textarea aria-label="Page ${idx+1} text ${i+1}" maxlength="20000" data-ink-page="${idx}" data-ink-text="${i}" ${tool==='Text'?'':'readonly tabindex="-1"'} style="${styleForBlock(b,shH)}">${esc(b.text)}</textarea>`).join('')}</div>
    <button type="button" class="ink-page-resize" data-ink-page-resize="${idx}" aria-label="Drag to resize page ${idx+1} height (double-click to reset)" title="Drag to resize page height (double-click to reset)"></button>
   </div>`;
   }).join('');
   bodyHtml=`<div class="ink-tools" role="toolbar" aria-label="Page actions">${button('Download PDF')}${lockAction(Boolean(p.lockHash))}${deleteAction('Delete page')}</div>
    <section class="panel note-sheet"><div class="note-sheet-head"><div class="note-sheet-main"><div class="note-sheet-title"><span class="pill">Handwritten</span><h2>${esc(p.title)}</h2>${renameAction}</div><small class="muted">${esc(cur.paper)} · ${sheets.length} ${sheets.length===1?'page':'pages'} · ${totalStrokes} ${totalStrokes===1?'stroke':'strokes'}</small></div>${doneAction}</div>
    <div class="ink-tools" role="toolbar" aria-label="Handwriting tools">${mainTools.map(button).join('')}
    <div class="ink-palette" role="group" aria-label="Ink colours">${inkColors.map((v,i)=>`<button type="button" class="ink-swatch" data-swatch="${v}" aria-label="${['Ink','Blue','Green','Red','Gold'][i]}" aria-pressed="${v===color}" style="background:${v}"></button>`).join('')}<label class="ink-color-wheel" title="Custom ink colour" aria-label="Custom ink colour"><span class="ink-color-dot" style="background:${color}"></span><input type="color" aria-label="Custom ink colour" data-ink-field="color" value="${color}"></label></div>
    <label>Width <input type="range" aria-label="Stroke width" data-ink-field="size" min="0" max="20" step="1" value="${size}"><output id="ink-width">${size}</output></label>
    <label>Page <span class="ink-color-wheel" title="Custom page colour"><span class="ink-color-dot" style="background:${cur.background||'#fffdf6'}"></span><input type="color" aria-label="Page colour" data-ink-field="background" value="${cur.background||'#fffdf6'}"></span></label>
    <label>Paper <select class="input" data-ink-field="paper">${paperStyles.map(v=>`<option ${v===cur.paper?'selected':''}>${v}</option>`).join('')}</select></label>
    ${iconBtn('data-ink="Undo" aria-label="Undo" title="Undo"',undoIcon,'Undo')}
    ${iconBtn('data-ink="Redo" aria-label="Redo" title="Redo"',redoIcon,'Redo')}</div>
    ${shapeSubbar}${textSubbar}${selectSubbar}
    <div class="ink-pages-stack">${pagesHtml}</div>
    <div class="ink-add-page-wrap">${iconBtn('data-ink="Add page" aria-label="Add another page" title="Add another page"',svg('<path d="M12 5v14M5 12h14"/>'),'Page','ink-add-page-btn')}</div>
    </section>`;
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
 function hasNoteContent(p){
  if(!p)return false;
  if(isTextNote(p))return Boolean(String(p.body||'').trim());
  return notePages(p).some(sh=>(sh.strokes?.length||0)>0||(sh.shapes?.length||0)>0||(sh.textBlocks||[]).some(b=>String(b.text||'').trim()));
 }
 function exportNoteTxt(p){
  const content=fullTextOf(p);
  if(!String(content||'').trim()){notify('Write something in this note before downloading.');return;}
  const filename=`steady-note-${safeFilename(p.title)}.txt`;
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
  if(!hasNoteContent(p)){notify('Add content to this note before downloading.');return;}
  if(isTextNote(p)){exportTextPdf(p);return;}
  const canvases=notePages(p).map(sh=>{
   const shH=sheetHeight(sh);
   const out=document.createElement('canvas');out.width=1500;out.height=Math.round(shH*1.5);
   const c=out.getContext('2d');
   c.fillStyle=sh.background||'#fffdf6';c.fillRect(0,0,out.width,out.height);
   if(sh.paper==='Ruled'||sh.paper==='Grid'){
    c.strokeStyle='rgba(32,43,49,0.12)';c.lineWidth=1.5;
    for(let y=90;y<out.height;y+=48){c.beginPath();c.moveTo(0,y);c.lineTo(out.width,y);c.stroke();}
    if(sh.paper==='Grid')for(let x=48;x<out.width;x+=48){c.beginPath();c.moveTo(x,0);c.lineTo(x,out.height);c.stroke();}
   }
   c.save();c.scale(out.width/inkWidth,out.height/shH);
   for(const s of (sh.strokes||[]))drawStroke(c,s);
   for(const shape of (sh.shapes||[]))drawShape(c,shape);
   for(const b of (sh.textBlocks||[])){
    if(!b.text)continue;
    const fs=b.fontSize||20,ff=textFonts[b.fontFamily||'sans']||textFonts.sans;
    c.fillStyle=b.color||'#202b31';
    c.font=`${b.italic?'italic ':''}${b.bold?'700 ':''}${fs}px ${ff}`;
    let ty=b.y+fs*1.1;
    const lineH=fs*1.35,maxTextW=Math.max(150,inkWidth-b.x-20);
    for(const line of String(b.text).split('\n')){
     c.fillText(line,b.x,ty,maxTextW);
     if(b.underline&&line){
      const lw=Math.min(maxTextW,c.measureText(line).width);
      c.strokeStyle=b.color||'#202b31';c.lineWidth=Math.max(1,fs*0.07);
      c.beginPath();c.moveTo(b.x,ty+3);c.lineTo(b.x+lw,ty+3);c.stroke();
     }
     ty+=lineH;
    }
   }
   c.restore();
   return out;
  });
  savePdfCanvases(`steady-note-${safeFilename(p.title)}.pdf`,canvases,notify);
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
  const shapeBtn=e.target.closest('[data-ink-shape]');
  if(shapeBtn){shapeType=shapeBtn.dataset.inkShape;tool='Shapes';shapesMenuOpen=false;render();return;}
  const removePageBtn=e.target.closest('[data-ink-remove-page]');
  if(removePageBtn){removeExtraPage(Number(removePageBtn.dataset.inkRemovePage));return;}
  const swatch=e.target.closest('[data-swatch]');
  if(swatch){color=swatch.dataset.swatch;syncActiveTextStyle({color});render();return;}
  const action=e.target.closest('[data-ink]')?.dataset.ink;
  if(!action){
   if(shapesMenuOpen&&!e.target.closest('.ink-shapes-window')){shapesMenuOpen=false;render();}
   return;
  }
  function closeOpenNote(rerender=false){
   const cur=page();
   if(!cur)return false;
   if(cur.lockHash)unlockedNotes.delete(cur.id);
   stored();
   selected='';activePageIndex=0;activeText={pageIndex:-1,index:-1};selection=null;undo=[];redo=[];active=null;shapesMenuOpen=false;
   if(rerender)render();
   return true;
  }
  if(action==='Done'){closeOpenNote(true);return;}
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
  if(action==='Add page'){addBlankPage();return;}
  if(action==='Add text'){addText(activePageIndex,30,30);return;}
  if(action==='Delete page'){deleteDialog(p);return;}
  if(action==='Delete selected'){deleteSelection();return;}
  if(action==='Deselect'){selection=null;render();return;}
  if(action==='Toggle bold'){syncActiveTextStyle({bold:!textStyle.bold});render();return;}
  if(action==='Toggle italic'){syncActiveTextStyle({italic:!textStyle.italic});render();return;}
  if(action==='Toggle underline'){syncActiveTextStyle({underline:!textStyle.underline});render();return;}
  if(action==='Undo'||action==='Redo'){
   const from=action==='Undo'?undo:redo,to=action==='Undo'?redo:undo;if(!from.length)return;
   const snap=from.at(-1),sheets=notePages(p),target=sheets[snap.pageIndex];
   if(!target)return;
   const before=cloneSheetData(target);
   target.strokes=snap.strokes;target.shapes=snap.shapes;target.textBlocks=snap.textBlocks;
   if(!stored()){target.strokes=before.strokes;target.shapes=before.shapes;target.textBlocks=before.textBlocks;return;}
   from.pop();to.push({pageIndex:snap.pageIndex,...before});
   selection=null;
  }else{
   if(action==='Highlighter'&&tool!=='Highlighter')color=inkColors[4];
   if(action==='Pen'&&tool==='Highlighter'&&color===inkColors[4])color=inkColors[0];
   if(action!=='Select')selection=null;
   if(action==='Shapes'){
    shapesMenuOpen=tool==='Shapes'?!shapesMenuOpen:true;
   }else{
    shapesMenuOpen=false;
   }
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
   const pIdx=Number(input.dataset.inkPage||0),bIdx=Number(input.dataset.inkText);
   const sheet=notePages(page())[pIdx];
   if(sheet?.textBlocks?.[bIdx]){sheet.textBlocks[bIdx].text=input.value;fitText(input);stored();}
  }
 });
 main.addEventListener('focusin',e=>{
  const input=e.target;
  if(input.dataset.inkText===undefined)return;
  const pIdx=Number(input.dataset.inkPage||0),bIdx=Number(input.dataset.inkText);
  activePageIndex=pIdx;activeText={pageIndex:pIdx,index:bIdx};
  const b=notePages(page())[pIdx]?.textBlocks?.[bIdx];
  if(b){
   textStyle={
    fontFamily:b.fontFamily||'sans',fontSize:b.fontSize||20,
    bold:Boolean(b.bold),italic:Boolean(b.italic),underline:Boolean(b.underline)
   };
   const ffSel=main.querySelector('[data-ink-text-style="fontFamily"]');if(ffSel)ffSel.value=textStyle.fontFamily;
   const fsSel=main.querySelector('[data-ink-text-style="fontSize"]');if(fsSel)fsSel.value=String(textStyle.fontSize);
   const boldBtn=main.querySelector('[data-ink="Toggle bold"]');if(boldBtn)boldBtn.setAttribute('aria-pressed',String(textStyle.bold));
   const italBtn=main.querySelector('[data-ink="Toggle italic"]');if(italBtn)italBtn.setAttribute('aria-pressed',String(textStyle.italic));
   const undBtn=main.querySelector('[data-ink="Toggle underline"]');if(undBtn)undBtn.setAttribute('aria-pressed',String(textStyle.underline));
  }
 });
 main.addEventListener('keydown',e=>{
  const input=e.target;
  if(input?.dataset?.inkText!==undefined&&(e.metaKey||e.ctrlKey)&&!e.altKey){
   const key=e.key.toLowerCase();
   const pIdx=Number(input.dataset.inkPage||0),bIdx=Number(input.dataset.inkText);
   const b=notePages(page())[pIdx]?.textBlocks?.[bIdx];
   if(!b)return;
   activePageIndex=pIdx;activeText={pageIndex:pIdx,index:bIdx};
   if(key==='b'){e.preventDefault();syncActiveTextStyle({bold:!b.bold});main.querySelector('[data-ink="Toggle bold"]')?.setAttribute('aria-pressed',String(Boolean(b.bold)));return;}
   if(key==='i'){e.preventDefault();syncActiveTextStyle({italic:!b.italic});main.querySelector('[data-ink="Toggle italic"]')?.setAttribute('aria-pressed',String(Boolean(b.italic)));return;}
   if(key==='u'){e.preventDefault();syncActiveTextStyle({underline:!b.underline});main.querySelector('[data-ink="Toggle underline"]')?.setAttribute('aria-pressed',String(Boolean(b.underline)));return;}
   if(e.key==='='||e.key==='+'){e.preventDefault();const next=Math.min(72,(b.fontSize||20)+2);syncActiveTextStyle({fontSize:next});return;}
   if(e.key==='-'){e.preventDefault();const next=Math.max(10,(b.fontSize||20)-2);syncActiveTextStyle({fontSize:next});return;}
  }
  if(selection&&input?.tagName!=='TEXTAREA'&&input?.tagName!=='INPUT'&&input?.tagName!=='SELECT'){
   const step=e.shiftKey?25:10;
   if(e.key==='ArrowLeft'){e.preventDefault();moveSelectionBy(-step,0);}
   else if(e.key==='ArrowRight'){e.preventDefault();moveSelectionBy(step,0);}
   else if(e.key==='ArrowUp'){e.preventDefault();moveSelectionBy(0,-step);}
   else if(e.key==='ArrowDown'){e.preventDefault();moveSelectionBy(0,step);}
   else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteSelection();}
   else if(e.key==='Escape'){selection=null;render();}
  }
 });
 main.addEventListener('focusout',e=>{
  const input=e.target;
  if(input.dataset.inkText===undefined||input.value||!page())return;
  const pIdx=Number(input.dataset.inkPage||0),index=Number(input.dataset.inkText);
  const sheet=notePages(page())[pIdx],blocks=sheet?.textBlocks;
  if(!blocks?.[index]||blocks[index].text)return;
  blocks.splice(index,1);input.remove();
  main.querySelectorAll(`.ink-paper[data-ink-page="${pIdx}"] [data-ink-text]`).forEach((field,i)=>field.dataset.inkText=i);
  if(activeText.pageIndex===pIdx&&activeText.index===index)activeText={pageIndex:-1,index:-1};
  stored();
 });
 main.addEventListener('change',e=>{
  const textKey=e.target.dataset.inkTextStyle;
  if(textKey){
   const val=textKey==='fontSize'?Number(e.target.value):e.target.value;
   syncActiveTextStyle({[textKey]:val});
   return;
  }
  const key=e.target.dataset.inkField;if(!key)return;
  const value=e.target.value;if(key==='page'){select(value);return;}
  if(key==='color'){color=value;syncActiveTextStyle({color});}
  if(key==='size')return;
  if(key==='background'){const sheet=currentSheet(page()),old=sheet.background;sheet.background=value;if(!stored())sheet.background=old;}
  if(key==='paper'){const sheet=currentSheet(page()),old=sheet.paper;sheet.paper=value;if(!stored())sheet.paper=old;}
  render();
 });
 return {render,closeOpenNote:(rerender=false)=>{const cur=page();if(!cur)return false;if(cur.lockHash)unlockedNotes.delete(cur.id);stored();selected='';activePageIndex=0;activeText={pageIndex:-1,index:-1};selection=null;undo=[];redo=[];active=null;shapesMenuOpen=false;if(rerender)render();return true;}};
}
