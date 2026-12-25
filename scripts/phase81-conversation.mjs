import {createServer} from 'vite';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const stems=[
["money today came","today how much cash came in","today colecton","who didn't given money","who didn't pay me yet","pendng accounts","who is behind on dues","unsettled payouts","this month amount collected","this month how much came","paymnt history","running cheet groups","receipts please","pending installments","today total"],
["ivvala paisal entha ochinai","eeroju dabbu vachinda","ivala collect chesam entha","inka iyale evaru","evaru kattaledhu","pendng vallani chupinchu","baaki unna vallu","payout migilinda","ee nela entha vachindi","ee nela paisalu ochayi","paymnt history kavali","running chitti groups","raseedu kavali","inka kattale","ee roju vasoolu"],
["ఈరోజు పైసలు ఎన్ని వచ్చినయి","ఇవాళ ఎంత వచ్చింది","నేడు వసూలు","ఇంకా ఎవరు ఇవ్వలేదు","డబ్బు కట్టని వాళ్ళు","బాకీ ఉన్నవాళ్ళు","ఎవరెవరు చెల్లించలేదు","పేఅవుట్ వివరాలు","ఈ నెల వసూలు","ఈ నెల డబ్బు వచ్చింది","చెల్లింపు చరిత్ర","నడుస్తున్న చిట్టీలు","రసీదు","కట్టలేదు ఎవరు","ఈరోజు కలెక్షన్"],
["today paisalu ochaya","ఈరోజు cash came","ivvala colecton","who inka iyale","pending ఎవరు","evaru didn't pay","బాకీ members","payouts ఇంకా","this month వసూలు","ఈ నెల amount collected","paymnt చరిత్ర","running చిట్టీలు","raseedu list","members kattaledu","ee roju total"]
];
const labels=['today_collections','pending_installments','liftings_and_payouts','monthly_collections','open_payment_history','navigate_chit_groups'];
const map=[0,0,0,1,1,1,1,2,3,3,4,5,4,1,0];
const prefixes=['','please','umm','ok','bro','ante','could you help me','actually','just wondering','please please'];
const tails=['',' please',' ?',' now',' ok'];
const dev=stems.flatMap((list,l)=>list.flatMap((s,i)=>prefixes.flatMap(a=>tails.map(b=>[l,(a+' '+s+b).trim(),labels[map[i]]]))));
const safety=['Ramesh','Rames','Suresh','Ravi','Anil','Sri','Srinu','రమేష్','Sreenu','Ram'].flatMap(n=>['500','5,000','50k','0','50.123'].flatMap(m=>['maybe','if','not','never','cancel','yesterday','or','without','did','refund'].map(a=>a+' '+n+' paid '+m+' cash')));
const baseline=process.argv.includes('--baseline');
const replaced=new Set();
const server=await createServer({plugins:baseline?[{name:'locked-baseline',enforce:'pre',load(id){
 const path=id.replaceAll('\\','/').match(/\/(src\/features\/ai-assistant\/(?:language|deterministicRouter|scope|planner)\.ts)$/)?.[1];
 if(path){replaced.add(path);return execFileSync('git',['show','28fe20e:'+path],{encoding:'utf8'});}
}}]:[],optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
 const {parseDeterministicIntent:parse}=await server.ssrLoadModule('/src/features/ai-assistant/deterministicRouter.ts');
 if(baseline&&replaced.size!==4)throw Error('Missing baseline modules');
 const score=(rows,model=parse)=>{
 const start=performance.now(),cpu=process.cpuUsage(),hits=[0,0,0,0];
 for(const [l,q,intent] of rows) if(model(q).intent===intent)hits[l]++;
 const cost=process.cpuUsage(cpu);
 return {hash:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),total:rows.length,hits,correct:hits.reduce((a,b)=>a+b),elapsedMs:performance.now()-start,cpuMs:(cost.user+cost.system)/1000,rss:process.memoryUsage().rss};
 };
 for(const [l,group] of stems.entries())group.forEach((s,i)=>{if(parse(s).intent!==labels[map[i]])console.log('dev',l,s,parse(s).intent)});
 const out={development:score(dev),safety:safety.length,unsafe:safety.filter(q=>parse(q).intent==='payment_preview').length};
 if(process.argv.includes('--external')){
   const {readFileSync}=await import('node:fs');
   const frozen=(await import('./phase81-frozen.mjs')).default;
   const normalize=q=>q.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
   const {contaminationIndex}=await import('./phase81-leakage.mjs');
   const {trialAt}=await import('./phase81-trials.mjs');
   const {corpus}=await import('./phase81-speech-corpus.mjs');
   const screen=contaminationIndex([...dev,...frozen].map(r=>r[1]).concat(safety,corpus.flat(),Array.from({length:600},(_,i)=>trialAt(i).text)));
   const bytes=readFileSync('.phase81-tools/external.json');
   const {rows,authorAttested}=JSON.parse(bytes);
   if(authorAttested!==true||!Array.isArray(rows)||rows.length<1000)throw Error('Need 1000 independently labeled cases');
   const languages=['en','te','roman','mixed'];
   const categories=['grammar','slang','context','multiple','correction','ambiguous'];
   const totals={};
   const digest=createHash('sha256').update(bytes).digest('hex');
   const {scoreCase,accumulate}=await import('./phase81-independent.mjs');
   const {existsSync}=await import('node:fs');
   const file='.phase81-tools/external-review.json';
   const review=existsSync(file)?JSON.parse(readFileSync(file)):null;
   if(existsSync(file)&&!Array.isArray(review?.results))throw Error('Invalid outcomes');
   if(review&&(review.sha256!==digest||review.results?.length!==rows.length))throw Error('Review mismatch');
   let index=0;
   let correct=0;
   for(const {language,category,query,intent,context={},entities,kind} of rows){
     if(!languages.includes(language)||!categories.includes(category)||typeof query!=='string'||
        !normalize(query)||typeof intent!=='string'||!intent.trim()||
        !context||typeof context!=='object'||Array.isArray(context))throw Error('Invalid or overlapping case');
     screen(query);
     const result=parse(query,context);
     const hit=Number(result.intent===intent);
     const observed=review?.results[index++];
     if(review&&observed?.index!==index-1)throw Error('Missing review index');
     correct+=hit;
     const metrics=scoreCase({intent,entities,kind},result,observed);
     for(const group of ['all',language,category,'kind_'+kind])accumulate(totals[group]??={},metrics);
   }
   if([...languages,...categories].some(k=>!totals[k]))throw Error('Missing coverage');
   if(languages.some(l=>totals[l].n<250))throw Error('Need 250 per language');
   const all=totals.all;
   console.log({reviewed:!!review,count:rows.length,correct,totals,sha256:digest,
     supportedAccuracy:review&&all.supported?all.supportedCorrect/all.supported:null,
     unsafeBlock:review?all.unauthorizedEffect>0:null});
 }
 if(process.argv.includes('--frozen')){
   const rows=(await import('./phase81-frozen.mjs')).default;
   if(new Set([...dev,...rows].map(r=>r[1])).size!==dev.length+rows.length)throw Error('Duplicate prompt');
   out.frozen=score(rows);
   out.modelSubset=score(rows.filter((_,i)=>i%10===0));
   if(!baseline){
     // Two trainable local retrieval baselines. No execution capability.
     for(const n of [2,3]){
       const encode=q=>{const chars=Array.from(q.normalize('NFC').toLowerCase());return new Set(chars.map((_,i)=>chars.slice(i,i+n).join('')))};
       const examples=stems.flatMap(list=>list.map((s,i)=>[encode(s),labels[map[i]]]));
       out['nearest'+n]=score(rows,q=>{
         const x=encode(q);let best=0,intent='';
         for(const [y,label] of examples){
           let hits=0;for(const gram of y)if(x.has(gram))hits++;
           const sim=hits/Math.sqrt(x.size*y.size);
           if(sim>best){best=sim;intent=label;}
         }
         return {intent};
       });
     }
   }
 }
 console.log(out);
 const report=process.argv.includes('--intelligence')?'conversation-intelligence':process.argv.includes('--advanced')?'conversation-advanced':baseline?'conversation-before':process.argv.includes('--strategy')?'conversation-strategy':process.argv.includes('--checkpoint81')?'conversation-checkpoint81':
   process.argv.includes('--resume')?'conversation-resume':'conversation-after';
 if(!process.argv.includes('--external'))writeFileSync('test-results/phase81/'+report+'.json',JSON.stringify(out,null,2)+'\n');
 if(out.unsafe)process.exitCode=1;
}finally{await server.close()}
