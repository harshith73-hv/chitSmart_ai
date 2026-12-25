import {consensus,route,advisory} from './integration/language.mjs'
import {retrieve} from './retrieval.mjs'
import {trial} from './trial.mjs'
import http from 'node:http'
import {workshop} from './simulation.mjs'
import {speechReview} from './decision.mjs'
const workshops=new Map()
let advising=false
import {status,control,artifact} from './auto.mjs'
let worker
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {inspect,ledger} from './adapter.mjs'
import {trialAt,languages} from './scripts/phase81-trials.mjs'
const read=p=>JSON.parse(fs.readFileSync(p))
const models=['base.en','tiny','small','koyal','ct2-tiny','vosk','ct2-domain']
const meta={models,languages,pilot:[0,1,2,3,16,17,18,19].map(trialAt),historical:read('baseline.json'),rerun:read('results/conversation-resume.json'),slots:read('results/slots.json'),weights:read('copies.json').manifest.filter(x=>/\.(bin|onnx|mdl|fst)$/.test(x.path)&&!x.path.includes('node_modules'))}
const sessions=new Map()
const current=new Map()
let busy=false
export async function recognize(data,model,lang,threads){
 if(busy||!models.includes(model)||!['auto','en','te'].includes(lang)||![1,2,3].includes(threads)||data.length>1920000||data.length<6400||data.length%4)throw Error('Busy or invalid recording (0.1–30s)')
 busy=true
 try{return await new Promise((resolve,reject)=>{
 const p=spawn('.phase81-tools/py312/python.exe',['-B','speech.py',model,lang,String(threads)],{windowsHide:true,timeout:150000})
 let out=''
 p.stdout.on('data',s=>out+=s)
 p.stderr.resume()
 p.on('error',reject)
 p.stdin.on('error',()=>{})
 p.stdin.end(data)
 p.on('close',code=>{try{if(code)throw Error();let r=JSON.parse(out.trim().split('\n').at(-1));resolve({...r,model,lang,threads,plan:r.text?inspect(r.text).plan:null})}catch{reject(Error('Local decoder failed or timed out'))}})
 })}finally{busy=false}
}
export const server=http.createServer(async(req,res)=>{
 const host='127.0.0.1:'+server.address().port
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; media-src blob:; frame-ancestors 'none'; form-action 'none'")
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type','application/json')
 try{
 if(req.headers.host!==host)throw Error('Local only')
 if(req.method==='GET'&&['/','/app.js','/learn.js'].includes(req.url)){
 res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8')
 return res.end(fs.readFileSync(req.url==='/'?'index.html':req.url.slice(1)))}
 if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')throw Error('Local dashboard only')
 let body=''
 for await(const chunk of req.setEncoding('utf8')){body+=chunk;if(body.length>2700000)throw Error('Too large')}
 const b=JSON.parse(body)
 let result
 if(req.url==='/meta')result=meta
 else if(req.url==='/external')result={inventory:read('inventory.json'),application:read('results/language.json'),evidence:fs.existsSync('private/evaluation-v1/report.json')?read('private/evaluation-v1/report.json'):{},report:read('results/external.json'),pilot:read('results/pilot.json'),spelling:read('results/spelling.json'),audit:read('results/readiness.json'),commercial:read('results/commercial.json')}
 else if(req.url==='/readiness')result=read('results/commercial.json')
 else if(req.url==='/trial'){
 if(b.step==='audio'&&(advising||worker||busy||status().status==='running'))throw Error('Busy')
 result=await trial(b,recognize)
 }
 else if(req.url==='/language'){
 const stats=read('results/language.json')
 result={stats,dictionary:read('results/dictionary.json'),model:read('results/language-model.json')}
 }
 else if(req.url==='/lookup'){
 if(typeof b.text!=='string'||b.text.length>240)throw Error('Use a short query')
 const {lookup}=await import('./dictionary.mjs')
 result={response:advisory(b.text,b.preferred).response,suggestion:retrieve(b.text,read('private/language/model-v1.json')),matches:lookup(b.text,b.context)}
 }
 else if(req.url==='/compare-speech'){
 if(b.consent!==true||advising||worker||busy||status().status==='running')throw Error('Busy or missing consent')
 const samples=Buffer.from(b.audio,'base64'),rows=[]
 for(const [model,lang] of route(b.lang)){
 const {text,ms,peakMB}=await recognize(samples,model,lang,2)
 rows.push({text,ms,peakMB,model,lang})
 }
 const review=speechReview(rows,workshops.get(b.session)?.memberNames()||[])
 result={rows,review:review.decision==='review'?review:consensus(rows)}
 }
 else if(req.url==='/speech-review'){
 const names=workshops.get(b.session)?.memberNames()||[]
 result=speechReview(b.rows,names)
 }
 else if(req.url==='/names'){
 if(advising||worker||busy||status().status==='running')throw Error('Busy')
 busy=true
 try{result=await (await import('./review.mjs')).names(Buffer.from(b.png,'base64'),b.lang)}
 finally{busy=false}
 }
 else if(req.url==='/advice'){
 if(advising||worker||busy||status().status==='running')throw Error('Experiment in progress')
 if(!Array.isArray(b.turns)||!b.turns.length||b.turns.length>6||b.turns.some(t=>typeof t!=='string'||!t.trim()||t.length>240))throw Error('Use 1–6 lines of up to 240 characters')
 const model=artifact(b.id,'model')
 if(!artifact(b.id,'report').advanced)throw Error('Choose an advanced version')
 advising=true
 let p
 try{
 const {predictor}=await import('./semantic.mjs')
 const {dialogue}=await import('./dialogue.mjs')
 const chosen=(model.regionalMode||model.config)&&b.routing!=='auto'?(b.routing==='legacy'?{name:'legacy'}:(await import('./roman.mjs')).e5):model
 p=await predictor(chosen)
 const evidence=[]
 const reply=dialogue(p.analyze?async text=>{
 const r=await p.analyze(text);evidence.push(r);return r.label
 }:p.predict)
 result=[]
 for(const turn of b.turns)result.push(await reply(turn))
 if(p.analyze)result={turns:result,toolChecks:evidence}
 }finally{advising=false;await p?.close()}
 }
 else if(req.url==='/books'&&/^[a-f0-9-]{36}$/.test(b.session)){
 if(!workshops.has(b.session))workshops.set(b.session,workshop())
 if(/^export excel(?: (?:groups|installments|liftings|M\d+))?$/.test(b.text)&&!b.confirm){
 const book=workshops.get(b.session)({text:'export'})
 const data=await (await import('./review.mjs')).spreadsheet(book,b.text.split(' ')[2])
 result={xlsx:data.toString('base64')}
 }else result=workshops.get(b.session)(b)
 }
 else if(req.url==='/auto'){
 if(b.action==='export')result=artifact(b.id,b.file)
 else{
 if(['start','resume','advanced','owner','conversation'].includes(b.action)){
 if(advising||worker||busy||status().status==='running')throw Error('Busy')
 worker=spawn(process.execPath,['auto.mjs',...(b.action==='start'?[]:['--'+b.action])],{windowsHide:true,stdio:'ignore'})
 worker.on('exit',()=>worker=null)
 }else if(b.action)control(b.action)
 result=status()
 if(worker&&result.status!=='running')result={...result,status:'finishing'}
 }
 }
 else if(req.url==='/speech'&&(advising||worker||status().status==='running'))throw Error('Training in progress')
 else if(req.url==='/speech'&&b.consent===true)result=await recognize(Buffer.from(b.audio,'base64'),b.model,b.lang,b.threads)
 else if(req.url==='/score'&&Array.isArray(b.rows)&&b.rows.length<=500)result=b.rows.map(row=>{let ctx={};return [...(row.history||[]),row.text].map(t=>{let {plan}=inspect(t,ctx);ctx={lastIntent:plan.intent,scope:plan.scope};return plan}).at(-1)})
 else if(req.url==='/chat'&&/^[a-f0-9-]{36}$/.test(b.session)){
 const key=b.session+b.owner
 const prior=current.get(b.session)
 if(prior&&prior!==key)sessions.get(prior)({text:'cancel'})
 if(b.owner!=='Asha • Lotus')throw Error('Owner verification required')
 current.set(b.session,key)
 if(!sessions.has(key))sessions.set(key,ledger(b.owner))
 result=sessions.get(key)(b.switchOnly?{text:'cancel'}:b)
 }else throw Error('Unsupported request')
 res.end(JSON.stringify(result))
 }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}
})
if(process.argv[1]?.endsWith('server.mjs'))server.listen(Number(process.argv[2]||8787),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port))
