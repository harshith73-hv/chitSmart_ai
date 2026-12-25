import {voiceSession,prepare,rankNames} from './voice.mjs'
import {simulator} from './session.mjs'
import assert from 'node:assert/strict'
let clock=Date.parse('2026-12-25T10:00:00Z')
const t={member:'M1',name:'Ravi',value:200000,start:'2026-01',due:5000}
const tickets={'M1/G1':t,'M2/G1':{...t,member:'M2',name:'Raavi'}}
const auth=simulator([{owner:'O',id:'B',tickets}],()=>clock)
const run=voiceSession(auth('O','B'),tickets,()=>clock)
const text='Ravi paid 500 cash',review={step:'review',text,ticket:'M1/G1'}
const hear=(...candidates)=>run({step:'listen',candidates})
const blocks=[]
function reject(label,result){
 assert.ok(['rejected','clarify','cancelled'].includes(result.event.status))
 blocks.push(label)
}
assert.throws(()=>prepare(Buffer.alloc(6400)))
blocks.push('silent audio')
reject('poor confidence',run({step:'listen',candidates:[text],confidence:'low'}))
reject('conflict',hear(text,'Ravi paid 5000 cash'))
reject('payment vs payout',hear('payout Ravi 500 cash'))
reject('invalid number',hear('Ravi paid 5,00 cash'))
reject('ambiguous method',hear('Ravi 500 cash లేదా upi kattadu'))
for(const [reason,change] of [['name',{text:'Raavi paid 500 cash'}],['method',{text:'Ravi paid 500 upi'}],['amount',{text:'Ravi paid 5000 cash'}],['wrong ticket',{ticket:'M2/G1'}]]){
 hear(text)
 reject(reason,run({...review,...change}))
}
const preview=()=>{
 assert.equal(hear(text).suggestions.length,2)
 const {confirm,key}=run(review).proposal
 return {step:'confirm',key,confirm}
}
let c=preview()
run({step:'cancel'})
reject('after cancellation',run(c))
c=preview()
clock+=61000
reject('expired',run(c))
c=preview()
hear('cancel')
reject('interrupted',run(c))
c=preview()
assert.equal(run(c).output.remaining,4500)
reject('replayed',run(c))
hear(text)
reject('duplicate',run(review))
assert.equal(hear('today payments').output.rows.length,1)
export {blocks}
