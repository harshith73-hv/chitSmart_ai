import fs from 'node:fs'
import E from './.phase81-tools/node_modules/espeak-ng/dist/espeak-ng.js'
import {recognize} from './server.mjs'
import {evaluate} from './learn.js'
import {corpus,expected} from './scripts/phase81-speech-corpus.mjs'
const cases=[0,1,2].map(i=>[corpus[i][0],expected[0],fs.readFileSync('.phase81-tools/koyal600/'+i+'-0.pcm')])
for(const [i,text] of ['Anitha paid seven hundred cash','show January twenty twenty seven chit groups','Ravi paid five hundred UPI'].entries()){
 const parts=[]
 for(const phrase of text.split(/ (?=paid|chit)/)){
 const e=await E({arguments:['-v',i?'en-in+f3':'en+m2','-s',String(130+i*35),'-w','out.wav',phrase]})
 const wav=Buffer.from(e.FS.readFile('out.wav'))
 parts.push(wav.subarray(wav.indexOf('data')+8),Buffer.alloc(13000))
 }
 cases.push([text,i===1?'navigate_chit_groups':'payment_preview',Buffer.concat(parts)])
}
const advanced=process.argv.includes('--advanced')
if(advanced){
 cases.splice(0,3,...[16,20,303].map(i=>{
 const n=Math.floor(i/3)%12
 return [corpus[i%3][n],expected[n],fs.readFileSync('.phase81-tools/koyal600/'+i+'-0.pcm')]
 }))
}
const target=advanced?'results/synthetic-v3.json':'results/synthetic-v2.json'
const report=fs.existsSync(target)?JSON.parse(fs.readFileSync(target)):{}
for(const key of ['koyal','ct2-tiny','base.en','vosk','tiny',...(advanced?['koyal-trim','ct2-tiny-trim','ct2-domain']:[]),'small']){
 if(report[key])continue
 const model=key.replace('-trim','')
 const rows=[],plans=[]
 for(const [text,intent,b] of cases){
 const x=new Float32Array(Math.floor(b.length/2*16000/22050))
 let seed=98
 for(let i=0;i<x.length;i++)x[i]=b.readInt16LE(2*Math.floor(i*22050/16000))/32768+(rows.length===5?((seed=seed*16807%2147483647)/2147483647-.5)*.012:0)
 let sample=x
 if(key.endsWith('-trim')){
 const active=v=>Math.abs(v)>.025
 sample=x.slice(Math.max(0,x.findIndex(active)-1600),x.findLastIndex(active)+3200)
 const peak=sample.reduce((a,v)=>Math.max(a,Math.abs(v)),.1)
 sample=sample.map(v=>v*.9/peak)
 }
 const r=await recognize(Buffer.from(sample.buffer),model,(advanced?rows.length<2:rows.length===1||rows.length===2)?'te':'en',2)
 rows.push({text,intent,heard:r.text,ms:r.ms,peakMB:r.peakMB})
 plans.push(r.plan||{})
 }
 report[key]={rows,scores:evaluate(rows,plans).scores}
 if(advanced){
 const payments=[0,1,3,5].map(i=>plans[i].draft||{})
 const count=(k,a)=>payments.filter((p,i)=>a[i].includes(p[k])).length
 report[key].slots={total:4,name:count('name',[['రమేష్','ramesh'],['suresh','సురేష్'],['anitha'],['ravi']]),paise:count('paise',[[500000],[50000],[70000],[50000]]),mode:count('mode',[['cash'],['upi'],['cash'],['upi']]),date:Number(plans[4].startMonth===1&&plans[4].startYear===2027)}
 }
 console.log(key,report[key].scores)
 fs.writeFileSync(target,JSON.stringify(report,null,2))
}
