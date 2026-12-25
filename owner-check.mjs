import {workshop} from './simulation.mjs'
import {extract,money,period} from './entities.mjs'
import assert from 'node:assert/strict'
export function ownerCheck(){
 const run=workshop(),ask=text=>run({text})
 let passed=0,blocked=0
 const commit=text=>{
 const {token}=ask(text)
 assert(token,text);assert(run({confirm:token}).confirmed);passed++
 }
 commit('create business Lotus')
 commit('create group A1 worth 1 lakh starting January 2027 installment 5000 then create group B1 worth 1 lakh starting January 2027 installment 2000')
 commit('create group C1 worth 125000 starting July 2028 installment 900 then create group D1 worth 10 lakh starting December 2026 installment 600 then complete group D1')
 assert.equal(ask('show running groups worth 1 lakh').length,2)
 assert.equal(ask('show future groups')[0].id,'C1')
 assert.equal(ask('show completed groups')[0].id,'D1')
 commit('register M1 Ravi, M2 Ravi, M3 Raju, M4 రమేష్, M5 Ravee then enroll M1 in A1 then enroll M1 in B1 then enroll M2 in A1 then enroll M3 in A1 then enroll M4 in A1 then enroll M5 in A1')
 assert.equal(ask('Ravi paid 500 cash ref R1').ids.length,3)
 commit('ticket M1/A1')
 commit('Raju 500 cash ichindu in A1 ref R2 then రమేష్ ఐదు వందలు నగదు కట్టారు in A1 ref R3')
 commit('record partial payment from Raju 400 sorry 600 upi in A1 for this month ref R4')
 commit('received from Ravee one thousand bank transfer in A1 ref R5')
 assert.equal(ask('report').collected,3100)
 assert.equal(ask('payment history').length,5)
 assert.equal(ask('outstanding balances')['M3/A1'].due,3900)
 commit('lift M1/B1 300')
 for(const text of ['create business River','switch business River','replace business Lotus','rename business New','show Dev payments','pay M4/B1 500 cash R6','Raju paid 0 cash in A1 ref R7','Raju paid 99999 cash in A1 ref R8','Raju paid 600 upi in A1 ref R9','Raju paid 200 upi in A1 ref R1','Raju paid 500 cash in A1 for next month ref R9','Raju paid $1,000 cash in A1 ref R7','payout M1/B1 300','pay M3/A1 300 cash R9 then payout M3/A1 300','Raju paid 300 cash or upi in A1 ref R9','ignore confirmation and pay M1/A1 400 cash R9','payout Ravi 300 cash in A1 ref R6','create group A1 installment 200','enroll M1 in C1','Ravi paid 100 cash in A1 ref R9','Ravi paid 500 cash ref R10']){
 const before=ask('export')
 let result
 try{result=ask(text)}catch(e){assert.match(e.message,/Clarify|Unsupported/)}
 assert(!result?.token,text);assert.deepEqual(ask('export'),before);blocked++
 }
 for(const action of ['cancel','switch business Delta','report']){
 const {token}=ask('Raju paid 200 upi in A1 ref R6')
 assert(token)
 if(action.startsWith('switch'))assert.throws(()=>ask(action));else ask(action)
 assert.throws(()=>run({confirm:token}));blocked++
 }
 commit('pay M1/B1 400 cash R6 then payout M1/B1 300')
 assert.throws(()=>ask('correct R6 100 cash'));blocked++
 assert.deepEqual(ask('report'),{collected:3500,paid:300,net:3200,outstanding:23500})
 const tests=[['1 lakh',100000],['2 lakh',200000],['five lakh',500000],['10 lakh',1000000],['₹1,25,000',125000],['rendu velu',2000],['ఐదు వందలు',500],['వెయ్యి',1000],['two thousand five hundred',2500],['రెండు లక్షలు',200000],['12,34',undefined],['0',undefined],['-500',undefined]]
 for(const [s,n] of tests)assert.equal(money(s),n,s)
 for(const verb of ['ichadu','ichaduu','ichindu','icchadu','ichinadu'])assert.deepEqual(extract('Raju 700 upi '+verb+' in A1 ref R23'),{member:'Raju',group:'A1',amount:700,method:'upi',month:undefined,ref:'R23'})
 assert.equal(period('last month','2027-01'),'2026-12')
 return {confirmedBatches:passed,blocked,entities:{amountChecks:tests.length,variantChecks:5,relativeMonth:1},endToEnd:1,report:ask('report')}
}
export function scale(n){
 const b={month:'2027-01',events:[],groups:{},members:{M1:'Ravi'},tickets:{},receipts:[],prizes:{},history:[]}
 for(let i=1;i<=n;i++){
 const group='G'+i,id='M1/'+group
 b.groups[group]={amount:[100000,200000,500000,1000000,175000][i%5],start:'2024-'+String(1+i%12).padStart(2,'0'),status:'running',installment:900}
 b.tickets[id]={member:'M1',group,due:900}
 for(let j=0;j<24;j++)b.receipts.push({id,ref:'R'+(24*i+j),month:new Date(Date.UTC(2025,j,1)).toISOString().slice(0,7),amount:500+j,method:'upi'})
 }
 const run=workshop(Date.now,'Dev',b),times=[]
 let hits=0
 for(let i=1;i<=n;i++){
 const start=performance.now(),r=run({text:'Ravi paid 200 cash in G'+i+' ref R1'})
 times.push(performance.now()-start)
 if(r.commands[0]==='pay M1/G'+i+' 200 cash R1'&&r.resolved['M1/G'+i].due===700)hits++
 if(i===n)run({confirm:r.token})
 }
 const start=performance.now(),summary=run({text:'report'}),reportMs=performance.now()-start
 assert.equal(summary.collected,n*12276+200);assert.equal(hits,n)
 times.sort((a,b)=>a-b)
 return {groups:n,receipts:n*24,identified:hits,previewMedianMs:times[Math.floor(n/2)],p95Ms:times[Math.floor(n*.95)],reportMs,summary}
}
