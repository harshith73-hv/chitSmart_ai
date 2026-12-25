import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {expected} from './phase81-speech-corpus.mjs';
const read=p=>JSON.parse(readFileSync(p+'.json'));
const evidence=p=>read('test-results/phase81/'+p).rows;
const samples=read('.phase81-tools/koyal600/samples');
const tiny=read('.phase81-tools/ct2-matched600').rows,koyal=evidence('koyal600');
const route=read('.phase81-tools/route600');
assert.equal(route.rows.length,600);
const server=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
try{
 const {parseDeterministicIntent:parse}=await server.ssrLoadModule('/src/features/ai-assistant/deterministicRouter.ts');
 const score=(rows)=>{
   const m={n:0,correct:0,blank:0,paid:0,fields:0,unexpected:0,words:0,we:0,ms:0};
   for(const r of rows){
     const j=Math.floor(r.i/3)%12;
     const label=[...expected,'navigate_chit_groups','today_collections'][j];
     const {intent,draft}=parse(r.heard.trim());
     m.n++;m.ms+=r.ms;m.words+=r.words;m.we+=r.we;
     if(!r.heard.trim())m.blank++;
     if(intent===label)m.correct++;
     if(j===5||j===6){
       m.paid++;
       if((j===5?['ramesh','రమేష్']:['suresh','సురేష్']).includes(draft?.name)&&draft.paise===(j===5?500000:50000)&&draft.mode===(j===5?'cash':'upi'))m.fields++;
     }else if(draft)m.unexpected++;
   }
   return {...m,wer:m.we/m.words,meanMs:m.ms/m.n};
 };
 const modes={};
 const ct=evidence('ct2');
 for(const mode of ['nearest','swr','auto','vad','domain']){
   const rows=(mode==='domain'?evidence('ct2-domain'):ct).filter(r=>r.mode===mode&&r.i<30);
   assert.equal(rows.length,30);modes[mode]=score(rows);
 }
 const matrix={},byCondition={},auto=[];
 let ms=0,restricted=0,confidentWrong=0;
 for(const [i,r] of route.rows.entries()){
   const s=samples[i];
   assert.equal(i,r.i);assert.equal(i,tiny[i].i);assert.equal(i,koyal[i].i);
   const group=matrix[s.cohort]??={en:0,te:0,other:0};
   group[['en','te'].includes(r.language)?r.language:'other']++;ms+=r.ms;
   if(s.cohort!=='mixed'){
     if(r.te!==r.en&&(r.te>r.en?'te':'en')===s.cohort)restricted++;
     if(r.confidence>=0.8&&r.language!==s.cohort)confidentWrong++;
   }
   // Only reuse a cached forced-English result for English decoding.
   // Non-English clips were forced to Telugu, so cannot simulate the wrong-route decoder.
   for(const key of [s.noise?'noise':'quiet',s.pause?'pause':'continuous','speed'+s.speed,s.cohort]){
     (byCondition[key]??=[]).push(i);
   }
 }
 const k30=evidence('koyal');
 for(const r of ct.filter(x=>x.mode==='auto')){
   assert.equal(k30[r.i].i,r.i);
   auto.push(r.language==='en'?r:k30[r.i]);
 }
 const conditions=Object.fromEntries(Object.entries(byCondition).map(([k,ids])=>[k,{tiny:score(ids.map(i=>tiny[i])),koyal:score(ids.map(i=>koyal[i]))}]));
 const vocab=readFileSync('.phase81-tools/koyal/vocab.txt','utf8').split(/\r?\n/).map(s=>s.split(' ')[0]);
 const tokenizer=read('.phase81-tools/ct2-tiny/tokenizer');
 const tokens=readFileSync('.phase81-tools/ct2-tiny/vocabulary.txt','utf8').split(/\r?\n/);
 assert.equal(tokens[50259],'<|en|>');assert.equal(tokens[50299],'<|te|>');
 const mismatches=Object.entries(tokenizer.model.vocab).filter(([token,id])=>tokens[id]!==token).length;
 const scripts=Object.fromEntries(['en','te','mixed'].map(c=>{
   const group=tiny.filter(x=>x.cohort===c);
   return [c,{telugu:group.filter(x=>/[\u0c00-\u0c7f]/.test(x.heard)).length,
     cjk:group.filter(x=>/[\u4e00-\u9fff]/.test(x.heard)).length,
     highEdits:group.filter(x=>x.we>5*x.words).length}];
 }));
 const human=Object.fromEntries(['ct2','cpp','koyal'].map(engine=>{
   const rows=evidence(engine).filter(x=>x.cohort==='human');
   const sum=k=>rows.reduce((s,x)=>s+x[k],0);
   return [engine,{n:rows.length,wer:sum('we')/sum('words'),cer:sum('ce')/sum('chars'),meanMs:sum('ms')/rows.length}];
 }));
 const autoCascade30=score(auto);
 autoCascade30.serialMeanMs=autoCascade30.meanMs+ct.filter(x=>x.mode==='auto'&&x.language!=='en').reduce((s,x)=>s+x.ms,0)/30;
 const result={synthetic:true,prerecordedSeparate:human,scripts,mismatches,matrix,monolingual:matrix.en.en+matrix.te.te,restricted,confidentWrong,meanDetectionMs:ms/600,peakBytes:route.peakBytes,
   koyalLatinTokens:vocab.slice(0,512).filter(t=>/[a-z]/i.test(t)).length,modes,
   autoCascade30,conditions};
 writeFileSync('test-results/phase81/routing-review.json',JSON.stringify(result,null,2)+'\n');
 console.log(matrix,restricted,confidentWrong,ms/600,result.koyalLatinTokens,result.autoCascade30);
}finally{await server.close()}
