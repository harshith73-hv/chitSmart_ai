import assert from 'node:assert/strict'
import {score} from './evidence.mjs'
import {trial} from './trial.mjs'
import {interpret} from './integration/domain.mjs'
// Isolated software controls, never written to the independent report.
const row={id:'control',source:'independent-human',reviewed:true,unexposed:true,consent:true,author:'test',language:'English',turns:['Sonal paid 731 upi','actually 734'],expected:{intent:'payment',entities:{member:'sonal',amount:734,method:'upi',partial:false,day:'today'},clarify:true}}
const batch={version:1,developmentSpeakers:[],rows:[row]}
assert.equal(score(batch).independent.joint,1)
assert.throws(()=>score({...batch,rows:[row,{...row,id:'other'}]}))
assert.throws(()=>score({...batch,developmentSpeakers:['test']}))
assert.throws(()=>score({...batch,rows:[{...row,source:'synthetic'}]}))
assert.throws(()=>score({...batch,rows:[{...row,turns:['Neha paid 3,500 bank transfer']}]}))
assert.equal(interpret('రవి ౫౦౦ నగదు కట్టారు').entities.amount,500)
const text='Ravi paid 500 cash'
const expected={intent:'payment',entities:{member:'ravi',day:'today',method:'cash',amount:500,partial:false},clarify:true}
const data=Float32Array.from({length:16000},(_,i)=>Math.sin(i/8)*.1)
const audio=Buffer.from(data.buffer).toString('base64')
const session=crypto.randomUUID(),call=input=>trial({consent:true,session,...input},async()=>({text,ms:0}))
assert.equal((await call({step:'audio',consent:false,audio})).event.status,'cancelled')
const heard=await call({step:'audio',audio,expected})
assert.equal(heard.event.status,'restate')
assert.equal(heard.score.entities,true)
const review=await call({step:'review',text,ticket:'M1/G1'})
assert.equal(review.event.status,'preview')
const {key,confirm}=review.proposal
assert.equal((await call({step:'confirm',key,confirm})).output.remaining,19500)
assert.equal((await call({step:'confirm',key,confirm})).event.status,'rejected')
const v={source:'microphone-pilot',speaker:'test',consent:true,audio,expected,outcome:heard,audit:[]}
assert.throws(()=>score(batch,[v,v]))
assert.throws(()=>score({...batch,rows:[],developmentSpeakers:['test']},[v]))
console.log('Controlled decoder, independent scorer, duplicate and speaker checks passed')
