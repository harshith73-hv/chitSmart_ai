import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {splits} from './language-v3.mjs'
import {train,classify} from './linear.mjs'
import {inspect} from './adapter.mjs'
import {generate} from './corpus.mjs'
import {safety} from './guard.mjs'
import {verifyBooks} from './simulation-test.mjs'
import {advisory} from './auto.mjs'
import {probes} from './dialogue.mjs'
const baseline=JSON.parse(fs.readFileSync('results/1798173532252-model.json'))
const encoders=['multilingual-e5-small','paraphrase-multilingual-MiniLM-L12-v2','multilingual-e5-base']
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const unit=a=>a.map(x=>x/Math.sqrt(dot(a,a)))
async function encoder(name){
 const {pipeline,env}=await import('./.phase81-tools/node_modules/@huggingface/transformers/dist/transformers.node.mjs')
 env.allowRemoteModels=false
 env.localModelPath='.phase81-tools/models/'
 const pipe=await pipeline('feature-extraction','Xenova/'+name,{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:2,interOpNumThreads:1}})
 return {close:()=>pipe.dispose(),encode:async text=>Array.from((await pipe(name.startsWith('multilingual')?'query: '+text:text,{pooling:'mean',normalize:true})).data)}
}
function semantic(model,v,p){
 if(model.rules&&p.routeMode==='deterministic_rpc')return p.intent
 let top=-Infinity,result
 for(const c of model.classes){
 const score=model.mean*dot(v,c.center)+(1-model.mean)*Math.max(...c.examples.map(x=>dot(v,x)))
 if(score>top){top=score;result=c.intent}
 }
 return result
}
export async function predictor(model){
 if(model.config&&model.lang)return (await import('./route-v5.mjs')).routed(model)
 if(model.regionalMode){
 const {e5,route}=await import('./roman.mjs')
 const base=await predictor(e5)
 return {close:base.close,predict:async text=>route(text,model.weights,model.regionalMode,await base.predict(text))}
 }
 const e=model.encoder?await encoder(model.encoder):null
 return {close:async()=>e?.close(),predict:async text=>{
 const p=inspect(text).plan
 if(e)return semantic(model,await e.encode(text),p)
 if(model.name==='legacy')return advisory(baseline,text).intent
 return classify(model.weights,text)
 }}
}
function score(rows,labels){
 const errors=[],language={},byIntent={}
 rows.forEach(({text,intent,cohort},i)=>{
 const lang=cohort||(/[\u0c00-\u0c7f]/.test(text)?(/[a-z]/i.test(text)?'mixed':'Telugu'):'Latin')
 for(const [obj,k] of [[language,lang],[byIntent,intent]]){
 const a=obj[k]??=[0,0];a[1]++;if(labels[i]===intent)a[0]++
 }
 if(labels[i]!==intent)errors.push({text,intent,actual:labels[i]})
 })
 return {total:rows.length,correct:rows.length-errors.length,accuracy:1-errors.length/rows.length,language,byIntent,errors}
}
function audit(data){
 const old=generate(),reg=data.regression
 const failures=reg.map(r=>({...r,...advisory(baseline,r.text)}))
 const misses=reg.flatMap((r,i)=>failures[i].intent===r.intent?[]:[{...r,predicted:failures[i].intent,route:failures[i].plan.intent,mode:failures[i].plan.routeMode}])
 const grams=s=>{const a=[...s.normalize().toLowerCase().replace(/[\p{P}\s\d]/gu,'')];return new Set(a.slice(2).map((_,i)=>a.slice(i,i+3).join('')))}
 const seen=[],counts={}
 let maxDice=0
 for(const [split,rows] of Object.entries(data))for(const r of rows){
 const g=grams(r.text)
 for(const [s,h] of seen)if(s!==split)maxDice=Math.max(maxDice,2*g.intersection(h).size/(g.size+h.size))
 seen.push([split,g])
 const c=counts[split]??={};c[r.intent]=(c[r.intent]||0)+1
 }
 if(maxDice>=.85)throw Error('Cross split overlap')
 return {oldRows:old.length,oldSingle:old.filter(x=>!x.previous).length,misses,maxDice,counts}
}
export async function experiment(s,tick,save,read,path){
 const data=splits(),{train:training,validation}=data
 const hash=createHash('sha256').update(JSON.stringify(data)).digest('hex')
 if(s.hash&&s.hash!==hash)throw Error('Dataset changed')
 s.hash=hash;s.total=training.length;s.advanced=true
 if(!s.audit){tick('Dataset audit');s.audit=audit(data)}
 save(path+'dataset',{train:training,validation})
 if(!s.safety){tick('Simulated books and ledger');s.books=verifyBooks();s.safety=safety()}
 s.processed=training.length
 function compare(model,labels,fitMs,ms){
 const result={name:model.name,...score(validation,labels),fitMs,pipelineMsPerRow:ms/validation.length,peakMB:Math.round(process.resourceUsage().maxRSS/1024)}
 if(!s.best||result.correct>s.best.correct){
 save(path+'model',model);s.best={name:model.name,correct:result.correct}
 s.passed=result.correct;s.failed=result.total-result.correct;s.failures=result.errors
 }
 s.history.push(result)
 console.log(result.name,result.correct)
 }
 for(const name of ['legacy','combined-logistic','char-svm',...encoders]){
 if(s.finished?.includes(name))continue
 s.current=name;tick('Train and compare')
 const start=performance.now()
 if(encoders.includes(name)){
 const e=await encoder(name),groups=new Map()
 for(const [i,r] of training.entries()){
 if(i%20===0)tick('Encode training '+i+'/'+training.length)
 if(!groups.has(r.intent))groups.set(r.intent,[])
 groups.get(r.intent).push(await e.encode(r.text))
 }
 const classes=Array.from(groups,([intent,examples])=>({intent,examples,center:unit(examples.reduce((a,b)=>a.map((x,i)=>x+b[i])))}))
 const t=performance.now(),vectors=[]
 for(const r of validation)vectors.push([await e.encode(r.text),inspect(r.text).plan])
 const encodeMs=performance.now()-t
 for(const mean of [0,.5,1])for(const rules of [false,true]){
 const model={name:name+' mean='+mean+(rules?' +rules':''),encoder:name,classes,mean,rules}
 const startScore=performance.now()
 compare(model,vectors.map(([v,p])=>semantic(model,v,p)),t-start,encodeMs+performance.now()-startScore)
 }
 await e.close()
 }else{
 const model={name}
 if(name!=='legacy')model.weights=train(training,name.split('-')[0],name==='char-svm')
 const t=performance.now(),p=await predictor(model),labels=[]
 for(const r of validation)labels.push(await p.predict(r.text))
 compare(model,labels,t-start,performance.now()-t)
 }
 ;(s.finished??=[]).push(name)
 }
 tick('Regression and locked synthetic comparison')
 const p=await predictor(read(path+'model'))
 for(const split of ['regression','holdout']){
 const rows=data[split],labels=[],start=performance.now()
 for(const r of rows)labels.push(await p.predict(r.text))
 const result=score(rows,labels)
 result.msPerRow=(performance.now()-start)/rows.length
 const legacy=score(rows,rows.map(r=>advisory(baseline,r.text).intent))
 if(split==='holdout'){s.final=result;s.before=legacy}
 else s.regression={legacy,result}
 }
 s.dialogue=await probes(p.predict)
 await p.close()
 s.current=s.best.name
}
