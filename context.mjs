import {workshop} from './simulation.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {identify} from './identity.mjs'
let withheld=0,missingTarget=0
if(!process.argv.includes('--context-only'))throw Error('Use --context-only')
const {predict}=await import('./spelling.mjs')
const names=fs.readFileSync('private/external/test.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(r=>r[2].startsWith('AK-NE'))
const weight=JSON.parse(fs.readFileSync('results/spelling.json')).dev[0].weight
let baseline=0,context=0,ambiguous=0,wrong=0
for(let i=0;i<names.length;i+=50){
 const roster=names.slice(i,i+50)
 const members=Object.fromEntries(roster.map((r,j)=>['M'+j,r[1]]))
 const run=workshop(Date.now,'Asha',{members,tickets:{},receipts:[],groups:{},month:'2027-01'})
 for(const [j,[roman]] of roster.entries()){
  const candidates=predict(roman,weight)
  const eligible=candidates.filter(t=>Object.values(members).includes(t))
  const decision=identify({members,tickets:{}},{name:roman,variants:candidates})
  assert.equal(decision.member,undefined)
  if(decision.clarify)withheld++
  const match=name=>name&&run({text:name+' statement'}).member==='M'+j
  if(eligible.includes(candidates[0])&&match(candidates[0]))baseline++
  if(eligible.length>1)ambiguous++
  if(eligible.length===1){
   if(match(eligible[0]))context++
   else {
    wrong++
    if(!candidates.includes(members['M'+j]))missingTarget++
   }
  }
 }
}
assert.equal(names.length,1502)
const r={task:'fictional statement lookup',total:names.length,baseline,context,ambiguous,wrong}
assert.deepEqual(r,JSON.parse(fs.readFileSync('results/context.json')))
assert.equal(withheld,names.length)
fs.writeFileSync('results/identity.json',JSON.stringify({prior:r,missingTarget,withheld,autoSelected:0},null,2)+'\n')
console.log(r)
