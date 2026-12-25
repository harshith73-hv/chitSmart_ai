import assert from 'node:assert/strict'
import {simulator} from './session.mjs'
import {interpret,amount} from './domain.mjs'
const t={member:'M1',name:'Ravi',due:7000,value:200000,start:'2026-01'}
const business={id:'B',owner:'O',tickets:{'M1/G1':t,'M1/G1/T2':{...t},'M2/G2':{...t,member:'M2',start:'2026-03'}},previous:[{amount:9000,paid:false},{amount:8000,paid:true}]}
let time=Date.parse('2026-12-25T10:00:00Z')
const login=simulator([business,{...business,id:'C',owner:'P'}],()=>time)
const h=login('O','B'),other=login('P','C'),say=text=>h({text})
const rejected=[]
function block(label,fn){assert.throws(fn);rejected.push(label)}
block('second owner',()=>simulator([business,{...business,owner:'Q'}]))
block('wrong business',()=>login('O','C'))
block('malformed model plan',()=>h({intent:'payment',amount:5}))
block('conflicting ASR',()=>h({text:'Ravi paid 500 cash',alternate:'Ravi paid 5000 cash'}))
block('phonetic substitution',()=>say('Ravee paid 500 cash'))
for(const text of ['Ravi paid -5 cash','Ravi paid five or six cash','Ravi paid 500 cash upi','Ravi paid 500 cheque','Ravi paid 1,00 cash','Ravi paid 0 cash','Ravi paid five lakh lakh upi','Ravi paid 500.50 cash']){
 assert.equal(say(text).intent,'unknown')
 rejected.push(text)
}
assert.equal(amount('one crore two lakh five thousand'),10205000)
assert.equal(say('Ravi paid 500 cash').choices.length,3)
assert.equal(say('Ravi cash kaadu UPI').entities.method,'upi')
assert.equal(say('actually 600').entities.amount,600)
const preview=()=>say('ticket M1/G1/T2')
const confirmation=({confirm,key})=>({confirm,key})
const first=preview()
assert.equal(first.entities.method,'upi')
assert.equal(first.entities.amount,600)
block('cross tenant token',()=>other(confirmation(first)))
assert.equal(say('cancel').intent,'cancel')
block('cancelled',()=>h(confirmation(first)))
function draft(){say('Ravi part paid 600 upi');return confirmation(preview())}
const old=draft()
time+=61000
block('expired',()=>h(old))
const changed=draft()
block('tampered confirmation',()=>h({...changed,amount:900}))
const concurrent=login('O','B')
concurrent({text:'M1 paid 900 cash'})
const stale=confirmation(concurrent({text:'ticket M1/G1'}))
const approved=draft()
assert.equal(h(approved).remaining,6400)
block('stale revision',()=>concurrent(stale))
block('duplicate confirmation',()=>h(approved))
const wrong=draftForKey()
function draftForKey(){
 say('Ravi paid 200 cash')
 return confirmation(preview())
}
block('incorrect idempotency key',()=>h({...wrong,key:'different'}))
block('duplicate receipt',draft)
assert.equal(say('today payments').rows.length,1)
assert.equal(other({text:'today payments'}).rows.length,0)
assert.equal(say('two lakh group starting January 2026 pending members').rows.length,2)
assert.equal(say('last month payout due').rows.length,1)
assert.equal(say('last month liftings').rows.length,2)
assert.equal(say('2026-12-25 payments').rows.length,1)
assert.equal(say('2026-02-30 Ravi paid 50 cash').intent,'unknown')
block('future receipt',()=>say('2027-01-01 Ravi paid 50 upi'))
// End-to-end task checks use separate fixtures and explicit expected outcomes.
const tasks=[]
function task(name,fn){
 const run=simulator([business],()=>time)('O','B')
 fn(text=>run({text}),run)
 tasks.push(name)
}
task('method correction and partial receipt',(ask,run)=>{
 ask('Ravi paid 500 cash')
 ask('cash kaadu upi')
 const review=ask('ticket M1/G1')
 assert.equal(review.entities.method,'upi')
 assert.equal(run(confirmation(review)).remaining,6500)
 assert.equal(ask('today payments').rows[0].method,'upi')
})
task('cancel without receipt',ask=>{
 ask('Ravi paid 600 cash')
 ask('ticket M1/G1')
 ask('cancel')
 assert.deepEqual(ask('today payments').rows,[])
})
task('filter multiple groups',ask=>assert.equal(ask('two lakh group starting March 2026 outstanding installments').rows[0].ticket,'M2/G2'))
task('unpaid lifting only',ask=>assert.deepEqual(ask('last month payout due').rows,[{amount:9000,paid:false}]))
export {rejected,tasks}
