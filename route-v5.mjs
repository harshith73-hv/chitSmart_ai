import {romanData,e5,phonetic,regional,fitRoman} from './roman.mjs'
import {ranked,train} from './linear.mjs'
import {predictor} from './semantic.mjs'
import {toolAdvice} from './decision.mjs'
import {previousPanel} from './owner-run.mjs'
import {splits} from './language-v3.mjs'
import {fresh} from './panel-v5.mjs'
import {advisory} from './auto.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const legacy=JSON.parse(fs.readFileSync('results/1798173532252-model.json'))
function signals(m,text,base){
 const raw=ranked(m.weights.raw,text),sound=ranked(m.weights.sound,phonetic(text)),lang=ranked(m.lang,text)
 return {base,raw,sound,old:advisory(legacy,text).intent,lang,regional:regional(text),script:/[ఀ-౿]/u.test(text)}
}
function choose(x,c){
 if(x.script||c.mode==='base')return x.base
 if(c.mode==='previous')return x.regional?x.raw.label:x.base
 const roman=x.lang.label==='roman'&&x.lang.margin>=c.threshold
 if(!roman&&!(x.regional&&x.lang.margin<.12))return x.base
 if(c.mode==='vote'&&x.raw.label!==x.sound.label&&x.raw.label!==x.old)return x.old===x.sound.label?x.old:x.base
 if(c.mode==='margin'&&x.raw.margin<.1&&x.old!==x.raw.label)return x.base
 return x.raw.label
}
export async function routed(m){
 const p=await predictor(e5)
 const analyze=async text=>{
 const x=signals(m,text,await p.predict(text)),label=choose(x,m.config)
 return {label,e5:x.base,regional:x.raw.label,legacy:x.old,decision:toolAdvice(text,label,[x.base,x.raw.label,x.old])}
 }
 return {close:p.close,analyze,predict:async text=>(await analyze(text)).label}
}
export async function benchmark(tick){
 const {dev}=romanData(),val=previousPanel()
 const start=performance.now()
 const langRows=dev.map(({text},i)=>({text,intent:i>=160||i<80&&i%4===2||i>=80&&i%4===1?'roman':'english'})).filter(r=>!/[ఀ-౿]/u.test(r.text))
 const m={name:'Cohort gate',lang:train(langRows,'char',true),weights:fitRoman(dev)}
 const fitMs=performance.now()-start
 const prior=[...dev,...val,...splits().holdout,...splits().validation,...splits().regression,...romanData().validation]
 const clean=s=>s.normalize().toLowerCase().replace(/[\p{P}\s\d]/gu,'')
 const grams=s=>{const a=[...clean(s)];return new Set(a.slice(2).map((_,i)=>a.slice(i,i+3).join('')))}
 const earlier=prior.map(r=>grams(r.text))
 const test=fresh.filter(({text})=>{
 const a=grams(text)
 return !earlier.some(b=>2*a.intersection(b).size/(a.size+b.size)>=.85)
 })
 assert.equal(new Set(test.map(r=>clean(r.text))).size,test.length)
 const p=await predictor(e5)
 async function encode(rows){
 const out=[]
 for(const r of rows)out.push({...r,x:signals(m,r.text,await p.predict(r.text))})
 return out
 }
 function score(rows,config){
 const language={},errors=[]
 for(const {text,intent,cohort,x} of rows){
 const actual=choose(x,config),a=language[cohort]??=[0,0];a[1]++
 if(actual===intent)a[0]++
 else errors.push({text,intent,actual,cohort})
 }
 return {config,name:config.mode+' '+(config.threshold??''),correct:rows.length-errors.length,total:rows.length,accuracy:1-errors.length/rows.length,language,errors,fitMs}
 }
 try{
 const v=await encode(val)
 const base=score(v,{mode:'base'}),prev=score(v,{mode:'previous'})
 const history=[base,prev,...['raw','margin','vote'].flatMap(mode=>[0,.1,.25,.45].map(threshold=>score(v,{mode,threshold})))]
 const eligible=history.filter(h=>Object.keys(base.language).every(k=>h.language[k][0]>=base.language[k][0]))
 const best=eligible.reduce((a,b)=>b.correct>a.correct?b:a)
 m.config=best.config
 const detectorErrors=v.filter(r=>r.x.regional!==(r.cohort==='Romanized')).map(r=>({text:r.text,lang:r.x.lang,expected:r.cohort}))
 tick('Frozen language panel')
 const t=performance.now(),encoded=await encode(test)
 const msPerRow=(performance.now()-t)/test.length
 const final=score(encoded,m.config),before=score(encoded,base.config),previous=score(encoded,prev.config)
 return {model:m,report:{history,best,detectorErrors,final,before,previous,excluded:fresh.length-test.length,msPerRow,regression:score(await encode(splits().holdout),m.config),deployment:Object.keys(before.language).every(k=>final.language[k][0]>=before.language[k][0])?'advisory only':'keep E5 default'}}
 }finally{await p.close()}
}
