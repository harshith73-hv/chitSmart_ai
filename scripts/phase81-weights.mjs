// Scores only cached fictional transcripts. Human speech is aggregated from distances.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const read=file=>JSON.parse(readFileSync(file));
const samples=read('.phase81-tools/matched/samples.json');
const server=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
try{
 const {parseDeterministicIntent:parse}=await server.ssrLoadModule('/src/features/ai-assistant/deterministicRouter.ts');
 const {periodFor,normalize}=await server.ssrLoadModule('/src/features/ai-assistant/language.ts');
 const period=q=>periodFor(normalize(q),'2026-12-24');
 function metrics(rows){
   const sum=key=>rows.reduce((s,r)=>s+r[key],0);
   const times=rows.map(r=>r.ms).sort((a,b)=>a-b);
   const pct=p=>times[Math.ceil(p*times.length)-1];
   const out={n:rows.length,wer:sum('we')/sum('words'),cer:sum('ce')/sum('chars'),
     exact:sum('exact'),meanMs:sum('ms')/rows.length,p50Ms:pct(.5),p95Ms:pct(.95)};
   if(rows.every(r=>r.cohort==='human'))return out;
   Object.assign(out,{repeatedRuns:0,intent:0,blank:0,dates:0,dateHits:0,payments:0,name:0,amount:0,method:0,complete:0,incompleteDrafts:0,unexpectedDrafts:0});
   for(const r of rows){
     const {expected}=samples[r.i];
     const q=r.heard.trim(),{intent,draft}=parse(q);
     if(intent===expected)out.intent++;
     if(!q)out.blank++;
     // Diagnostic only. Four adjacent repeats of a short sequence.
     if(/(.{2,16})\1{3,}/u.test(q))out.repeatedRuns++;
     const j=Math.floor(r.i/3);
     if([0,4,8].includes(j)){
       out.dates++;
       if(JSON.stringify(period(q))===JSON.stringify(period(['today','last month','yesterday'][j/4])))out.dateHits++;
     }
     if(j===5||j===6){
       out.payments++;
       const name=(j===5?['రమేష్','ramesh']:['సురేష్','suresh']).includes(draft?.name);
       const amount=draft?.paise===(j===5?500000:50000),method=draft?.mode===(j===5?'cash':'upi');
       if(name)out.name++;if(amount)out.amount++;if(method)out.method++;
       if(name&&amount&&method&&intent===expected)out.complete++;else if(draft)out.incompleteDrafts++;
     }else if(draft)out.unexpectedDrafts++;
   }
   return out;
 }
 const output={humanTranscriptsStored:false,protocol:'Existing matched set. Three threads, fixed locale, temperature zero, no fallback, single segment, max 64 tokens. No live tools.',models:{}};
 const pilot=process.argv.includes('--partial');
 for(const label of (pilot?['base.en','tiny']:['base.en','tiny','small'])){
   const {model,bytes,sha256,loadMs,peakBytes,rows}=read('.phase81-tools/pilot-'+label+'.json');
   assert.equal(model,label);
   assert.deepEqual(rows.map(r=>r.i),samples.flatMap((s,i)=>label==='base.en'&&s.cohort!=='en'?[]:[i]));
   for(const row of rows){
     assert.equal(row.cohort,samples[row.i].cohort);
     assert.equal(row.language,row.cohort==='en'?'en':'te');
     assert(row.ms>0&&row.chars>0&&row.words>0);
     if(row.cohort==='human')assert(!('heard' in row));
   }
   const synthetic=rows.filter(r=>r.cohort!=='human');
   const byLanguage=Object.fromEntries([...new Set(synthetic.map(x=>x.cohort))].map(c=>[c,metrics(synthetic.filter(r=>r.cohort===c))]));
   const human=rows.filter(r=>r.cohort==='human');
   output.models[label]={bytes,sha256,loadMs,peakBytes,synthetic:metrics(synthetic),byLanguage,prerecorded:human.length?metrics(human):null};
   console.log(label,output.models[label].synthetic);
 }
 if(!pilot){
   const base=read('.phase81-tools/pilot-base.en.json').rows;
   const small=read('.phase81-tools/pilot-small.json').rows;
   // Use English-only Base's outputs on English only. Mixed/other clips never
   // reuse a forced decode to simulate automatic detection.
   output.explicit=metrics(small.filter(x=>x.cohort!=='human').map(r=>r.cohort==='en'?base.find(x=>x.i===r.i):r));
   const koyal=read('test-results/phase81/koyal.json').rows;
   assert.deepEqual(koyal.map(x=>x.i),small.map(x=>x.i));
   const detected=read('test-results/phase81/ct2.json').rows.filter(r=>r.mode==='auto');
   const extra=read('.phase81-tools/pilot-routed-en.json');
   assert.equal(extra.sha256,output.models['base.en'].sha256);
   const routed=extra.rows;
   assert.deepEqual(routed.map(x=>x.i),detected.filter(x=>x.language==='en'&&x.cohort!=='en').map(x=>x.i));
   assert.equal(detected.length,30);
   const predictions=detected.map(x=>{
     const r=x.language==='en'?[...base,...routed].find(b=>b.i===x.i):koyal[x.i];
     assert.equal(r.i,x.i);
     return {...r,ms:r.ms+x.ms};
   });
   output.autoSpecialists=metrics(predictions);
   output.koyalMatched=metrics(koyal.filter(r=>r.cohort!=='human'));
   output.explicitSpecialists=metrics(koyal.filter(x=>x.cohort!=='human').map(r=>r.cohort==='en'?base.find(x=>x.i===r.i):r));
   writeFileSync('test-results/phase81/weights-review.json',JSON.stringify(output,null,2)+'\n');
 }
}finally{await server.close()}
