import {generate} from './corpus.mjs'
import {advisory} from './auto.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file='results/1798173532252-'
const read=s=>JSON.parse(fs.readFileSync(file+s+'.json'))
const model=read('model'),report=read('report'),rows=generate()
assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'),report.hash)
const singles=rows.filter(r=>!r.previous)
const grams=s=>{
 const t=s.normalize().toLowerCase().replace(/[\p{P}\s\d]/gu,'')
 return new Set(Array.from({length:t.length-2},(_,i)=>t.slice(i,i+3)))
}
let max=0
for(const a of singles)for(const b of singles)if(a.split!==b.split){
 const x=grams(a.text),y=grams(b.text)
 max=Math.max(max,2*x.intersection(y).size/(x.size+y.size))
}
console.log('Maximum cross-split clause trigram Dice',max)
assert(max<.85)
for(const split of ['validation','test']){
 const actual=rows.filter(r=>r.split===split&&advisory(model,r.text).intent===r.intent).length
 assert.equal(actual,split==='test'?report.final.correct:report.best.correct)
 console.log(split,actual)
}
