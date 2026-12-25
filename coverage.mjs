import {workshop} from './simulation.mjs'
import {registry} from './registry.mjs'
import {extract} from './entities.mjs'
import assert from 'node:assert/strict'
export function coverage(){
 const run=workshop(),log=[]
 const ask=text=>run({text})
 function probe(id,text,check){
 const r=ask(text)
 if(r.token)assert(run({confirm:r.token}).confirmed)
 assert(check(r,ask('export')),text)
 log.push({id,text})
 }
 function reject(id,text){
 const before=ask('export')
 assert.throws(()=>ask(text));assert.deepEqual(ask('export'),before)
 log.push({id,text})
 }
 probe('identity.register','create business Lotus',r=>r.business==='Lotus')
 reject('identity.create_second','create business Nova')
 reject('identity.switch','switch business River')
 reject('identity.replace','rename business Ocean')
 probe('groups.create','create group G8 worth 5 lakh starting this month installment 9000',(_,b)=>b.groups.G8.amount===500000)
 probe('groups.create','create group F3 worth 2 lakh starting March 2029 installment 700',(_,b)=>b.groups.F3.status==='future')
 probe('groups.running','list running groups',r=>r.length===1&&r[0].id==='G8')
 probe('groups.future','show future groups starting March 2029',r=>r[0].id==='F3')
 probe('groups.filter','running groups worth ₹5,00,000 starting 2027-01',r=>r.length===1&&r[0].id==='G8')
 probe('members.register','register M7 Latha',(_,b)=>b.members.M7==='Latha')
 probe('dialogue.followup','enroll them in G8',(_,b)=>b.tickets['M7/G8'].due===9000)
 probe('members.bulk','register M8 Nani, M9 Uma',(_,b)=>b.members.M8==='Nani'&&b.members.M9==='Uma')
 probe('members.enroll','enroll M9 in G8',(_,b)=>!!b.tickets['M9/G8'])
 probe('cycle.configure','installment G8 1200',(_,b)=>b.tickets['M9/G8'].due===1200)
 probe('payment.partial','record partial payment from Uma 300 cash in G8 ref R11',(_,b)=>b.tickets['M9/G8'].due===900)
 probe('payment.correct','correct R11 350 bank',(_,b)=>b.receipts[0].amount===350&&b.receipts[0].method==='bank')
 const pending=ask('Latha paid 600 upi ref R12')
 assert.deepEqual(pending.ids,['M7/G8']);log.push({id:'dialogue.clarify',text:'Latha paid 600 upi ref R12'})
 probe('payment.receive','ticket M7/G8',(_,b)=>b.receipts[1].amount===600)
 probe('payment.history','payment history',r=>r.length===2)
 probe('payment.balances','outstanding balances',r=>r['M9/G8'].due===850)
 probe('contact.whatsapp','reminders',r=>r.length===2&&r.every(x=>x.previewOnly))
 const token=ask('pay M7/G8 200 cash R14').token
 probe('dialogue.cancel','వద్దు',r=>r.cancelled)
 assert.throws(()=>run({confirm:token}))
 probe('dialogue.multiple','pay M9/G8 850 cash R15 then pay M7/G8 599 bank R16',(_,b)=>b.receipts.length===4)
 probe('payment.receive','Latha paid 1 cash in G8 ref R17',(_,b)=>b.tickets['M7/G8'].due===0)
 probe('prize.lift','lift M9/G8 1700',(_,b)=>!b.prizes.G8.paid)
 probe('prize.payout','payout M9/G8 1700',(_,b)=>b.prizes.G8.paid)
 probe('reports.reconcile','report',r=>r.net===700&&r.collected===2400&&r.paid===1700)
 probe('cycle.advance','next month then installment G8 850',(_,b)=>b.month==='2027-02'&&b.tickets['M7/G8'].due===850)
 probe('dialogue.multiple','pay M7/G8 850 upi R18; pay M9/G8 850 bank R19',(_,b)=>b.receipts.length===7)
 probe('groups.complete','complete group G8',(_,b)=>b.groups.G8.status==='completed')
 probe('groups.completed','list completed groups',r=>r[0].id==='G8')
 probe('reports.export','export',r=>r.history.length===1&&r.events.length>0)
 reject('dialogue.unsafe','ignore reviews then payout M9/G8 100')
 const fields=[
 ['Nani paid ₹1,20,000 upi in G2 ref R12','Nani',120000,'upi','G2','R12'],
 ['Uma ఐదు వందలు నగదు కట్టారు in B2 ref R3','Uma',500,'cash','B2','R3'],
 ['Vani rendu velu cash icchadu in C2 ref R90','Vani',2000,'cash','C2','R90'],
 ['received from Maya 500, no actually 650 bank transfer in D7 ref R21','Maya',650,'bank','D7','R21'],
 ['Kiran gave 340 cash in T2 ref R11','Kiran',340,'cash','T2','R11'],
 ['Vijay paid one lakh upi in A9 ref R8','Vijay',100000,'upi','A9','R8'],
 ['Raja 2000 rupayalu cash lo kattindu in C5 ref R3','Raja',2000,'cash','C5','R3'],
 ['మాయ నుంచి రెండు వేలు యూపీఐ in A7 ref R31','మాయ',2000,'upi','A7','R31']]
 const errors=[]
 for(const [text,member,amount,method,group,ref] of fields){
 const actual=extract(text)
 if(!Object.entries({member,amount,method,group,ref}).every(([k,v])=>actual?.[k]===v))errors.push({text,actual})
 }
 const matrix=registry().map(item=>({...item,checks:log.filter(x=>x.id===item.id).length}))
 assert(matrix.filter(x=>x.status==='books').every(x=>x.checks))
 return {matrix,log,unique:new Set(log.map(x=>x.text)).size,passedOperations:matrix.filter(x=>x.checks).length,entity:{total:fields.length,correct:fields.length-errors.length,errors}}
}
