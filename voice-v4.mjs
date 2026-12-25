import E from './.phase81-tools/node_modules/espeak-ng/dist/espeak-ng.js'
import {recognize} from './server.mjs'
import {evaluate} from './learn.js'
import {inspect} from './adapter.mjs'
import fs from 'node:fs'
const extra=process.argv.includes('--compare')
const file=extra?'results/voice-v5.json':'results/voice-v4.json'
const results=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{}
const panel=[
 ['Ravi paid|five hundred cash','ravi',50000,'cash'],
 ['Anitha paid|one thousand by bank transfer','anitha',100000,'bank_transfer'],
 ['Ramesh paid five hundred|no actually seven hundred UPI','ramesh',70000,'upi'],
 ['లక్ష్మి|ఐదు వందలు నగదు కట్టారు','లక్ష్మి',50000,'cash'],
 ['Suresh|వెయ్యి|cash paid','suresh',100000,'cash'],
 ['Gita paid eight hundred|cash','gita',80000,'cash']]
const clips=[]
for(const [i,[text]] of panel.entries()){
 const parts=[]
 for(const chunk of text.split('|')){
 const voice=/[ఀ-౿]/u.test(chunk)?'te':'en-in'
 const e=await E({arguments:['-v',voice+(i%2?'+f3':'+m2'),'-s',String([145,165,185][i%3]),'-w','out.wav',chunk]})
 const b=Buffer.from(e.FS.readFile('out.wav'))
 parts.push(b.subarray(b.indexOf('data')+8),Buffer.alloc(i%2?30000:5000))
 }
 const raw=Buffer.concat(parts)
 let seed=2
 clips.push(Float32Array.from({length:Math.floor(raw.length*8000/22050)},(_,j)=>raw.readInt16LE(2*Math.floor(j*22050/16000))/32768+(i>=4?((seed=seed*16807%2147483647)/2147483647-.5)*.025:0)))
}
function gate(x){
 const out=[]
 let silent=0
 for(let i=0;i<x.length;i+=320){
 const f=x.slice(i,i+320),rms=Math.sqrt(f.reduce((a,v)=>a+v*v,0)/f.length)
 silent=rms<.012?silent+1:0
 if(silent<=10)for(const v of f)out.push(silent?v*.2:v)
 }
 return Float32Array.from(out)
}
if(extra)fs.writeFileSync('results/audio-v5.json',JSON.stringify(clips.map(x=>({
 rate:16000,samples:x.length,seconds:x.length/16000,finite:x.every(Number.isFinite),clipped:x.filter(v=>Math.abs(v)>=1).length,
 rms:Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length),gatedSamples:gate(x).length
})),null,2))
for(const key of extra?['vosk','base.en','tiny','small','onnx-base']:['koyal','ct2-tiny','ct2-domain','ct2-domain-gate']){
 if(results[key])continue
 let asr
 if(key==='onnx-base'){
 const {env,pipeline}=await import('./.phase81-tools/node_modules/@huggingface/transformers/dist/transformers.node.mjs')
 env.allowRemoteModels=false;env.localModelPath='.phase81-tools/models/'
 asr=await pipeline('automatic-speech-recognition','Xenova/whisper-base',{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:2,interOpNumThreads:1}})
 }
 const rows=[],plans=[]
 for(const [i,x] of clips.entries()){
 const [text,name,paise,mode]=panel[i]
 const sample=key.endsWith('gate')?gate(x):x
 const start=performance.now()
 const r=asr?await asr(sample,{language:i===3?'te':'en',task:'transcribe',max_new_tokens:48}):await recognize(Buffer.from(sample.buffer),key.replace('-gate',''),i===3?'te':'en',2).catch(e=>{
 if(!extra)throw e
 return {text:'',error:e.message}
 })
 if(asr){r.ms=performance.now()-start;r.peakMB=process.resourceUsage().maxRSS/1024;r.plan=r.text.trim()?inspect(r.text).plan:null}
 plans.push(r.plan||{})
 rows.push({text:text.replaceAll('|',' '),intent:'payment_preview',fields:{name,paise,mode},heard:r.text,ms:r.ms,peakMB:r.peakMB,draft:r.plan?.draft,error:r.error})
 }
 if(asr)await asr.dispose()
 results[key]={rows,scores:evaluate(rows,plans).scores}
 fs.writeFileSync(file,JSON.stringify(results,null,2))
 console.log(key,results[key].scores)
}
