import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {server} from '../server.mjs';
const originalFetch=globalThis.fetch;
let port;
function request(route,body,headers={}){return new Promise((resolve,reject)=>{const r=http.request({hostname:'127.0.0.1',port,path:route,method:body?'POST':'GET',headers:{Host:'127.0.0.1:4173',...(body?{'Content-Type':'application/json'}:{}),...headers}},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>resolve({status:res.statusCode,data:JSON.parse(text)}));});r.on('error',reject);r.end(body?JSON.stringify(body):undefined);});}
test('HTTP bridge validates model output and isolates local requests',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',()=>{port=server.address().port;resolve();}));
 try{
  let calls=0,payload;
  globalThis.fetch=async(url,options)=>{calls++;payload=options?.body&&JSON.parse(options.body);return new Response(JSON.stringify(url.endsWith('/api/tags')?{models:[{name:'qwen3:4b-instruct-2507-q4_K_M'}]}:{message:{content:JSON.stringify({explanation:'A small plan.',tasks:[{title:'IELTS',category:'IELTS',start:'09:00',end:'10:00'}]})}}),{status:200});};
  assert.equal((await request('/api/status')).data.ready,true);
  const body={kind:'plan',input:{priorities:'IELTS',start:'09:00',end:'12:00'}};
  const good=await request('/api/ai',body,{'Origin':'http://127.0.0.1:4173'});assert.equal(good.status,200);assert.equal(payload.model,'qwen3:4b-instruct-2507-q4_K_M');assert.equal(payload.think,undefined);assert.equal(payload.keep_alive,0);assert.equal(payload.options.num_ctx,4096);
  const before=calls;assert.equal((await request('/api/ai',body,{Origin:'https://other.example'})).status,403);assert.equal((await request('/api/status',null,{Host:'other.example'})).status,403);assert.equal(calls,before);
  assert.equal((await request('/api/ai',{...body,input:{...body.input,start:'10:00'}})).status,400);
  globalThis.fetch=async()=>new Response(JSON.stringify({message:{content:'not JSON'}}));assert.equal((await request('/api/ai',body)).status,400);
  globalThis.fetch=async()=>{throw Error('fetch failed');};const missing=await request('/api/ai',body);assert.equal(missing.status,400);assert.match(missing.data.error,/not running/);
 }finally{globalThis.fetch=originalFetch;await new Promise(resolve=>server.close(resolve));}
});
