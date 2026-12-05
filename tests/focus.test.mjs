import test from 'node:test';
import http from 'node:http';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {focusStore} from '../focus-store.mjs';
const timer=()=>({taskId:'test',day:'2026-11-07',title:'IELTS practice',total:60000,remaining:60000,endAt:Date.now()+60000,running:true});
test('desktop focus persists, rejects stale writers, and preserves explicit ending',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'steady-focus-')),file=path.join(dir,'focus.json');
 try{const store=focusStore(file);assert.equal(store.read().revision,0);const t=timer();assert.equal(store.write({revision:0,timer:t}).revision,1);assert.deepEqual(focusStore(file).read().timer,t);
 const stale=store.write({revision:0,timer:null});assert.equal(stale.conflict,true);assert.deepEqual(stale.timer,t);
 assert.throws(()=>store.write({revision:1,timer:{...t,remaining:-1}}));assert.equal(store.read().revision,1);
 store.write({revision:1,timer:{...t,running:false,remaining:30000}});assert.equal(focusStore(file).read().timer.remaining,30000);
 store.write({revision:2,timer:null});assert.deepEqual(focusStore(file).read(),{revision:3,timer:null});
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('focus HTTP service limits origins and handles conflicting revisions',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'steady-focus-http-'));
 process.env.STEADY_FOCUS_FILE=path.join(dir,'focus.json');
 const {focusServer}=await import('../focus-service.mjs');
 await new Promise(r=>focusServer.listen(0,'127.0.0.1',r));
 const url=`http://127.0.0.1:${focusServer.address().port}/api/focus`;
 const fetch=(url,options={})=>new Promise((resolve,reject)=>{const request=http.request(url,{method:options.method||'GET',headers:options.headers},res=>{let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,headers:{get:name=>res.headers[name]||null},json:async()=>JSON.parse(body)}));});request.on('error',reject);request.end(options.body);});
 const headers={Host:'127.0.0.1:4176',Origin:'http://127.0.0.1:4173','Content-Type':'application/json'};
 try{
  assert.equal((await fetch(url,{headers:{...headers,Origin:'https://example.com'}})).status,403);
  const first=await fetch(url,{headers});assert.equal(first.headers.get('access-control-allow-origin'),headers.Origin);assert.equal((await first.json()).revision,0);
  assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({revision:0,timer:timer()})})).status,200);
  assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({revision:0,timer:null})})).status,409);
 }finally{await new Promise(r=>focusServer.close(r));fs.rmSync(dir,{recursive:true,force:true});delete process.env.STEADY_FOCUS_FILE;}
});
