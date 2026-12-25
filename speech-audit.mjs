import fs from 'node:fs'
import {inspect} from './adapter.mjs'
import {money} from './entities.mjs'
const read=f=>JSON.parse(fs.readFileSync('results/'+f+'.json'))
export function candidate(text){
 const t=text.normalize().toLowerCase().trim().replace(/[.!?]+$/u,'').replace(/([0-9])\.\s*(?=cash|upi|bank)/,'$1 ')
 const m=/^([a-zఀ-౿]+) (?:paid|pay|gave) (.+?) (?:by )?(cash|upi|bank transfer)$/.exec(t)
 if(!m)return
 const amount=money(m[2])
 if(amount)return {name:m[1],paise:amount*100,mode:m[3].replace(' ','_')}
}
export function reviewSpeech(alternatives){
 const unique=new Map(alternatives.map(a=>[a.model.startsWith('ct2-')?'ct2':a.model,a.text]))
 const drafts=[...unique.values()].map(candidate)
 const agree=unique.size>=2&&drafts.every(d=>d&&JSON.stringify(d)===JSON.stringify(drafts[0]))
 return {decision:agree?'verify member and group':'clarify transcript',execute:false}
}
export function auditVoice(){
 const audio=read('audio-v5'),models={...read('voice-v4'),...read('voice-v5')}
 const clips=audio.map((a,i)=>{
 const reference=models.koyal.rows[i],{name,paise,mode}=reference.fields
 const alternatives=[]
 for(const [model,v] of Object.entries(models)){
 const {heard,draft,ms,error}=v.rows[i]
 const normalized=candidate(heard)
 const exact=d=>!!d&&d.name===name&&d.paise===paise&&d.mode===mode
 const text=heard.toLowerCase().replace(/(\d),(?=\d{3})/g,'$1')
 const flags={member:text.includes(name),amount:text.includes(String(paise/100)),method:text.includes(mode.replace('_',' '))}
 alternatives.push({model,text:heard,ms,error,flags,baselineDraft:exact(draft),normalized,correct:exact(normalized),failure:error?'decoder':!heard?'empty':!flags.member?'name':/[£$€]/.test(text)?'currency':(text.match(/\d+/g)||[]).length>1?'conflicting numbers':!flags.amount?'number':!flags.method?'method':!exact(normalized)?'syntax':'group and ticket absent'})
 }
 return {reference:reference.text,expected:reference.fields,audio:a,languageHint:i===3?'te':'en',source:i===4?'mixed':i===3?'Telugu':'English',groupProvided:false,referenceRouter:inspect(reference.text).plan.intent,alternatives,review:reviewSpeech(alternatives)}
 })
 const scores={}
 for(const [k,v] of Object.entries(models)){
 const rr=clips.map(c=>c.alternatives.find(x=>x.model===k))
 scores[k]={...v.scores,baselineExact:rr.filter(r=>r.baselineDraft).length,normalizedExact:rr.filter(r=>r.correct).length,incorrectCandidates:rr.filter(r=>r.normalized&&!r.correct).length}
 }
 return {clips,scores}
}
