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
// Back off sparse spelling windows to shorter contexts, then rank whole candidates.
const counts=new Map(),lm=new Map()
function add(table,key,v){
 if(!table.has(key))table.set(key,new Map())
 const m=table.get(key)
 m.set(v,(m.get(v)||0)+1)
}
function keys(a,i){
 const s='^^^'+a+'$$$',j=i+3
 return [0,1,2,3].map(r=>s.slice(j-r,j+r+1))
}
for(const [x,y] of train){
 const a=script(x)
 align(a,y).forEach((v,i)=>keys(a,i).forEach(k=>add(counts,k,v)))
 const t='^^'+y+'$'
 for(let i=2;i<t.length;i++)add(lm,t.slice(i-2,i),t[i])
}
const sum=m=>[...m.values()].reduce((a,b)=>a+b,0)
const totals=new Map([...lm].map(([k,v])=>[k,sum(v)]))
function predict(x,weight){
 const a=script(x)
 let beam=[['^^',0]]
 for(let i=0;i<a.length;i++){
  let probs=new Map([[a[i],1]])
  for(const k of keys(a,i)){
   const m=counts.get(k)
   if(!m)continue
   const n=sum(m)+5
   for(const [v,p] of probs)probs.set(v,5*p/n)
   for(const [v,c] of m)probs.set(v,(probs.get(v)||0)+c/n)
  }
  const next=new Map()
  for(const [v,p] of [...probs].sort((a,b)=>b[1]-a[1]).slice(0,4)){
   for(const [prefix,score] of beam){
    let text=prefix,q=score+Math.log(p)
    for(const ch of v+(i===a.length-1?'$':'')){
     const pair=text.slice(-2)
     q+=weight*Math.log(((lm.get(pair)?.get(ch)||0)+0.1)/((totals.get(pair)||0)+10))
     text+=ch
    }
    next.set(text,Math.max(next.get(text)??-Infinity,q))
   }
  }
  beam=[...next].sort((a,b)=>b[1]-a[1]).slice(0,5)
 }
 return beam.map(([t])=>t.slice(2,-1).normalize())
}
function evaluate(data,w){
 let top1=0,top5=0,length=0
 for(const [x,y] of data){
  const list=predict(x,w)
  top1+=Number(list[0]===y)
  top5+=Number(list.includes(y))
  length+=Number(list[0].length!==y.length)
 }
 return {total:data.length,top1,top5,lengthErrors:length}
}
export {predict}
if(!process.argv.includes('--context-only')){
const dev=[0,.15].map(weight=>({weight,...evaluate(valid,weight)})).sort((a,b)=>b.top1-a.top1)
const w=dev[0].weight
const result={dev,test:evaluate(test,w),names:evaluate(test.filter(r=>r[2].startsWith('AK-NE')),w)}
console.log(result)
save('results/spelling.json',result)
}
