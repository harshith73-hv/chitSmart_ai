import E from './.phase81-tools/node_modules/espeak-ng/dist/espeak-ng.js'
import {recognize} from './server.mjs'
import {candidate} from './speech-audit.mjs'
import {evaluate} from './learn.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const file='results/voice-recovery.json'
const done=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{}
const refs=[['Ravi paid','five hundred cash',500],['Anitha paid','one thousand by bank transfer',1000],['Gita paid','eight hundred cash',800]]
async function audio(text,voice){
 const e=await E({arguments:['-v',voice,'-s','150','-w','out.wav',text]})
 const w=Buffer.from(e.FS.readFile('out.wav'))
 assert.equal(w.readUInt32LE(24),22050);assert.equal(w.readUInt16LE(22),1);assert.equal(w.readUInt16LE(34),16)
 return w.subarray(w.indexOf('data')+8)
}
const sinc=x=>x===0?1:Math.sin(Math.PI*x)/(Math.PI*x)
function convert(b,filter){
 const rate=16000/22050
 return Float32Array.from({length:Math.floor(b.length/2*rate)},(_,i)=>{
 const p=i/rate,j=Math.floor(p)
 if(!filter)return b.readInt16LE(j*2)/32768
 let sum=0,weight=0
 for(let k=Math.max(0,j-15);k<Math.min(b.length/2,j+17);k++){
 const d=p-k,w=sinc(d*rate*.95)*(.5+.5*Math.cos(Math.PI*d/16))
 weight+=w;sum+=b.readInt16LE(2*k)*w
 }
 return sum/weight/32768
 })
}
for(const key of ['split','continuous','filtered','alternateVoice']){
 if(done[key])continue
 const rows=[]
 for(const [a,b,n] of refs){
 const text=a+' '+b,voice=key==='alternateVoice'?'en-us':'en-in'
 const raw=key==='split'?Buffer.concat([await audio(a,voice),Buffer.alloc(22050),await audio(b,voice)]):await audio(text,voice)
 const x=convert(raw,['filtered','alternateVoice'].includes(key))
 const {text:heard,ms,peakMB}=await recognize(Buffer.from(x.buffer),'ct2-domain','en',2)
 const draft=candidate(heard),name=a.split(' ')[0].toLowerCase(),mode=b.endsWith('cash')?'cash':'bank_transfer'
 rows.push({text,heard,ms,peakMB,seconds:x.length/16000,rms:Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length),draft,exact:draft?.name===name&&draft.paise===100*n&&draft.mode===mode})
 }
 done[key]={rows,wer:evaluate(rows,rows.map(()=>({}))).scores.WER,exact:rows.filter(x=>x.exact).length}
 fs.writeFileSync(file,JSON.stringify(done,null,2)+'\n')
 console.log(key,done[key].wer,done[key].exact)
}
