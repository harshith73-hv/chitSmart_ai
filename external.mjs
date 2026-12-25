import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {script} from './greedy.mjs'
const dir='private/external/'
const rows=name=>fs.readFileSync(dir+name+'.jsonl','utf8').trim().split('\n').map(JSON.parse)
const save=(name,data)=>fs.writeFileSync(name,JSON.stringify(data,null,2)+'\n')
function distance(a,b){
 const d=[Array.from({length:b.length+1},(_,i)=>i)]
 for(let i=1;i<=a.length;i++){
  const r=d[i]=[i],p=d[i-1]
  for(let j=1;j<=b.length;j++)r.push(Math.min(p[j]+1,r[j-1]+1,p[j-1]+Number(a[i-1]!==b[j-1])))
 }
 return d
}
// Align greedy output to training targets, attaching insertions to their left neighbor.
function align(a,b){
 const d=distance(a,b),labels=Array(a.length).fill('')
 let i=a.length,j=b.length
 while(i||j){
  if(i&&j&&d[i][j]===d[i-1][j-1]+Number(a[i-1]!==b[j-1]))labels[--i]=b[--j]+labels[i]
  else if(i&&d[i][j]===d[i-1][j]+1)i--
  else labels[Math.max(0,i-1)]=b[--j]+labels[Math.max(0,i-1)]
 }
 return labels
}
const train=rows('train'),valid=rows('valid'),test=rows('test')
for(const k of [0,1])assert.equal(new Set([...train,...valid,...test].map(r=>r[k])).size,45000)
const counts=new Map(),rules=new Map()
const context=(a,i,r)=>('^^'+a+'$$').slice(i+2-r,i+3+r)
for(const [x,y] of train){
 const a=script(x)
 align(a,y).forEach((v,i)=>{
  for(const r of [1,2]){
   const k=context(a,i,r)
   if(!counts.has(k))counts.set(k,new Map())
   const m=counts.get(k)
   m.set(v,(m.get(v)||0)+1)
  }
 })
}
for(const [k,m] of counts){
 const [v,n]=[...m].sort((a,b)=>b[1]-a[1])[0]
 if(n>=4&&n>=0.55*[...m.values()].reduce((a,b)=>a+b))rules.set(k,v)
}
save(dir+'rules.json',Object.fromEntries(rules))
const correct=a=>[...a].map((c,i)=>rules.get(context(a,i,2))??rules.get(context(a,i,1))??c).join('')
function score(data){
 let before=0,after=0
 for(const [x,y] of data){
  const a=script(x)
  before+=Number(a===y)
  after+=Number(correct(a)===y)
 }
 return {before,after,total:data.length}
}
const metrics={validation:score(valid),heldOut:score(test),names:score(test.filter(r=>r[2].startsWith('AK-NE')))}
console.log(metrics)
const registry=JSON.parse(fs.readFileSync('commands.json'))
assert.equal(registry.length,122)
const chats=rows('chat-train'),chatTest=rows('chat-test')
const tokens=s=>s.toLowerCase().match(/[a-z]+|[\u0c00-\u0c7f]+/g)||[]
const vocab=new Set(chats.flatMap(r=>r[2].flatMap(tokens)))
const freq=new Map()
for(const [, ,turns] of chats){
 for(const w of new Set(turns.flatMap(tokens)))freq.set(w,(freq.get(w)||0)+1)
}
// Discount generic conversation terms. Preserve original tokens, with optional spelling hints.
const expand=s=>new Set(tokens(s).flatMap(t=>/^[a-z]+$/.test(t)&&!vocab.has(t)?[t,correct(script(t))]:[t]))
const weight=t=>1/Math.sqrt(1+Math.log1p(freq.get(t)||0))
const index=registry.map(({id,intent,examples:e})=>{
 const s=Object.values(e).join(' ')
 return {id,intent,base:[...new Set(tokens(s))],terms:[...expand(s)].map(t=>[t,weight(t)])}
})
save(dir+'review-only.json',index)
const panel=JSON.parse(fs.readFileSync('results/commercial-cases.json')).cases
function rank(text,adapt){
 const query=adapt?expand(text):new Set(tokens(text))
 const ranked=index.map(r=>{
  const terms=adapt?r.terms:r.base.map(t=>[t,1])
  const sum=terms.reduce((n,[t,w])=>n+(query.has(t)?w:0),0)
  return {intent:r.intent,score:sum/Math.sqrt(terms.length||1)}
 }).sort((a,b)=>b.score-a.score)
 return ranked[0].score>ranked[1].score?ranked[0].intent:null
}
const retrieval={entries:index.length,total:panel.length,
 before:panel.filter(r=>rank(r.text,false)===r.intent).length,
 after:panel.filter(r=>rank(r.text,true)===r.intent).length}
console.log(retrieval)
const speech=JSON.parse(fs.readFileSync(dir+'speech.json'))
const words=s=>s.normalize().toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[]
const asr={}
for(const model of ['vosk','ct2-tiny']){
 let errors=0,total=0
 for(const row of speech){
  const ref=words(row.ref)
  total+=ref.length
  errors+=distance(ref,words(row[model])).at(-1).at(-1)
 }
 asr[model]={errors,total,wer:100*errors/total}
}
console.log(asr)
const sources=JSON.parse(fs.readFileSync(dir+'sources.json'))
const files=[...speech.map(r=>r.name),'english.tsv','english.jsonl','chat-test.jsonl','chat-train.jsonl','duck.whl','review-only.json','rules.json','speech.json','tel.zip','telugu-test.parquet','telugu-train.parquet','test.jsonl','test.tsv','train.jsonl','valid.jsonl'].map(name=>({
 name,bytes:fs.statSync(dir+name).size,sha256:createHash('sha256').update(fs.readFileSync(dir+name)).digest('hex')
}))
save('results/external.json',{sources,metrics,asr,files,english:rows('english').length,clips:speech.length,chat:[chats.length,chatTest.length],retrieval})
