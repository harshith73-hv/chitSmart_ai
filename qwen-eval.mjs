import {rows,labels,safeLabel} from './commercial-panel.mjs'
import fs from 'node:fs'
const file='results/qwen-eval.json',model='qwen2.5-coder:3b'
const prior=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):[]
const start=Date.now()
for(const r of rows.slice(prior.length)){
 const t=performance.now()
 const response=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',redirect:'error',signal:AbortSignal.timeout(75000),headers:{'Content-Type':'application/json'},body:JSON.stringify({
 model,stream:false,keep_alive:r===rows.at(-1)?0:'45s',options:{temperature:0,num_thread:2,num_gpu:0,num_ctx:1024,num_predict:32},
 format:{type:'object',properties:{intent:{type:'string',enum:labels}},required:['intent'],additionalProperties:false},
 system:'Classify fictional chit fund queries in English, Telugu or transliteration. Return only JSON with intent from '+labels.join(', ')+'. Incoming payments are payment_preview. Prize or auction means liftings_and_payouts. Unpaid people means pending_installments. Cancel means reset_context. Never execute or invent a payment.',
 prompt:r.text})})
 if(!response.ok)throw Error(response.statusText)
 const data=await response.json()
 prior.push({...r,actual:safeLabel(data.response),ms:performance.now()-t,tokens:data.eval_count})
 fs.writeFileSync(file,JSON.stringify(prior,null,2)+'\n')
 if(Date.now()-start>150000)break
}
console.log(prior.length,prior.filter(r=>r.intent===r.actual).length)
