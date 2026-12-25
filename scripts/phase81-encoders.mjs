import {pipeline,env} from '../.phase81-tools/node_modules/@huggingface/transformers/dist/transformers.node.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
env.cacheDir='.phase81-tools/models';
env.allowLocalModels=false;
const training=[
 ['today_collections','collections for today','ivala vasoolu','ఈరోజు వసూళ్లు'],
 ['pending_installments','who has not paid','evaru kattaledu','బాకీ సభ్యులు'],
 ['liftings_and_payouts','chit lifting and payout','payout ivvali','పాట చెల్లింపు'],
 ['monthly_collections','collections this month','ee nela total','నెల వసూలు'],
 ['open_payment_history','past payments and receipts','paatha chellimpulu','రసీదులు'],
 ['navigate_chit_groups','list chit groups','chitlu','చిట్టీలు'],
 ['overdue_installments','past deadline','gaduvu daatindi','గడువు దాటింది'],
 ['daily_briefing','daily summary','roju samacharam','రోజు సారాంశం'],
 ['open_members','list members','sabhyulu','సభ్యులు'],
 ['targeted_reminders','prepare reminders','gurthu chey','గుర్తు చేయి']
];
const names=['multilingual-e5-small','multilingual-e5-base','paraphrase-multilingual-MiniLM-L12-v2','IndicBERTv2-MLM-only-ONNX'];
const model=names[Number(process.argv[2])];
if(!model)throw Error('Unknown model');
const start=Date.now();
const embed=await pipeline('feature-extraction',(model.startsWith('Indic')?'onnx-community/':'Xenova/')+model,{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:3}});
const loadMs=Date.now()-start;
const representation=embed.model.sessions.model.outputNames.join(',');
const encode=async s=>(await embed(model.startsWith('multilingual')?'query: '+s:s,{pooling:'mean',normalize:true})).data;
const refs=[];
for(const [label,...examples] of training)for(const text of examples)refs.push([label,await encode(text)]);
const examples=(await import('./phase81-frozen.mjs')).default.filter((_,i)=>i%10===0);
const hits=[0,0,0,0],times=[],cpu=process.cpuUsage();
for(const [lang,q,intent] of examples){
 const t=performance.now(),v=await encode(q);
 let top=-Infinity,answer;
 for(const [label,x] of refs){let score=0;for(let i=0;i<x.length;i++)score+=x[i]*v[i];if(score>top){top=score;answer=label}}
 if(answer===intent)hits[lang]++;
 times.push(performance.now()-t);
}
const used=process.cpuUsage(cpu);
times.sort((a,b)=>a-b);
const result={model,representation,hits,correct:hits.reduce((a,b)=>a+b),total:100,medianMs:times[50],p95Ms:times[94],loadMs,cpuMs:(used.user+used.system)/1000,peakKB:process.resourceUsage().maxRSS};
console.log(result);
writeFileSync('test-results/phase81/'+model+'.json',JSON.stringify(result,null,2)+'\n');
await embed.dispose();
