import fs from 'node:fs'
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {generate} from './corpus.mjs'
import {routed} from './route-v5.mjs'
import {fresh} from './panel-v5.mjs'
import {features,retrieve} from './retrieval.mjs'
import {assistant} from './intelligence.mjs'
import {interpret} from './integration/domain.mjs'
import {consensus} from './integration/language.mjs'
import {speechReview} from './decision.mjs'
const read=f=>JSON.parse(fs.readFileSync(f+'.json'))
const result=f=>read('results/'+f)
const inputs=generate().filter(r=>!r.previous)
const train=inputs.filter(r=>r.split==='train')
const base={weight:0,freq:{},rows:train.map(r=>[r.intent,features(r.text,0,{})])}
const model=read('private/language/model-v1'),candidate=assistant()
const predictor=await routed(result('1798175918300-model'))
const panels={}
try{
 for(const [name,rows] of Object.entries({synthetic40:inputs.filter(r=>r.split==='test'),regression160:fresh,exposed16:result('commercial-cases').cases})){
 const cases=[]
 for(const row of rows){
  const {text,intent}=row
  const {label,e5}=await predictor.analyze(text)
  const c=candidate(text,label)
  assert.equal(c.execute,false)
  cases.push({text,intent,language:row.cohort||row.language||'unclassified',e5,hybrid:label,candidate:c.intent,character:retrieve(text,base).label,dictionary:retrieve(text,model).label})
 }
 const count=(rows,k)=>rows.filter(x=>x[k]===x.intent).length
 const summary=rows=>Object.fromEntries(['hybrid','candidate','e5','character','dictionary'].map(k=>[k,count(rows,k)]))
 const byLanguage=Object.fromEntries([...new Set(cases.map(r=>r.language))].map(l=>[l,summary(cases.filter(r=>r.language===l))]))
 panels[name]={scores:summary(cases),byLanguage,changes:cases.filter(x=>x.hybrid!==x.candidate),...(name==='synthetic40'?{lexicalChanges:cases.filter(x=>x.character!==x.dictionary),abstentions:['character','dictionary'].map(k=>cases.filter(x=>!x[k]).length)}:{})}
 console.log(name,panels[name].scores,JSON.stringify(Object.fromEntries(Object.entries(byLanguage).map(([k,v])=>[k,[v.hybrid,v.candidate]]))))
 }
}finally{await predictor.close()}
const k=result('voice-v4').koyal.rows,s=result('voice-v5').small.rows
const speech=k.map((r,i)=>{
 assert.equal(r.text,s[i].text)
 const rows=[{model:'koyal',text:r.heard},{model:'small',text:s[i].heard}]
 const d=speechReview(rows,[r.fields.name])
 return d.decision==='review'?d:consensus(rows)
})
const payments=result('domain-cases').filter(x=>x.intent==='payment')
const entityHits=payments.filter(r=>same(candidate(r.text,null).entities,r.entities)).length
const context={previous:interpret('Banu paid 900 cash')}
assert.equal(candidate('actually 850',null,context).entities.amount,850)
assert.equal(candidate('Ravi paid 500 or 5000 cash',null).intent,'clarify')
assert.equal(candidate('Sita cash kaadu upi',null).intent,'payment.correct')
const data={panels,entityHits,payments:payments.length,speech,independent:null,promoted:false}
fs.writeFileSync('results/intelligence.json',JSON.stringify(data,null,2)+'\n')
console.log(entityHits,payments.length,speech.map(x=>x.decision))
