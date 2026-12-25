import api from './router.cjs'
export function inspect(text,context={}){
 if(typeof text!='string'||!text.trim()||text.length>500)throw Error('Use 1–500 characters')
 const plan=api.parse(text,context),tool=api.tools.get(plan.intent)
 return {plan,proposal:tool&&{id:tool.id,risk:tool.risk,description:tool.description}}
}
export function ledger(owner,now=Date.now){
 const tickets=[['A1','ramesh','M1',150000],['B1','ramesh','M1',220000],['A2','ramesh','M2',125000],['A3','anitha','M3',80000],['B2','ravi','M4',0]].map(([id,name,member,due])=>({id,name,member,group:id[0],due,consent:member!='M2'}))
 const events=[],liftings=[{id:'B2',paise:2000000,paid:true},{id:'A3',paise:1750000,paid:false}]
 let context={},pending
 function run({text,confirm,ticket}){
  const old=pending
  pending=null
  if(confirm){
   const row=tickets.find(t=>t.id===ticket)
   if(!old||old.token!==confirm||now()>=old.until||!row||!old.ids.includes(ticket)||row.due<old.draft.paise)throw Error('Invalid or expired review')
   if(events.some(e=>e.ticket===ticket&&e.paise===old.draft.paise))throw Error('Possible duplicate in demo session')
   row.due-=old.draft.paise
   events.push({...old.draft,ticket,receipt:events.length+1})
   return {simulated:true,owner,receipt:events.at(-1),remaining:row.due}
  }
  if(old&&now()<old.until&&typeof text==='string'){
   const amount=/^(?:actually )?(?:make it|change (?:the )?amount to) ([1-9]\d{0,6})$/i.exec(text.trim())
   const method=/^change (?:that|it|the method) to (cash|upi|bank transfer)$/i.exec(text.trim())
   if(amount||method){
    const d=old.draft
    text=d.name+' paid '+(amount?.[1]??d.paise/100)+' '+(method?.[1]??d.mode.replace('_',' '))
   }
  }
  const {plan,proposal}=inspect(text,context),{intent,draft}=plan
  let result='Please clarify or choose a supported report.'
  if(plan.routeMode==='deterministic_rpc'){
   context=intent==='reset_context'?{}:{business:owner,lastIntent:intent,scope:plan.scope,expires:Date.now()+300000}
   const unpaid=tickets.filter(t=>t.due>0)
   const collected=events.reduce((a,b)=>a+b.paise,0)
   if(intent==='payment_preview'&&draft){
    const rows=unpaid.filter(t=>t.name===draft.name)
    result='No matching payable ticket for this amount and date.'
    if(!draft.startMonth&&!draft.paymentDate&&Number.isSafeInteger(draft.paise)&&draft.paise>0&&rows.some(t=>t.due>=draft.paise)){
     pending={token:crypto.randomUUID(),ids:rows.filter(t=>t.due>=draft.paise).map(t=>t.id),draft,until:now()+60000}
     result={reviewAllMatches:rows,selectOneEligibleTicket:pending.ids}
    }
   }else if(intent==='targeted_reminders')result=unpaid.filter(t=>t.consent).map(t=>({previewOnly:t.id,due:t.due}))
   else if(intent==='pending_installments')result=unpaid
   else if(intent==='open_payment_history')result=events
   else if(intent==='liftings_and_payouts')result=liftings
   else if(intent==='reset_context')result='Context cleared'
   else if(['today_collections','monthly_collections','open_reports','daily_briefing','open_overview','navigate_chit_groups','open_members'].includes(intent))result={scope:'Current demo session only • all groups',collected,due:unpaid.reduce((s,t)=>s+t.due,0),tickets,liftings}
   else result='Proposal only. This operation has no simulator.'
  }
  return {simulated:true,owner,plan,proposal,context,result,review:pending}
 }
 return run
}
