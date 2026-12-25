import {interpret} from './domain.mjs'
import {randomUUID} from 'node:crypto'
const ensure=ok=>{if(!ok)throw Error('Rejected authorization, reference or confirmation')}
const shape=(x,keys)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.split(',').length&&Object.keys(x).sort().join()===keys
// Host supplies authenticated principals and one trusted snapshot per business.
// No callback, storage connection or method for executing a model response.
export function simulator(fixtures,now=Date.now){
 const businesses=new Map()
 for(const source of fixtures){
  const b=structuredClone(source)
  ensure(typeof b.owner==='string'&&b.owner&&b.id&&!businesses.has(b.id))
  businesses.set(b.id,{...b,revision:0,receipts:new Map()})
 }
 return function session(owner,id){
  const b=businesses.get(id)
  ensure(b&&owner===b.owner)
  let pending,expires=0,review
  const day=value=>['today','yesterday'].includes(value)?new Date(now()+19800000-(value==='yesterday'?86400000:0)).toISOString().slice(0,10):value
  const clear=()=>{pending=review=undefined}
  return function handle(input){
   const previous=review,context=now()<expires?pending:undefined
   clear()
   if(shape(input,'confirm,key')){
    ensure(previous&&previous.token===input.confirm&&input.key===previous.key&&previous.revision===b.revision&&now()<expires&&!b.receipts.has(input.key))
    const e=previous.entities,t=b.tickets[e.ticket]
    ensure(t.due>=e.amount)
    t.due-=e.amount
    b.receipts.set(input.key,e)
    b.revision++
    return {simulated:true,remaining:t.due}
   }
   ensure(shape(input,'text')||shape(input,'alternate,text'))
   ensure(typeof input.text==='string'&&(!Object.hasOwn(input,'alternate')||input.alternate===input.text))
   const r=interpret(input.text,context),e=r.entities
   if(r.missing.includes('restate')||r.missing.includes('exact date'))return r
   if(e.day)e.day=day(e.day)
   if(r.intent==='history')return {...r,rows:structuredClone([...b.receipts.values()].filter(x=>x.day===e.day))}
   if(r.intent==='pending')return {...r,rows:Object.entries(b.tickets).filter(([,t])=>t.due>0&&t.value===e.denomination&&(!e.start||t.start===e.start)).map(([ticket,t])=>({ticket,due:t.due}))}
   if(['liftings','payoutDue'].includes(r.intent))return {...r,rows:structuredClone((b.previous||[]).filter(x=>r.intent==='liftings'||!x.paid))}
   if(r.intent!=='payment')return r
   ensure(e.day<=day('today'))
   const choices=Object.entries(b.tickets).filter(([,t])=>[t.member,t.name].some(s=>s.normalize().toLowerCase()===e.member)).map(([k])=>k)
   ensure(choices.length&&(!e.ticket||choices.includes(e.ticket)))
   expires=now()+60000
   pending=structuredClone(r)
   if(r.missing.length)return {...r,choices}
   const t=b.tickets[e.ticket]
   if(!(Number.isSafeInteger(t.due)&&t.due>=e.amount&&(!e.partial||t.due>e.amount))||
     [...b.receipts.values()].some(x=>x.ticket===e.ticket&&x.amount===e.amount&&x.day===e.day)){
    clear()
    throw Error('Invalid or duplicate amount')
   }
   review={entities:structuredClone(e),revision:b.revision,token:randomUUID(),key:randomUUID()}
   return {...r,owner,business:id,memberId:t.member,expires,confirm:review.token,key:review.key}
  }
 }
}
