import fs from 'node:fs'
import os from 'node:os'
import {createHash} from 'node:crypto'
import {generate} from './corpus.mjs'
import {safety} from './guard.mjs'
import {workflows} from './workflow.mjs'
import {inspect} from './adapter.mjs'
import {fit,predict} from './learn.js'
import {train,classify} from './linear.mjs'
const base='private/auto/'
fs.mkdirSync(base,{recursive:true})
const read=p=>JSON.parse(fs.readFileSync(base+p))
function save(p,x){
 fs.writeFileSync(base+p+'.tmp',JSON.stringify(x))
 fs.renameSync(base+p+'.tmp',base+p)
}
export function status(){
 const s=fs.existsSync(base+'state')?read('state'):{status:'idle'}
 if(s.status==='running'){
 try{process.kill(s.pid,0)}catch{s.status='interrupted'}
 }
 return {...s,versions:fs.readdirSync(base).filter(id=>/^\d+$/.test(id)&&fs.existsSync(base+id+'/report'))}
}
export function artifact(id,file){
 if(!/^\d+$/.test(String(id))||!['report','model','dataset'].includes(file))throw Error('Unknown export')
 return read(id+'/'+file)
}
export function control(action){
 if(!['pause','stop'].includes(action))throw Error('Invalid control')
 save('control',action)
}
const focus=s=>s.split(/\s+(?:no,? instead|— no, instead|కాదు,|vaddu, ippudu|scratch that, what I actually need is|on second thought,|kaadu le,|change of plan,|వద్దులే, ఇప్పుడు)\s+/i).at(-1)
export function advisory(model,input){
 const text=model.focus?focus(input):input
 const plan=inspect(text).plan
 const label=model.type==='router'?plan.intent:model.type==='nb'?predict(model.weights,text):classify(model.weights,text)
 return {intent:model.hybrid&&plan.routeMode==='deterministic_rpc'?plan.intent:label,plan}
}
async function run(){
 const previous=status()
 if(previous.status==='running')throw Error('Already running')
 const resume=process.argv.includes('--resume')
 if(resume&&!['paused','interrupted','failed'].includes(previous.status))throw Error('No resumable job')
 const s=resume?previous:{id:String(Date.now()),history:[],processed:0,failures:{},passed:0,failed:0}
 delete s.versions;delete s.error
 const path=s.id+'/'
 fs.mkdirSync(base+path,{recursive:true})
 const start=process.cpuUsage(),prior=s.cpuMs||0
 function tick(stage){
 const cpu=process.cpuUsage(),disk=fs.statfsSync('.')
 Object.assign(s,{stage,pid:process.pid,status:'running',cpuMs:prior+Math.round((cpu.user+cpu.system)/1000),peakMB:Math.round(process.resourceUsage().maxRSS/1024),freeMB:Math.round(os.freemem()/1048576),diskMB:Math.round(disk.bavail*disk.bsize/1048576)})
 if(s.freeMB<1500||s.diskMB<200)control('pause')
 const cmd=read('control')
 if(cmd)s.status=cmd==='stop'?'stopped':'paused'
 save('state',s)
 if(cmd)process.exit(0)
 }
 try{
 save('control',null)
 if(!resume&&process.argv.includes('--conversation'))s.v5=true
 if(s.v5||s.advanced||(!resume&&(process.argv.includes('--advanced')||process.argv.includes('--owner')))){
 s.advanced=true
 tick('Advanced evaluation')
 const experiment=s.v5?(await import('./experiment-v5.mjs')).experiment:s.ownerRun||process.argv.includes('--owner')?(await import('./owner-run.mjs')).ownerRun:(await import('./semantic.mjs')).experiment
 await experiment(s,tick,save,read,path)
 tick('Checkpoint')
 s.status='complete';s.stage='Complete'
 save(path+'report',s);save('state',s)
 return
 }
 tick('Generate and validate')
 const data=generate(),hash=createHash('sha256').update(JSON.stringify(data)).digest('hex')
 if(s.hash&&s.hash!==hash)throw Error('Corpus changed')
 s.hash=hash
 const rows=split=>data.filter(r=>r.split===split)
 const dev=rows('train'),val=rows('validation')
 s.total=dev.length
 save(path+'dataset',data.filter(r=>r.split!=='test'))
 if(!s.safety){tick('Ledger regression');s.workflows=workflows();s.safety=safety()}
 while(s.processed<dev.length){
 tick('Router development')
 for(const r of dev.slice(s.processed,s.processed+250)){
 const p=inspect(r.text).plan
 s.processed++
 if(p.intent===r.intent)s.passed++
 else{
 s.failed++
 const k=(r.previous?'correction':'single')+' → '+p.intent
 s.failures[k]=(s.failures[k]||0)+1
 }
 }}
 const clean=dev.map(r=>({...r,text:focus(r.text)}))
 function evaluate(model,set){
 const begin=performance.now(),errors={},fields={},hits={single:[0,0],correction:[0,0]}
 const cpu=process.cpuUsage()
 let correct=0,clarifications=0
 for(const r of set){
 const {intent:label,plan:p}=advisory(model,r.text)
 const bucket=hits[r.previous?'correction':'single']
 bucket[1]++
 if(label===r.intent){correct++;bucket[0]++}
 else errors[r.intent]=(errors[r.intent]||0)+1
 if(p.routeMode==='clarification')clarifications++
 for(const [k,v] of Object.entries(r.fields||{})){
 const f=fields[k]??=[0,0];f[1]++;if(p.draft?.[k]===v)f[0]++
 }
 }
 const elapsed=process.cpuUsage(cpu)
 return {correct,total:set.length,accuracy:correct/set.length,hits,errors,routerPaymentFields:fields,routerClarifications:clarifications,pipelineMsPerRow:(performance.now()-begin)/set.length,evaluationCpuMs:(elapsed.user+elapsed.system)/1000}
 }
 const candidates=['raw-router','raw-nb','focused-router','focused-nb','word-logistic','char-svm','combined-logistic','hybrid']
 for(const name of candidates.slice(s.history.length)){
 s.current=name;tick('Fit and validate')
 const cpu=process.cpuUsage()
 const begin=performance.now(),type=name.endsWith('router')?'router':name.endsWith('nb')?'nb':'linear'
 const model={name,type,focus:!name.startsWith('raw'),hybrid:name==='hybrid'}
 if(type==='nb')model.weights=fit(model.focus?clean:dev)
 if(type==='linear')model.weights=train(clean,name.split('-')[0],name.endsWith('svm'))
 const fitMs=performance.now()-begin
 const elapsed=process.cpuUsage(cpu)
 const result={name,fitMs,fitCpuMs:(elapsed.user+elapsed.system)/1000,...evaluate(model,val),peakMB:Math.round(process.resourceUsage().maxRSS/1024)}
 if(!s.best||result.correct>s.best.correct){
 save(path+name,model);s.best={name,correct:result.correct}
 }
 s.history.push(result)
 console.log(name,result.correct,result.total)
 }
 tick('Locked synthetic evaluation')
 const winner=read(path+s.best.name)
 save(path+'model',winner)
 s.final=evaluate(winner,rows('test'))
 tick('Save report')
 s.status='complete';s.stage='Complete';s.current=s.best.name
 save(path+'report',s);save('state',s)
 console.log(s.id,s.best,s.final.correct)
 }catch(e){s.status='failed';s.error=e.message;save('state',s);throw e}
}
if(process.argv[1]?.endsWith('auto.mjs')){
 if(['pause','stop'].includes(process.argv[2]))control(process.argv[2])
 else {
 const lock=base+'lock'
 if(fs.existsSync(lock)){
 const pid=read('lock')
 try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH')fs.unlinkSync(lock);else throw e}
 }
 fs.writeFileSync(lock,String(process.pid),{flag:'wx'})
 process.on('exit',()=>fs.unlinkSync(lock))
 run().catch(e=>{console.error(e);process.exitCode=1})
 }
}
