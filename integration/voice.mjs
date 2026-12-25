import {interpret} from './domain.mjs'
import {isDeepStrictEqual as same} from 'node:util'
export const speechConfig=Object.freeze({version:'voice-1',model:'koyal',revision:'0b92030b0a224cbdbfc55991cbe2be50eb1a7e67',sampleRate:16000,threads:2})
export function prepare(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length%4||bytes.length<6400||bytes.length>1920000)throw Error('Invalid mono float32 audio')
 const x=new Float32Array(Uint8Array.from(bytes).buffer)
 let power=0,clipped=0
 for(const s of x){
  if(!Number.isFinite(s)||Math.abs(s)>1)throw Error('Invalid sample')
  power+=s*s
  if(Math.abs(s)>.999)clipped++
 }
 if(power/x.length<1e-7||clipped/x.length>.1)throw Error('Quiet or clipped audio. Record again')
 return Buffer.from(x.buffer)
}
export function rankNames(name,tickets){
 const key=s=>s.normalize().toLowerCase().replace(/([aeiou])\1+/g,'$1').replace(/dh/g,'d').replace(/th/g,'t')
 return Object.entries(tickets).map(([ticket,t])=>({ticket,name:t.name,match:t.name.toLowerCase()===name?'exact':key(t.name)===key(name)?'similar':null}))
 .filter(r=>r.match).sort((a,b)=>a.match.localeCompare(b.match))
}
export const normalizeSpeech=t=>t.normalize().trim().toLowerCase().replace(/\s+/g,' ').replace(/[.?]$/u,'')
export function voiceSession(handle,tickets,now=Date.now){
 let draft,review,until=0,sequence=0
 const reset=()=>{draft=review=null;handle({text:'cancel'})}
 return input=>{
  const event={version:'voice-1',sequence:++sequence,time:now(),step:input?.step}
  const result=(status,data={})=>({event:{...event,status},...data})
  try{
   if(input.step==='cancel'){reset();return result('cancelled')}
   if(input.step==='listen'){
    reset()
    const {candidates}=input
    if(!Array.isArray(candidates)||!candidates.length||candidates.some(t=>typeof t!=='string'||!t.trim()||t.length>250))throw Error()
    const normalized=candidates.map(normalizeSpeech)
    const plan=interpret(normalized[0])
    const details={original:[...candidates],normalized,plan,confidence:input.confidence??'uncalibrated',suggestions:plan.entities.member?rankNames(plan.entities.member,tickets):[]}
    if(new Set(normalized).size!==1||!['uncalibrated','high'].includes(details.confidence)||plan.intent==='unknown'||plan.missing.some(k=>['exact date','restate'].includes(k)))return result('clarify',details)
    if(plan.intent!=='payment')return result('read-only',{...details,output:handle({text:normalized[0]})})
    if(!plan.entities.method)return result('clarify',details)
    draft=structuredClone(plan)
    until=now()+60000
    return result('restate',details)
   }
   if(now()>=until)throw Error()
   if(input.step==='review'&&draft){
    const check=interpret(input.text)
    if(!same(check,draft)||!/^M\d+\/[A-Z]\d+(?:\/T\d+)?$/.test(input.ticket))throw Error()
    draft=null
    handle({text:input.text})
    const proposal=handle({text:'ticket '+input.ticket})
    if(!proposal.confirm)throw Error()
    review={confirm:proposal.confirm,key:proposal.key}
    return result('preview',{proposal})
   }
   if(input.step==='confirm'&&review&&Object.keys(input).sort().join('|')==='confirm|key|step'&&input.confirm===review.confirm&&input.key===review.key){
    const contract=review
    review=null
    return result('simulated',{output:handle(contract)})
   }
   throw Error()
  }catch{reset();return result('rejected',{error:'RESTART_REVIEW'})}
 }
}
