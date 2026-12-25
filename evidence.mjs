import {normalizeSpeech} from './integration/voice.mjs'
﻿import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {interpret,tools} from './integration/domain.mjs'
import {simulator} from './integration/session.mjs'
import panel from './domain-panel.mjs'
const read=f=>fs.readFileSync(f,'utf8')
const json=f=>JSON.parse(read(f))
const digest=x=>createHash('sha256').update(x).digest('hex')
const norm=x=>x.normalize().toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim()
const root='private/evaluation-v1/'
fs.mkdirSync(root,{recursive:true})
const exposed=new Set([...panel.map(x=>x[1]),...json('commands.json').flatMap(c=>Object.values(c.examples)),...json('results/commercial-cases.json').cases.map(x=>x.text),...read('corpus.mjs').split(/[|\r\n]/)].map(norm))
for(const split of ['train','test'])for(const row of read('private/external/chat-'+split+'.jsonl').trim().split('\n'))for(const t of JSON.parse(row)[2])exposed.add(norm(t))
export function score(batch,voice=[]){
 const seen=new Set(exposed),blocked=new Set(batch.developmentSpeakers),groups=new Map(),ids=new Set(),audio=new Set()
 assert.equal(batch.version,1)
 assert.ok(Array.isArray(batch.rows)&&Array.isArray(batch.developmentSpeakers))
 const results=[]
 for(const r of batch.rows){
  assert.ok(r.source==='independent-human'&&r.consent===true&&r.reviewed===true&&r.unexposed===true)
  assert.ok(Array.isArray(r.turns)&&r.turns.length>0&&r.turns.length<=12&&r.turns.every(t=>typeof t==='string'&&norm(t)))
  assert.ok(r.language&&r.author&&!blocked.has(r.author)&&r.id&&!ids.has(r.id))
  ids.add(r.id)
  const key=r.turns.map(norm).join('|')
  assert.ok(!seen.has(key)&&!exposed.has(norm(r.turns.at(-1))),'Duplicate or exposed request')
  seen.add(key)
  const e=r.expected
  assert.ok(Object.hasOwn(tools,e.intent)&&typeof e.clarify==='boolean'&&e.entities&&typeof e.entities==='object')
  let plan
  for(const t of r.turns)plan=interpret(t,plan?.missing.includes('restate')?undefined:plan)
  const intent=plan.intent===e.intent,entities=equal(plan.entities,e.entities),clarification=(plan.action==='clarify')===e.clarify
  let task=null
  if(e.output){
   const run=simulator([batch.fixture],()=>Date.UTC(2026,11,25))(batch.fixture.owner,batch.fixture.id)
   try{
    let result
    for(const text of r.turns)result=run({text})
    task=intent&&entities&&clarification&&Object.entries(e.output).length>0&&Object.entries(e.output).every(([k,v])=>equal(result[k],v))
   }catch{task=false}
  }
  results.push({language:r.language,intent,entities,clarification,joint:intent&&entities&&clarification,task})
 }
 for(const v of voice){
  assert.ok(v.source==='microphone-pilot'&&v.consent===true&&v.speaker&&!blocked.has(v.speaker)&&v.audio)
  const hash=digest(Buffer.from(v.audio,'base64'))
  assert.ok(!audio.has(hash))
  audio.add(hash)
  const id=digest(v.speaker).slice(0,12)
  if(!groups.has(id))groups.set(id,[])
  const p=interpret(normalizeSpeech(v.outcome.raw))
  groups.get(id).push({language:v.language,intent:p.intent===v.expected.intent,entities:equal(p.entities,v.expected.entities),clarification:(p.action==='clarify')===v.expected.clarify,simulated:v.audit.some(e=>e.status==='simulated')})
 }
 const summarize=rows=>({n:rows.length,...Object.fromEntries(['intent','entities','clarification','joint','task'].map(k=>[k,rows.filter(r=>r[k]).length])),taskTotal:rows.filter(r=>r.task!==null).length})
 return {version:1,target:1000,independent:results.length?summarize(results):null,language:[...new Set(results.map(r=>r.language))].map(language=>({language,...summarize(results.filter(r=>r.language===language))})),pilotBySpeaker:Object.fromEntries(groups),microphone:audio.size,independentFinancialVoice:null}
}
if(process.argv.includes('--evaluate')){
 const path=root+'sealed.json'
 const files=fs.readdirSync(root).filter(f=>/^trial-[a-z0-9-]+\.json$/.test(f))
 const batch=fs.existsSync(path)?json(path):{version:1,developmentSpeakers:[],rows:[]}
 const report=score(batch,files.map(f=>json(root+f)))
 if(batch.rows.length){
  const lock=root+'sealed.sha256',hash=digest(read(path))
  if(fs.existsSync(lock))assert.equal(read(lock),hash,'Changed sealed set. Create a new version.')
  else fs.writeFileSync(lock,hash,{flag:'wx'})
 }
 fs.writeFileSync(root+'report.json',JSON.stringify(report,null,2))
 console.log(report.independent,report.microphone)
}
