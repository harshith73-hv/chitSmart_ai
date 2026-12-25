import {ledger} from './adapter.mjs'
export function workflows(){
 const limitations=['create business Rose','switch business to Rose','create a chit group Tulip','register member Gita','register Gita and Latha','assign Gita to Tulip','set Tulip monthly installment to 800','mark Ravi lifting complete','pay out 10000 to Ravi','export December records','show Rose business address','Ramesh paid 500 cash and send reminders'].map(text=>{
 const r=ledger('Demo')({text})
 if(r.review||r.receipt)throw Error('Unexpected write path')
 return {text,intent:r.plan.intent,completed:false}
 })
 const dates=[]
 for(const [i,month] of ['January','April','July','October'].entries())for(const amount of [10000,50000,100000]){
 const text='show '+amount+' chit groups starting '+month+' 2027'
 const p=ledger('Demo')({text}).plan
 dates.push({text,group:p.intent==='navigate_chit_groups'&&p.denomination===amount,date:p.startMonth===1+3*i&&p.startYear===2027})
 }
 const conversations=[]
 for(const follow of ['he paid another 50 cash','change that to UPI','actually make it 250','cancel','Anitha paid 250 upi','Ramesh and Anitha paid 250 cash','Ramesh paid 250 bank transfer']){
 const run=ledger('Demo')
 run({text:'Ramesh paid 300 cash'})
 const r=run({text:follow})
 conversations.push({follow,intent:r.plan.intent,draft:r.review?.draft,clarified:r.plan.routeMode==='clarification'})
 }
 return {limitations,dates,conversations}
}
