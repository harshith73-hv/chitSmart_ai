import fs from 'node:fs'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {interpret} from './integration/domain.mjs'
import {rejected,tasks} from './integration/test.mjs'
import panel from './domain-panel.mjs'
const read=p=>JSON.parse(fs.readFileSync(p+'.json'))
const save=(p,data)=>fs.writeFileSync('results/'+p+'.json',JSON.stringify(data,null,2)+'\n')
const registry=read('commands')
const matrix=registry.map(({id,implementation,text,checks,operation,confirmation})=>{
 let status='Unsupported'
 if(implementation==='supported'&&checks)status='Fully executable'
 else if(implementation==='partial'&&checks){
  status=/^contact\.(phone|whatsapp|email|sms)$|^router\.(targeted_reminders|payment_preview)$/.test(id)?'Preview only':'Partially executable'
 }
 return {id,status,operation,confirmation,checks,text,implementation}
})
assert.equal(new Set(matrix.map(r=>r.id)).size,122)
save('capabilities',matrix)
const coverage={}
for(const r of matrix)coverage[r.status]=(coverage[r.status]||0)+1
const start=performance.now(),cpu=process.cpuUsage()
const cases=panel.map(([language,text,intent,entities,clarify])=>{
 const result=interpret(text)
 return {language,text,intent,entities,clarify,result,intentOK:result.intent===intent,entitiesOK:isDeepStrictEqual(entities,result.entities),clarificationOK:(result.action==='clarify')===clarify}
})
const repeats=5000
for(let i=1;i<repeats;i++)for(const [,text] of panel)interpret(text)
const elapsed=performance.now()-start,usage=process.cpuUsage(cpu)
function metrics(rows){
 const count=k=>rows.filter(r=>r[k]).length
 return {total:rows.length,intent:count('intentOK'),entities:count('entitiesOK'),clarification:count('clarificationOK'),joint:rows.filter(r=>r.intentOK&&r.entitiesOK&&r.clarificationOK).length}
}
save('domain-cases',cases)
const language=Object.fromEntries([...new Set(cases.map(r=>r.language))].map(l=>[l,metrics(cases.filter(r=>r.language===l))]))
const safety=read('results/commercial').safety
const checks=Object.values(safety).reduce((a,b)=>a+b)
assert.equal(checks,2808)
assert.equal(safety.unsafeObserved,0)
const pilot=read('results/pilot'),spelling=read('results/spelling')
assert.equal(pilot.all.samples,100)
assert.equal(new Set(pilot.hashes).size,100)
const report={release:'Blocked',misses:cases.filter(r=>!r.intentOK||!r.entitiesOK).map(r=>r.text),coverage,domain:metrics(cases),language,tasks,checks,rejected,unsafeObserved:safety.unsafeObserved,repeats,meanMs:elapsed/cases.length/repeats,cpuMs:(usage.user+usage.system)/1000,peakMB:process.resourceUsage().maxRSS/1024,
 spellingImproved:spelling.test.top1>1205&&spelling.names.top1>279,humanFinancial:null,microphone:null}
console.log(report)
save('readiness',report)
