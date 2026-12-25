import fs from 'node:fs'
import assert from 'node:assert/strict'
import {generate} from './corpus.mjs'
import {features,retrieve} from './retrieval.mjs'
import {lexicon,normalize} from './integration/lexicon.mjs'
const json=p=>JSON.parse(fs.readFileSync(p))
const input=generate().filter(r=>!r.previous)
const split=s=>input.filter(x=>x.split===s)
const train=split('train'),dev=split('validation'),test=split('test')
const used=new Set(train.map(r=>normalize(r.text)))
for(const r of [...dev,...test])assert.ok(!used.has(normalize(r.text)))
const freq=Object.create(null),mixed=new Set()
for(const line of fs.readFileSync('private/external/chat-train.jsonl','utf8').trim().split('\n')){
 const [,,turns]=JSON.parse(line)
 for(const t of turns){
  const s=normalize(t)
  if(/[a-z]/.test(s)&&/[ఀ-౿]/.test(s))mixed.add(s)
  for(const w of new Set(s.split(' ')))freq[w]=(freq[w]||0)+1
 }
}
function fit(weight){
 const local=Object.create(null)
 if(weight)for(const r of train)for(const w of normalize(r.text).split(' '))if(freq[w])local[w]=freq[w]
 return {version:1,weight,freq:local,rows:train.map(r=>[r.intent,features(r.text,weight,local)])}
}
function score(data,m){
 const predictions=data.map(x=>retrieve(x.text,m).label)
 return {n:data.length,correct:data.filter((x,i)=>x.intent===predictions[i]).length,abstain:predictions.filter(x=>!x).length}
}
const base=fit(0),runs=[0,1,2].map(weight=>({weight,...score(dev,fit(weight))}))
const selected=fit([...runs].sort((a,b)=>b.correct-a.correct)[0].weight)
const labels=json('commands.json').map(x=>x.id)
assert.ok(lexicon.every(x=>labels.includes(x.tool)))
const exposed=json('results/commercial-cases.json').cases
const languages=Object.fromEntries([...new Set(exposed.map(r=>r.language))].map(l=>[l,score(exposed.filter(r=>r.language===l),selected)]))
const report={train:train.length,dev:runs,weight:selected.weight,before:score(test,base),after:score(test,selected),exposed:score(exposed,selected),languages,authored:lexicon.length,tools:new Set(lexicon.map(x=>x.tool)).size,mixed:mixed.size}
fs.writeFileSync('private/language/model-v1.json',JSON.stringify(selected))
fs.writeFileSync('results/language-model.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
