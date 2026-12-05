import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {focusStore} from './focus-store.mjs';
const store=focusStore(process.env.STEADY_FOCUS_FILE||fileURLToPath(new URL('../work/focus-state.json',import.meta.url)));
export const focusServer=http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 if(!['127.0.0.1:4176','localhost:4176'].includes(req.headers.host))return send(403,{error:'Local access only.'});
 const origin=req.headers.origin;
 if(origin&&!['http://127.0.0.1:4173','http://localhost:4173'].includes(origin))return send(403,{error:'Use the local Steady page.'});
 if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
 if(req.url!=='/api/focus')return send(404,{error:'Not found.'});
 if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST');res.setHeader('Access-Control-Allow-Headers','Content-Type');return send(200,{});}
 if(req.method==='GET')return send(200,store.read());
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(415,{error:'JSON POST required.'});
 try{req.setEncoding('utf8');let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>3000)throw Error('Focus request too large.');}const result=store.write(JSON.parse(raw));send(result.conflict?409:200,result);}catch(e){send(400,{error:e.message});}
});
if(process.argv[1]===fileURLToPath(import.meta.url))focusServer.listen(4176,'127.0.0.1',()=>console.log('Steady desktop focus: 4176'));
