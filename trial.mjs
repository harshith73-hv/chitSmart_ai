import {route,advisory} from './integration/language.mjs'
﻿import {simulator} from './integration/session.mjs'
import {voiceSession,prepare,speechConfig} from './integration/voice.mjs'
import {isDeepStrictEqual} from 'node:util'
const sessions=new Map()
function create(){
 const ticket={member:'M1',name:'Ravi',value:200000,start:'2026-01',due:20000}
 const tickets={'M1/G1':ticket,'M2/G1':{...ticket,member:'M2',name:'Anitha'},'M3/G2':{...ticket,member:'M3',name:'రవి'},'M4/G2':{...ticket,member:'M4',name:'అనిత'}}
 const login=simulator([{owner:'Asha',id:'Lotus',tickets}])
 return {run:voiceSession(login('Asha','Lotus'),tickets),generation:0}
}
export async function trial(b,decode){
 if(!/^[a-f0-9-]{36}$/.test(b.session))throw Error('Session required')
 if(!sessions.has(b.session))sessions.set(b.session,create())
 const state=sessions.get(b.session),id=++state.generation
 if(b.step==='cancel'||b.consent!==true)return state.run({step:'cancel'})
 if(b.step==='review')return state.run({step:'review',text:b.text,ticket:b.ticket})
 if(b.step==='confirm')return state.run({step:'confirm',confirm:b.confirm,key:b.key})
 state.run({step:'cancel'})
 if(b.step!=='audio')throw Error('Audio required')
 const samples=prepare(Buffer.from(b.audio,'base64'))
 const decoders=route(b.language==='Mixed'?'mixed':b.language==='Indian English'?'en':'te')
 const originals=[]
 for(const [model,lang] of decoders){
  if(state.generation!==id)throw Error('Superseded recording')
  const {text,ms}=await decode(samples,model,lang,speechConfig.threads)
  originals.push({model,lang,text,ms})
 }
 const r=originals[0]
 if(state.generation!==id)throw Error('Superseded recording')
 const answer=state.run({step:'listen',candidates:originals.map(o=>o.text)})
 const p=answer.plan
 return {...answer,raw:r.text,originals,model:r.model,ms:originals.reduce((n,o)=>n+o.ms,0),guidance:answer.event.status==='clarify'||answer.event.status==='rejected'?advisory(r.text).response:undefined,score:{intent:p?.intent===b.expected?.intent,entities:!!p&&isDeepStrictEqual(p.entities,b.expected?.entities),clarification:!!p&&(p.action==='clarify')===b.expected?.clarify}}
}
