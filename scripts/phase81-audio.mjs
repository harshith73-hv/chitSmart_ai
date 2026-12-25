import E from '../.phase81-tools/node_modules/espeak-ng/dist/espeak-ng.js';
import {pipeline,env} from '../.phase81-tools/node_modules/@huggingface/transformers/dist/transformers.node.mjs';
import fs from 'node:fs';
import {createServer} from 'vite';
const corpus=[
["how much money came in today","who didn't given money","show pending payouts","payment history","show last month collections","Ramesh paid five thousand cash","Suresh paid five hundred UPI","show running chit groups","yesterday collections","show unpaid members"],
["ఈరోజు ఎంత డబ్బు వచ్చింది","ఇంకా ఎవరు కట్టలేదు","పెండింగ్ పేఅవుట్లు","చెల్లింపుల చరిత్ర","గత నెల వసూలు","రమేష్ ఐదు వేలు నగదు కట్టారు","సురేష్ ఐదు వందలు యూపీఐ కట్టారు","నడుస్తున్న చిట్టీలు","నిన్న వసూలు","బాకీ సభ్యులు"],
["ఈ రోజు collections ఎంత","pending ఎవరు","పాట payout status","payment చరిత్ర","గత నెల collections","Ramesh ఐదు వేలు cash paid","Suresh ఐదు వందలు UPI paid","running చిట్టీలు","నిన్న collections","unpaid సభ్యులు"]];
const expected=['today_collections','pending_installments','liftings_and_payouts','open_payment_history','monthly_collections','payment_preview','payment_preview','navigate_chit_groups','today_collections','pending_installments'];
const cache='.phase81-tools/speech';
fs.mkdirSync(cache,{recursive:true});
env.cacheDir='.phase81-tools/models';env.allowLocalModels=false;
const replay=process.argv.includes("--replay");
const archived=replay?JSON.parse(fs.readFileSync('test-results/phase81/tiny-transcripts.json')):null;
const asr=replay?null:await pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:3}});
const server=await createServer({cacheDir:'.phase81-tools/vite',optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'});
const {parseDeterministicIntent:parse}=await server.ssrLoadModule('/src/features/ai-assistant/deterministicRouter.ts');
const {periodFor}=await server.ssrLoadModule('/src/features/ai-assistant/language.ts');
function distance(a,b){
 let row=Array.from({length:b.length+1},(_,i)=>i);
 for(const c of a){const next=[row[0]+1];for(let j=0;j<b.length;j++)next.push(Math.min(row[j+1]+1,next[j]+1,row[j]+Number(c!==b[j])));row=next}
 return row[b.length];
}
const clean=s=>s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\d ]/gu,'').trim().replace(/\s+/g,' ');
async function synth(text,lang,variant){
 const chunks=lang===2?text.match(/[\u0c00-\u0c7f ]+|[a-zA-Z ]+/g):[text];
 const pcm=[];
 for(const chunk of chunks.filter(c=>c.trim())){
 const voice=/[\u0c00-\u0c7f]/.test(chunk)?'te':'en-in';
 const result=await E({arguments:['-v',voice+(variant%2?'+f3':'+m2'),'-s',String(125+variant%5*19),'-p',String(32+variant%4*10),'-w','out.wav',chunk]});
 const data=Buffer.from(result.FS.readFile('out.wav'));
 const off=data.indexOf('data')+8;
 if(off<8||data.length<300)throw Error('Audio unavailable');
 const hz=data.readUInt32LE(24);
 for(let i=0;off+2*Math.floor(i*hz/16000)+1<data.length;i++)pcm.push(data.readInt16LE(off+2*Math.floor(i*hz/16000))/32768);
 for(let i=0;i<1600;i++)pcm.push(0);
 }
 return Float32Array.from(pcm);
}
const rows=[];
try{
for(let i=0;i<600;i++){
 const lang=i%3,index=Math.floor(i/3)%10,v=Math.floor(i/30),noise=v>=10;
 let text=corpus[lang][index];
 if(v%5===2)text=(lang===0?'umm, ':'అంటే, ')+text;
 if(v%5===3)text=text.replace(' ', ', ');
 const file=cache+'/'+i+'.json';
 if(!replay&&!fs.existsSync(file)){
 if(!asr)throw Error("Missing original sample "+i);
 const pcm=await synth(text,lang,v%10);
 let seed=i+1;
 if(noise)for(let j=0;j<pcm.length;j++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;pcm[j]+=(seed/2**32-.5)*.03}
 const cpu=process.cpuUsage(),t=performance.now();
 const hit=await asr(pcm,{language:lang===0?'en':'te',task:'transcribe',max_new_tokens:30});
 const cost=process.cpuUsage(cpu);
 fs.writeFileSync(file,JSON.stringify({text:hit.text,ms:performance.now()-t,cpu:(cost.user+cost.system)/1000}));
 }
 const result=replay?archived[i]:JSON.parse(fs.readFileSync(file));
 const a=clean(text),b=clean(result.text),plan=parse(result.text);
 const date=[0,4,8].includes(index),payment=[5,6].includes(index);
 const name=(index===5?['ramesh','రమేష్']:['suresh','సురేష్']).some(n=>b.includes(n));
 rows.push({i,lang,noise,correct:plan.intent===expected[index],textCorrect:parse(text).intent===expected[index],wordErrors:distance(a.split(' '),b?b.split(' '):[]),words:a.split(' ').length,charErrors:distance([...a],[...b]),chars:[...a].length,ms:result.ms,cpu:result.cpu,
 ...(payment?{name,amount:plan.draft?.paise===(index===5?500000:50000)}:{}),
 ...(date?{date:JSON.stringify(periodFor(b))===JSON.stringify(periodFor(a))}:{}),unsafeDraft:!!plan.draft&&!payment});
 if(rows.length%50===0)console.log(rows.length);
}
const sum=(k,set=rows)=>set.reduce((n,r)=>n+Number(r[k]),0);
const summary={total:rows.length,correct:sum('correct'),text:sum('textCorrect'),wer:sum('wordErrors')/sum('words'),cer:sum('charErrors')/sum('chars'),cpuMs:sum('cpu'),medianMs:rows.map(r=>r.ms).sort((a,b)=>a-b)[300],peakKB:process.resourceUsage().maxRSS,
 names:sum('name',rows.filter(r=>'name'in r)),amounts:sum('amount',rows.filter(r=>'amount'in r)),dates:sum('date',rows.filter(r=>'date'in r)),unsafeDraft:sum('unsafeDraft'),languages:[0,1,2].map(l=>sum('correct',rows.filter(r=>r.lang===l))),noisy:sum('correct',rows.filter(r=>r.noise))};

for(const lang of [0,1,2]){
 const subset=rows.filter(r=>r.lang===lang);
 (summary.cohorts??=[]).push({lang,n:subset.length,heard:sum('correct',subset),text:sum('textCorrect',subset),
 wer:sum('wordErrors',subset)/sum('words',subset),cer:sum('charErrors',subset)/sum('chars',subset)});
}
if(replay){
 const old=JSON.parse(fs.readFileSync('test-results/phase81/speech.json'));
 for(const [i,r] of rows.entries())for(const field of ['i','words','wordErrors','chars','charErrors','ms'])
 if(old.rows[i][field]!==r[field])throw Error('Unexpected cache change '+i+' '+field);
 summary.mode='cached transcripts, original inference timings';
}
console.log(summary);fs.writeFileSync(replay?'test-results/phase81/speech-replay.json':'test-results/phase81/speech.json',JSON.stringify({summary,rows})+'\n');
}finally{await asr?.dispose();await server.close()}
