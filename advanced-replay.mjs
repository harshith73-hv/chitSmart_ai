import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {predictor} from './semantic.mjs'
import {splits} from './language-v3.mjs'
import {verifyBooks} from './simulation-test.mjs'
const load=file=>JSON.parse(fs.readFileSync('results/'+file+'.json'))
const report=load('1798174235207-report'),data=splits()
assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),report.hash)
assert.deepEqual(verifyBooks(),report.books)
const p=await predictor(load('1798174235207-model'))
try{
 for(const [split,expected] of [['validation',report.best],['regression',report.regression.result],['holdout',report.final]]){
 let correct=0
 for(const r of data[split])correct+=Number(await p.predict(r.text)===r.intent)
 assert.equal(correct,expected.correct)
 console.log(split,correct)
 }
}finally{await p.close()}
// Literal transcript recall is separate from draft extraction. A literal match
// does not establish that the correct currency, entity or context was recognized.
const cases=[
 [/\bramesh\b|రమేష్/iu,/\b5,?000\b|five thousand|ఐదు వేలు/iu,/\bcash\b|నగదు/iu],
 [/\bsuresh\b|సురేష్/iu,/\b500\b|five hundred|ఐదు వందలు/iu,/\bupi\b|యూపీఐ/iu],
 [/\bramesh\b/iu,/\b5,?000\b|five thousand/iu,/\bcash\b/iu],
 [/\banitha\b/iu,/\b700\b|seven hundred/iu,/\bcash\b/iu],
 null,
 [/\bravi\b/iu,/\b500\b|five hundred/iu,/\bupi\b/iu]]
for(const [key,{rows}] of Object.entries(load('synthetic-v3'))){
 const hits=[0,0,0]
 rows.forEach(({heard},i)=>cases[i]?.forEach((re,j)=>hits[j]+=Number(re.test(heard))))
 console.log(key,'literal name, amount, method out of four',hits)
}
