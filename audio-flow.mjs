import E from './.phase81-tools/node_modules/espeak-ng/dist/espeak-ng.js'
import {trial} from './trial.mjs'
import {recognize} from './server.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const session=crypto.randomUUID(),consent=true
const file='results/audio-flow.json'
const rows=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):[]
for(const text of ['రవి ఐదు వందలు నగదు కట్టారు','అనిత ఐదు వందలు నగదు కట్టారు','Ravi ఐదు వందలు cash కట్టారు']){
 if(rows.some(r=>r.text===text))continue
 const e=await E({arguments:['-v','te','-s','140','-w','out.wav',text]})
 const w=Buffer.from(e.FS.readFile('out.wav')),b=w.subarray(w.indexOf('data')+8)
 const samples=Float32Array.from({length:Math.floor(b.length*8000/22050)},(_,i)=>b.readInt16LE(2*Math.floor(i*22050/16000))/32768)
 const expected={intent:'payment',entities:{member:text.split(' ')[0].toLowerCase(),amount:500,day:'today',method:'cash',partial:false},clarify:true}
 const r=await trial({session,step:'audio',consent,audio:Buffer.from(samples.buffer).toString('base64'),expected},recognize)
 const row={source:'synthetic',text,raw:r.raw,score:r.score,status:r.event.status,completed:false}
 if(r.score.intent&&r.score.entities&&r.event.status==='restate'){
  const ticket={'రవి':'M3/G2','అనిత':'M4/G2',ravi:'M1/G1'}[expected.entities.member]
  const review=await trial({session,step:'review',consent,text,ticket})
  const {confirm,key}=review.proposal
  const confirmed=await trial({session,step:'confirm',consent,confirm,key})
  assert.equal(confirmed.output.remaining,19500)
  row.completed=true
 }
 rows.push(row)
 fs.writeFileSync(file,JSON.stringify(rows,null,2)+'\n')
}
console.log(rows)
