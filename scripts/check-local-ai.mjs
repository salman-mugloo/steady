import {writeFile,mkdir} from 'node:fs/promises';
import {validateAIResult} from '../dist/ai.js';
const output=new URL('../../work/ai-verification/',import.meta.url);
await mkdir(output,{recursive:true});
const tasks=[
 ['passage',{topic:'Technology in university education'}],
 ['plan',{date:'2026-11-08',priorities:'45 minutes of IELTS writing, 30 minutes of NumPy, and 15 minutes of typing. Leave a break between activities.',start:'09:00',end:'12:00',examDate:'2026-12-28'}],
 ['feedback',{prompt:'Should universities teach practical skills or broader knowledge? Discuss both and give your view.',text:'Universities should teach practical skills, but students also need to understand the ideas behind the tools they use. For example, statistical reasoning helps a computing student assess whether a model is reliable. This knowledge is useful when a new tool replaces the old one.'}],
 ['post',{context:{date:'2026-11-08',tasks:[{title:'Practise NumPy shapes',done:true}],skills:[{lesson:'Python arrays',evidence:'I reshaped a one-dimensional array into a matrix and explained why the element count must stay unchanged.'}],projects:[]}}],
 ['review',{context:{date:'2026-11-08',tasks:[{title:'IELTS writing',done:true},{title:'Typing',done:false}],skills:[],projects:[]}}]
];
let failed=0;
for(const [kind,input] of tasks.filter(([kind])=>!process.argv[2]||process.argv[2].split(',').includes(kind))){const start=Date.now();try{const r=await fetch('http://127.0.0.1:4173/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,input}),signal:AbortSignal.timeout(190000)}),data=await r.json();if(!r.ok)throw Error(data.error);validateAIResult(kind,data);await writeFile(new URL(kind+'.json',output),JSON.stringify(data,null,2));console.log(`${kind}: passed in ${Math.round((Date.now()-start)/1000)} seconds`);}catch(e){failed++;console.log(`${kind}: FAILED: ${e.message}`);}}
process.exitCode=failed?1:0;
