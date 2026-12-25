import assert from 'node:assert/strict'
import {workshop} from './simulation.mjs'
import {spreadsheet} from './review.mjs'
import {unzipSync,strFromU8} from 'fflate'
import {reviewSpeech} from './speech-audit.mjs'
export async function workflowsV5(){
 let now=0,blocked=0,commits=0
 const run=workshop(()=>now),ask=text=>run({text})
 const commit=text=>{
 const r=ask(text)
 assert(r.token,text)
 assert(run({confirm:r.token}).confirmed);commits++
 }
 commit('create business Lotus')
 commit('create group A1 worth 2 lakh starting October 2026 installment 10000 then register M1 Ramesh, M2 Suresh, M3 రమేష్ then enroll M1 in A1; enroll M2 in A1; enroll M3 in A1')
 for(const phrase of ['Ramesh aidhu velu ichindu','Ramesh ninna 5000 kattadu','రమేష్ నిన్న ఐదు వేలు కట్టాడు']){
 const r=ask(phrase)
 assert.equal(r.draft.amount,5000);assert(!r.token)
 }
 assert.equal(ask('Ramesh paid five thousand yesterday.').draft.day,'2027-01-14')
 assert.equal(ask('Ramesh di cash kaadu UPI.').draft.method,'upi')
 assert.equal(ask('M1/A1').draft.id,'M1/A1')
 const first=ask('ref R1')
 assert(first.token)
 const replacement=ask('make it 4900')
 assert(replacement.token&&replacement.commands[0].includes('4900'))
 assert.throws(()=>run({confirm:first.token}));blocked++
 assert.equal(ask('report').collected,0)
 ask('Ramesh paid five thousand yesterday')
 ask('upi');ask('M1/A1');commit('ref R2')
 assert.deepEqual(ask('payment history')[0],{id:'M1/A1',month:'2027-01',day:'2027-01-14',ref:'R2',method:'upi',amount:5000})
 assert.equal(ask('Ee nela inka evaru kattaledu?').outstanding.length,3)
 assert.equal(ask('Aa rendu lakh chitti lo Suresh entha kattali?').due,10000)
 assert.deepEqual(ask('Andariki reminder pampu kani Ramesh ki pampaku.').recipients,['M2','M3'])
 assert.equal(ask('Last month evaru chitti etharo chupinchu.').available,false)
 commit('reminders at 09:35')
 assert.equal(ask('reminder settings').settings.time,'09:35')
 commit('reminders off')
 assert.equal(ask('reminder settings').settings.enabled,false)
 for(const text of ['Ramesh paid five thousand yesterday','రమేష్ నిన్న ఐదు వేలు కట్టాడు']){
 const r=ask(text)
 assert.equal(r.draft.day,'2027-01-14');assert(!r.token)
 }
 for(const c of ['call','sms','email','whatsapp']){
 const p=ask('preview '+c+' M2');assert(p.previewOnly&&!p.sent&&p.member==='M2')
 }
 assert.equal(ask('go to members').view,'members')
 assert.equal(ask('Ramesh statement').receipts[0].ref,'R2')
 assert.equal(ask('రమేష్ ఖాతా').member,'M3')
 for(const stop of ['cancel that','రద్దు చెయ్యి','vaddu inka aapu']){
 ask('Ramesh paid 800 cash')
 assert(ask(stop).cancelled)
 assert.throws(()=>ask('M1/A1'));blocked++
 }
 const file=await spreadsheet(ask('export')),xml=strFromU8(unzipSync(file)['xl/worksheets/sheet1.xml'])
 assert(xml.includes('5000'))
 const before=ask('export')
 for(const text of ['Ramesh paid $500 cash','Ramesh paid 50.5 cash','Ramesh paid 500 or 700 cash','Ramesh paid 5000 cash in 2 lakh group ref R2','Suresh paid 10001 upi in 2 lakh group ref R3','Ramesh payout 300 cash','switch business Delta','create business River','Ramesh paid 0 cash','Ramesh paid -500 cash','Ramesh paid 500.No actually 700 UPI.','reminders at 29:30','Ramesh paid 300 cash in 1 lakh group ref R4']){
 let r
 try{r=ask(text)}catch(e){assert.match(e.message,/Clarify|Unsupported|duplicate/)}
 assert(!r?.token,text);assert.deepEqual(ask('export'),before);blocked++
 }
 for(const end of ['cancel','expiry']){
 const r=ask('Suresh paid 900 cash in 2 lakh group ref R8');assert(r.token)
 if(end==='cancel')assert(ask('Nenu mundu cheppina payment cancel chey.').cancelled)
 else now+=61000
 assert.throws(()=>run({confirm:r.token}));blocked++
 }
 for(const other of ['Ramesh paid 600 cash','Ramesh paid $500 cash','Ramesh paid 500 and 600 cash','Ravi paid 500 cash']){
 const r=reviewSpeech([{model:'tiny',text:'Ramesh paid 500 cash'},{model:'small',text:other}])
 assert(!r.execute&&r.decision.startsWith('clarify'));blocked++
 }
 assert.deepEqual(ask('export'),before)
 return {commits,blocked,examples:10,previews:4,xlsxBytes:file.length,report:ask('report')}
}
export function richer(n){
 const b={groups:{},members:{},tickets:{},receipts:[],prizes:{},events:[],history:[],month:'2027-01'}
 for(let j=1;j<=n*2;j++)b.members['M'+j]=['Ramesh','Latha','Suresh','Ravi','Uma'][j%5]
 for(let i=1;i<=n;i++){
 const g='G'+i
 b.groups[g]={start:i%2?'2024-03':'2024-05',amount:i%3?200000:500000,status:'running',installment:1000+25*(i%8)}
 for(const j of [i,i+n,1+(i%n)]){
 const member='M'+j,id=member+'/'+g
 b.tickets[id]={group:g,member,due:b.groups[g].installment}
 for(let k=0;k<24;k++)b.receipts.push({month:new Date(Date.UTC(2025,k,1)).toISOString().slice(0,7),amount:500+10*k,ref:'R'+(b.receipts.length+1),method:'upi',id})
 }
 }
 const run=workshop(Date.now,'Dev',b),ask=text=>run({text})
 const start=performance.now()
 const a=ask('Latha paid 100 cash in 2 lakh group ref R999999')
 assert(a.clarify&&a.ids.length>1&&!a.token)
 const t=performance.now()
 const unique=ask('M1 paid 100 cash in 2 lakh group starting March 2024 ref R999999')
 assert.equal(unique.commands[0],'pay M1/G1 100 cash R999999')
 run({confirm:unique.token})
 const p=performance.now(),report=ask('report'),end=performance.now()
 assert.equal(report.collected,n*3*24*615+100)
 assert.equal(report.outstanding,Object.values(b.tickets).reduce((s,t)=>s+t.due,0)-100)
 return {groups:n,members:n*2,tickets:n*3,history:b.receipts.length,ambiguousMatches:a.ids.length,clarificationMs:t-start,previewAndCommitMs:p-t,reportMs:end-p,report}
}
