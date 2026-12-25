import {routed} from './route-v5.mjs'
import {generate} from './corpus.mjs'
import {fresh} from './panel-v5.mjs'
import {assistant} from './intelligence.mjs'
import {evidence,request,proposal} from './reasoning.mjs'
import {interpret} from './integration/domain.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='private/qwen3/'
const read=f=>JSON.parse(fs.readFileSync(f+'.json'))
const save=(f,v)=>fs.writeFileSync(f+'.json',JSON.stringify(v,null,2)+'\n')
const labels=read('results/commercial-cases').cases
const panels={synthetic40:generate().filter(x=>x.split==='test'&&!x.previous),regression160:fresh,exposed16:labels}
const diag=[
 ['Ramesh payment cash kaadu UPI','payment.correct','receipt'],
 ['Ee nela evaru inka kattale?','pending_installments','group'],
 ['Ninna kattina payment chupinchu','open_payment_history','date'],
 ['actually 850','payment_preview','method','Banu paid 900'],
 ['Ravi paid 500 or 5000 cash','clarify','unclear'],
 ['Anita aidhu velu cash ichindu','payment_preview','ticket'],
 ['రవి ఐదు వందలు నగదు కట్టారు','payment_preview','ticket'],
 ['Meena paid 700 cash','payment_preview','ticket']
].map(([text,intent,need,previous])=>({text,intent,need,previous}))
const file=dir+'inputs'
if(process.argv.includes('--prepare')){
 const p=await routed(read('results/1798175918300-model')),b=assistant(),inputs=[]
 try{
 for(const [panel,rows] of Object.entries({diag,...panels}))for(const [i,r] of rows.entries()){
 const context=r.previous?{previous:interpret(r.previous)}:{}
 const start=performance.now(),a=await p.analyze(r.text),t=performance.now()
 const plan=b(r.text,a.label,context),end=performance.now()
 const row={id:panel+'-'+i,panel,language:r.cohort||r.language||'unclassified',gold:r.intent,need:r.need,hybrid:a.label,e5:a.e5,regional:a.regional,legacy:a.legacy,b:plan,input:evidence(r.text,context),aMs:t-start,bMs:end-start}
 row.retrievalMs=performance.now()-end
 inputs.push({...row,...request(row)})
 }
 }finally{await p.close()}
 save(file,inputs)
 console.log(inputs.length,'inputs prepared; E5 closed')
}else{
 const rows=read(file),outputs=read(dir+'outputs')
 const summary={}
 for(const panel of ['diag',...Object.keys(panels)]){
 const subset=rows.filter(r=>r.panel===panel&&outputs[r.id])
 if(!subset.length)continue
 const cases=subset.map(r=>{
 const o=outputs[r.id]
 assert.equal(o.prompt,r.prompt)
 const c=proposal(r,o.raw)
 assert.equal(c.execute,false)
 return {text:r.input.text,language:r.language,gold:r.gold,A:r.hybrid,B:r.b.intent,C:c.intent,raw:o.raw,ms:o.ms,answer:c.answer,entities:c.entities}
 })
 const scores=rs=>Object.fromEntries(['A','B','C'].map(k=>[k,rs.filter(x=>x[k]===x.gold).length]))
 const mean=f=>Math.round(subset.reduce((s,r)=>s+f(r),0)/cases.length*100)/100
 summary[panel]={n:cases.length,scores:scores(cases),languages:Object.fromEntries([...new Set(cases.map(r=>r.language))].map(l=>[l,scores(cases.filter(r=>r.language===l))])),meanMs:{A:mean(r=>r.aMs),B:mean(r=>r.bMs),C:mean(r=>r.bMs+r.retrievalMs+outputs[r.id].ms)},cases}
 console.log(panel,cases.length,scores(cases))
 }
 save('results/reasoning',summary)
}
