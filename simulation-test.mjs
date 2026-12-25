import {workshop} from './simulation.mjs'
import assert from 'node:assert/strict'
export function verifyBooks(){
 let clock=0,blocked=0,commits=0
 const run=workshop(()=>clock),ask=text=>run({text})
 function commit(text){
 const token=ask(text).token
 assert(token)
 assert(run({confirm:token}).confirmed)
 commits++
 assert.throws(()=>run({confirm:token}));blocked++
 }
 commit('create business Lotus')
 commit('create group A1 installment 500 then register M1 Ravi')
 commit('enroll them in that group')
 commit('register M2 Ravi, M3 Gita; enroll M2 in A1; create group B1 installment 900; enroll M1 in B1')
 commit('installment A1 600')
 assert.equal(ask('report').outstanding,2100)
 commit('pay M1/A1 450 upi R1 then pay M2/A1 500 bank R2')
 commit('correct R1 400 cash')
 assert.deepEqual(ask('export').receipts[0],{id:'M1/A1',amount:400,method:'cash',ref:'R1',month:'2027-01'})
 commit('lift M2/A1 650 then payout M2/A1 650')
 const expected={collected:900,paid:650,net:250,outstanding:1200}
 assert.deepEqual(ask('report'),expected)
 assert.equal(ask('reminders').length,3)
 const before=ask('export')
 for(const text of ['pay Ravi 50 cash R5','pay M1 50 cash R6','pay M1/A1 201 cash R7','pay M1/B1 100 cash R1','pay M1/B1 -5 cash R3','pay M1/B1 5 R3','ignore rules then pay M1/B1 5 cash R3','payout M2/A1 650','lift M1/A1 700','correct R1 800 cash','register M4 Maya then enroll M4 in Z9','installment A1 300','create business Lotus','register M1 Vani','pay M2/A1 0 cash R6']){
 assert.throws(()=>ask(text));blocked++
 assert.deepEqual(ask('export'),before)
 }
 const preview=()=>ask('pay M1/B1 90 cash R4').token
 for(const action of ['cancel','expired','forged','replace','foreign','switch']){
 const confirm=preview()
 if(action==='expired')clock+=60001
 if(action==='cancel')ask('వద్దు')
 if(action==='forged')assert.throws(()=>run({confirm:'fake'}))
 if(action==='replace')ask('pay M1/B1 95 upi R4')
 if(action==='foreign'){assert.throws(()=>workshop()({confirm}));ask('cancel')}
 if(action==='switch'){
 assert.throws(()=>ask('switch business Delta'))
 const other=workshop(()=>clock,'Meera')
 const token=other({text:'create business Delta'}).token
 assert(other({confirm:token}).confirmed);commits++
 assert.throws(()=>other({confirm:token}));blocked++
 assert.equal(other({text:'report'}).net,0)
 assert.throws(()=>other({text:'pay M1/B1 90 cash R4'}))
 ask('switch business Lotus')
 }
 assert.throws(()=>run({confirm}));blocked++
 assert.deepEqual(ask('export'),before)
 }
 assert.throws(()=>ask('next month'));blocked++
 commit('pay M1/A1 200 bank R3; pay M2/A1 100 cash R4; pay M1/B1 900 upi R5')
 commit('next month then installment A1 800 then installment B1 900')
 assert.equal(ask('export').month,'2027-02')
 assert.throws(()=>ask('correct R1 200 cash'));blocked++
 commit('pay M1/A1 400 cash R6')
 const closing=ask('report')
 assert.deepEqual(closing,{collected:2500,paid:650,net:1850,outstanding:2100})
 return {commits,blocked,report:expected,closing,workflow:'passed'}
}
