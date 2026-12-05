// Isolated browser QA only. This server never contacts a real model.
process.env.PORT='4175';
const {writingStarters}=await import('../dist/ai.js');
const {server}=await import('../server.mjs');
globalThis.fetch=async(url,options)=>{
 if(url.endsWith('/api/tags'))return new Response(JSON.stringify({models:[{name:'qwen3:4b-instruct-2507-q4_K_M'}]}));
 const request=JSON.parse(options.body),fields=request.format.properties;
 let data;
 if(fields.passage){const {title,prompt,passage,notes,vocabulary}=writingStarters[0];data={title:'QA generated paragraph',prompt,passage,notes,vocabulary};}
 else if(fields.tasks)data={explanation:'Start with two manageable commitments.',tasks:[{title:'Practise IELTS writing',category:'IELTS',start:'09:00',end:'09:45'},{title:'Practise typing',category:'Typing',start:'10:00',end:'10:15'}]};
 else if(fields.grammar)data={response:'Your position is clear. Develop both views for the full task.',organisation:'The example supports the opening claim.',vocabulary:'Use precise terms such as statistical reasoning.',grammar:'The supplied sentences are grammatically clear.',nextStep:'Add a counterargument and explain your response.',rewrite:'Universities should combine practical training with opportunities to develop independent judgement.'};
 else data={text:'Today I practised a concept and identified what to try next. This is an isolated QA draft.'};
 return new Response(JSON.stringify({message:{content:JSON.stringify(data)}}));
};
server.listen(4175,'127.0.0.1',()=>console.log('QA fixture server http://127.0.0.1:4175/ (synthetic responses)'));
