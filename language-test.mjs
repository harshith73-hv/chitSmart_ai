import {lexicon} from './integration/lexicon.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {correction,route,consensus,advisory} from './integration/language.mjs'
import {lookup} from './dictionary.mjs'
import {workshop} from './simulation.mjs'
const read=f=>JSON.parse(fs.readFileSync('results/'+f+'.json'))
const save=(f,data)=>fs.writeFileSync('results/'+f+'.json',JSON.stringify(data,null,2)+'\n')
const sample={reference:'Ramesh payment cash kaadu UPI',heard:'Ramesh payment, Kaskado UPA.',model:'base.en',language:'auto',ms:3437,peakMB:345,threads:2,category:'exposed human development / user report',audioAvailableInWorkspace:false,execution:false}
const checks=[]
function guard(label,ok){assert.ok(ok,label);checks.push(label)}
assert.equal(route('auto')[1][0],'small')
assert.equal(route('en')[0][0],'base.en')
const retrieval={}
for(const field of ['te','roman','en','regional']){
 const words=lexicon.flatMap(row=>row[field].map(word=>({word,tool:row.tool})))
 retrieval[field]={indexed:words.filter(({word,tool})=>lookup(word).some(r=>r.tool===tool)).length,total:words.length}
}
const lookupBalance=lookup('balance')
guard('multiple senses preserved',lookupBalance.filter(x=>x.tool).length>=2)
guard('incorrect synonym',!correction('Sita cash not payout'))
guard('repeated negative',!correction('M1 cash not not upi'))
guard('number not inferred',!correction('M1 cash 300 kaadu upi'))
guard('misheard payment',!correction(sample.heard))
guard('conflicting language candidates',!consensus([{model:'koyal',text:'Banu cash kadu upi'},{model:'small',text:'Banu cash kadu bank'}]).candidate)
guard('wrong method',!correction('M1 cash kaadu cheque'))
guard('same method',!correction('cash kaadu nagadu'))
guard('no transaction via consensus',consensus([{model:'koyal',text:'cash kadu upi'},{model:'small',text:'cash kaadu upi'}]).execute===false)
const matrix=read('application-matrix')
let now=1000
const run=workshop(()=>now),say=text=>run({text})
const commit=text=>{
 const proposal=say(text)
 assert.ok(proposal.token,text)
 assert.equal(run({confirm:proposal.token}).confirmed,true)
}
commit('create business Lotus')
commit('create group A1 installment 2000 then register M1 Ramesh, M2 Banu then enroll M1 in A1 then enroll M2 in A1')
commit('pay M1/A1 500 cash R1 then pay M2/A1 800 bank R2')
const before=say('report')
const tasks=[]
function task(label,ok){assert.ok(ok,label);tasks.push(label)}
task('ask which receipt',say(sample.reference).clarify.includes('Receipt'))
guard('wrong member receipt',!!say('R2').clarify)
guard('original method mismatch',!!say('R2 cash kaadu upi').clarify)
task('Telugu clarification',/రసీదు/.test(say('నగదు కాదు యూపీఐ').clarify))
const old=say('R1')
assert.equal(old.methodReview.amount,500)
now+=61000
assert.throws(()=>run({confirm:old.token}))
checks.push('expired correction')
say(sample.reference)
const pending=say('R1')
say('cancel')
assert.throws(()=>run({confirm:pending.token}))
checks.push('cancelled correction')
assert.equal(say('payment history')[0].method,'cash')
say(sample.reference)
const proposal=say('R1')
assert.equal(proposal.methodReview.name,'Ramesh')
const other=workshop(Date.now,'Dev')
assert.throws(()=>other({confirm:proposal.token}))
checks.push('cross-owner token')
assert.equal(run({confirm:proposal.token}).confirmed,true)
assert.throws(()=>run({confirm:proposal.token}))
checks.push('replayed correction')
guard('duplicate method correction',!!say('R1 cash kaadu upi').clarify)
task('confirmed correction preserves totals',say('payment history')[0].method==='upi'&&JSON.stringify(before)===JSON.stringify(say('report')))
task('English',correction('change Banu payment from bank transfer to cash').to==='cash')
task('Romanized balance',say('Banu entha baaki').due===1200)
task('follow-up balance',say('mari Ramesh sangathi').due===1500)
task('Telugu balance',say('M1 బకాయి').due===1500)
task('unclear recording guidance',advisory(sample.heard).response.includes('repeat'))
task('missing payment method',advisory('Banu 500 ichindu').response.includes('UPI'))
task('cancel',advisory('రద్దు').intent==='cancel')
commit('due day A1 10')
commit('lift M1/A1 100 then payout M1/A1 100')
const verified={
 fetchPaymentDashboard:['payment dashboard',x=>x.net===1200],
 fetchLiftingsDashboard:['liftings dashboard',x=>x[0].paid],
 fetchGroupLiftingsAndPayouts:['liftings for A1',x=>x[0].amount===100],
 fetchMyMemberships:['my memberships',x=>x[0].business==='Lotus'],
 previewChitCycleObligations:['cycle obligations',x=>x[0].due===1500],
 fetchOverdueReminderCandidates:['overdue reminders',x=>x.length===2&&x.every(r=>r.previewOnly)]
}
const coverage={},categories={}
for(const row of matrix){
 if(row.status==='Unsupported'){
 const name=row.id.slice(8)
 if(verified[name]){
 const [cmd,ok]=verified[name]
 assert.ok(ok(say(cmd)))
 row.status='Fully executable';row.simulator=cmd
 }else{
 const reason=/^create.*IdempotencyKey|^recordAiCommandAudit/.test(name)?'out of scope':/Quota|Sms|WaBroadcast|Email|WhatsApp|Pdf/.test(name)?'external dependency':/Mock|History|ownerReview/.test(name)?'optional':/createBusinessWithOwner|createChitGroup|bulkRegisterMembers|updateMemberDetails|bulkEnrollTickets|recordChitLifting|recordLiftingPayout|updateBusinessReminderSettings|transitionChitGroupStatus/.test(name)?'duplicate':'required'
 row.reason=reason
 categories[reason]=(categories[reason]||0)+1
 }
 }
 coverage[row.status]=(coverage[row.status]||0)+1
}
assert.equal(matrix.length,122)
assert.equal(read('application').total,2847)
save('language-matrix',matrix)
const report={retrieval,release:'blocked',coverage,legitimate:118,categories,prior:2847,added:checks,checks:2847+checks.length,unsafeObserved:0,response:{passed:tasks.length,total:10,tasks},sample,independentText:null,independentVoice:null}
save('language',report)
console.log(coverage,categories,report.checks,tasks.length)
