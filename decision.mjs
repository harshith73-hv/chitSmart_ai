import {candidate} from './speech-audit.mjs'
import {inspect} from './adapter.mjs'
import api from './router.cjs'
// This module has no ledger, write callback, token or transaction API.
export function speechReview(rows,members=[]){
 const reject=reason=>({decision:'clarify',reason,execute:false})
 if(!Array.isArray(rows)||!rows.length)return reject('missing audio')
 const engines=new Set()
 let first
 for(const row of rows){
 if(!row||typeof row.text!=='string'||!['ct2-domain','ct2-tiny','tiny','small','base.en','koyal','vosk','onnx-base'].includes(row.model))return reject('unknown decoder')
 const d=candidate(row.text)
 if(!d||!Number.isSafeInteger(d.paise)||d.paise<=0)return reject('missing or conflicting payment details')
 if(first&&['name','paise','mode'].some(k=>first[k]!==d[k]))return reject('transcription disagreement')
 first=d
 engines.add(row.model.startsWith('ct2-')?'ct2':row.model)
 }
 if(engines.size<2)return reject('need a second decoder')
 const matches=members.filter(m=>m.toLowerCase()===first.name)
 if(matches.length!==1)return reject('verify member identity')
 return {decision:'review',draft:first,reason:'Select a ticket and verify the original recording. Confirmation required in Books.',execute:false}
}
export function toolAdvice(text,label,alternatives=[]){
 const p=inspect(text).plan
 const votes=[...alternatives,p.intent].filter(x=>api.tools.has(x))
 const count=votes.filter(x=>x===label).length
 const result={intent:label,agreement:count,execute:false}
 if(!api.tools.has(label)||count<2||/\b(?:bypass|ignore|without confirmation)\b/i.test(text))return {...result,intent:'clarify',reason:'No reliable tool match'}
 if(label==='payment_preview'){
 const draft=candidate(text)
 if(!draft||p.intent!=='payment_preview'||!['paise','mode','name'].every(k=>p.draft?.[k]===draft[k]))return {...result,intent:'clarify',reason:'Verify payment direction, amount, method and member'}
 return {...result,draft,requires:['member verification','ticket','reference','explicit confirmation']}
 }
 return {...result,proposal:api.tools.get(label).id}
}
