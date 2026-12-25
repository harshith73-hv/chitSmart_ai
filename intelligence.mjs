import {DatabaseSync} from 'node:sqlite'
import {interpret} from './integration/domain.mjs'
import {correction,advisory,reply} from './integration/language.mjs'

// Advisory labels only. No write callback, receipt token or fuzzy substitutions.
export function assistant(){
 const db=new DatabaseSync('private/language/lookup.sqlite',{readOnly:true})
 const senses=new Map()
 for(const {token,body} of db.prepare("SELECT token,body FROM term JOIN entry USING(id) WHERE json_extract(body,'$.source')='ChitSmart authored vocabulary'").all()){
  if(!senses.has(token))senses.set(token,new Set())
  senses.get(token).add(JSON.parse(body).tool)
 }
 db.close()
 return (raw,hybrid,context={})=>{
  const s=raw.normalize().toLowerCase().trim().replace(/\s+/g,' ')
  const words=s.split(' ')
  const signals=new Set(words.flatMap(w=>[...(senses.get(w)||[])]))
  const response=advisory(s,context.language)
  const report=(intent,answer,entities={})=>({intent,answer,entities,execute:false})
  const change=correction(s)
  if(change)return report('payment.correct',response.response,change)
  if(response.intent==='cancel'||(hybrid==='reset_context'&&/(?:^| )(?:cancel|vaddu|వద్దు|రద్దు)$/.test(s)))return report('reset_context',reply('cancel',response.lang))
  if(response.intent==='payment'&&response.missing.includes('restate'))return report('payment_preview',reply('unclear',response.lang),response.entities)
  if(/(?:^| )(?:not|never|don't|kaadu|kadu|vaddu|ledu|కాదు|వద్దు|లేదు|or|లేదా)(?: |$)/u.test(s))
   return report('clarify',reply('unclear',response.lang))
  if(context.previous?.intent==='payment'&&/^(?:actually |make it |ticket |cash$|upi$|bank transfer$)/.test(s)){
   const p=interpret(s,context.previous)
   if(p.intent==='payment')return report('payment_preview',reply(p.entities.method?'ticket':'method',response.lang),p.entities)
   return report('clarify',reply('unclear',response.lang))
  }
  const clean=s.replace(/ (?:rupees|rupayalu|రూపాయలు|rs) (?=cash |nagadu |upi |bank transfer |నగదు |యూపీఐ )/u,' ').replace(/ nagadu /g,' cash ').replace(/ paid (.+) in (cash|upi)$/,' paid $1 $2')
  const plan=interpret(clean)
  if(plan.intent==='payment'&&!plan.missing.includes('restate')&&/^[a-zఀ-౿]+$/u.test(plan.entities.member)&&!/(payout|prize|lift|refund|reverse)/.test(s)){
   return report('payment_preview',reply(plan.entities.method?'ticket':'method',response.lang),plan.entities)
  }
  if(plan.intent==='cancel')return report('reset_context',response.response)
  const te=/[ఀ-౿]/u.test(s),roman=/\b(chitti|evaru|gelichina|rasidulu|kattale|chupinchu)\b/.test(s)
  const ask=(en,t,r)=>te?t:roman?r:en
  if(signals.has('payment.history')&&/(show|view|open|past|old|previous|చూడ|చూప|పాత|chup|poyina)/u.test(s))
   return report('open_payment_history',ask('Whose receipts and which dates?','ఎవరి రసీదులు, ఏ తేదీలవి?','Evari receipts, ye dates?'))
  if((signals.has('prize.lift')||/(gelich|ettina|ఎత్తిన|గెలిచ)/u.test(s))&&/(who|winner|won|payout|paid|last|auction|evaru|dabbulu|ఎవరు|వేలం)/u.test(s))
   return report('liftings_and_payouts',ask('Which group and auction month?','ఏ చిట్టీ, ఏ నెల వేలం?','Ye chitti, ye nela velam?'))
  if(signals.has('payment.balances')&&/(evaru|who|ఎవరు)/u.test(s)&&!/(remind|gurthu|గుర్తు|overdue|late)/.test(s))
   return report('pending_installments',ask('Which group should I check?','ఏ చిట్టీ చూడాలి?','Ye chitti chudali?'))
  return report(hybrid,response.response)
 }
}
