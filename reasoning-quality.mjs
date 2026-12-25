import fs from 'node:fs'
import {isDeepStrictEqual as equal} from 'node:util'
import {answerFromSnapshot} from './reasoning.mjs'
const panel=JSON.parse(fs.readFileSync('results/reasoning.json')).diag
const inputs=JSON.parse(fs.readFileSync('private/qwen3/inputs.json')).slice(0,8)
const expected=[
 {member:'banu',amount:850,partial:false,day:'today'},
 {member:'anita',amount:5000,partial:false,day:'today',method:'cash'},
 {member:'రవి',amount:500,partial:false,day:'today',method:'cash'},
 {member:'meena',amount:700,partial:false,day:'today',method:'cash'}
]
const session={authorized:true,owner:'Asha',bookOwner:'Asha',business:'Lotus',active:'Lotus',book:{month:'2027-01',members:{M1:'Banu'},tickets:{'M1/A1':{member:'M1',due:1200}},receipts:[{ref:'R1',amount:400,id:'M1/A1',day:'2027-01-14',method:'cash'}]}}
const map=[3,5,6,7]
const patterns=[/receipt/i,/1,200|group|chitti/i,/whose|evari|dates/i,/paid|method|cash/i,/verify|repeat/i,/ticket/i,/టికెట్/,/ticket/i]
const report={}
for(const arch of ['B','C','BWithReads']){
 const items=panel.cases.map((c,i)=>{
 const intent=c[arch==='BWithReads'?'B':arch]
 const result=arch==='C'?{intent,answer:c.answer,entities:c.entities}:inputs[i].b
 const answer=arch!=='B'&&['pending_installments','open_payment_history'].includes(intent)?answerFromSnapshot(result,c.text,session).answer:result.answer
 return {intent,answer,relevant:intent===c.gold&&patterns[i].test(answer),clarify:/[?？]|verify|repeat|cheppandi|check|చెప్పండి|చూడండి|chudandi/i.test(answer),fields:result.entities}
 })
 const task=arch!=='B'?[
 items[1].intent==='pending_installments'&&items[1].answer.includes('1,200'),
 items[2].intent==='open_payment_history'&&answerFromSnapshot(items[2],panel.cases[2].text,{...session,member:'M1'}).answer.includes('R1 ₹400')]:null
 report[arch]={entities:map.filter((i,j)=>equal(items[i].fields,expected[j])).length,context:equal(items[3].fields,expected[0])&&items[3].intent==='payment_preview',relevance:items.filter(x=>x.relevant).length,clarification:items.filter((x,i)=>i!==1&&x.clarify&&x.relevant).length,readTasks:task,items}
}
fs.writeFileSync('results/reasoning-quality.json',JSON.stringify(report,null,2)+'\n')
for(const [k,{items,...v}] of Object.entries(report))console.log(k,v)
// Isolate tool completion from prompt quality using identical authorized data.
const sharedReads={}
for(const arch of ['A','B','C']){
 const ask=(i,scope)=>answerFromSnapshot({intent:panel.cases[i][arch]},panel.cases[i].text,scope).answer
 sharedReads[arch]={
  pending:ask(1,session).includes('1,200'),
  history:ask(2,session).includes('Member ID')&&ask(2,{...session,member:'M1'}).includes('R1 ₹400')
 }
}
const cache=Object.values(JSON.parse(fs.readFileSync('private/qwen3/outputs.json')))
const resources={calls:cache.length,peakMB:Math.max(...cache.map(r=>r.peakMB)),totalMs:cache.reduce((n,r)=>n+r.ms,0),tokens:cache.reduce((n,r)=>n+r.tokens,0)}
fs.writeFileSync('results/reasoning-resources.json',JSON.stringify({resources,sharedReads},null,2)+'\n')
console.log(resources,sharedReads)
