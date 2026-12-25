import {lexicon,normalize} from './integration/lexicon.mjs'
const terms=new Map()
for(const [i,r] of lexicon.entries())for(const word of [...r.en,...r.te,...r.roman,...r.regional]){
 if(!terms.has(word))terms.set(word,new Set())
 terms.get(word).add(i)
}
export function features(text,weight,freq){
 const v={}
 for(const word of normalize(text).split(' ')){
  const token='^'+word+'$'
  for(let j=0;j<=token.length-3;j++){
   const k='g:'+token.slice(j,j+3)
   v[k]=(v[k]||0)+1/(1+Math.log1p(freq[word]||0)*.12)
  }
  if(weight)for(const id of terms.get(word)||[])v['sense'+id]=weight
 }
 const norm=Math.hypot(...Object.values(v))||1
 return Object.fromEntries(Object.entries(v).map(([k,n])=>[k,n/norm]))
}
export function retrieve(text,model){
 const f=features(text,model.weight,model.freq)
 const scores=new Map()
 for(const [label,v] of model.rows){
  const score=Object.entries(f).reduce((s,[k,n])=>s+n*(v[k]||0),0)
  scores.set(label,Math.max(scores.get(label)||0,score))
 }
 const [first,second]=[...scores].sort((a,b)=>b[1]-a[1])
 return {label:first[1]>.15&&first[1]-second[1]>.04?first[0]:null,similarity:first[1],execute:false}
}
