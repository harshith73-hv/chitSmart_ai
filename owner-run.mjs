import {romanData,fitRoman,route,e5,regional} from './roman.mjs'
import {predictor} from './semantic.mjs'
import {splits} from './language-v3.mjs'
import {ownerCheck,scale} from './owner-check.mjs'
import {safety} from './guard.mjs'
import {verifyBooks} from './simulation-test.mjs'
import {coverage} from './coverage.mjs'
import {advisory} from './auto.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(fs.readFileSync('results/'+name+'.json'))
const legacy=read('1798173532252-model')
const controls=`
how much have clients put in today|ఈరోజు మొత్తం వసూలెంత|ఈరోజు received ఎంత
give me June intake|పోయిన నెల ఎంత వసూలైంది|last month జమ ఎంత
anyone yet to settle|చందా ఇంకా ఎవరిది రావాలి|unpaid ఉన్నవారి list
whose deadline has passed already|గడువులో కట్టనివారు ఎవరు|overdue బాకీలు ఉన్నాయా
check prize payments due to winners|చిట్టీ ఎత్తిన వారికి ఇవ్వాల్సింది ఎంత|lifting ఎవరు తీసుకున్నారు
what happened in the business today|ఈ రోజు సంగతులు సంక్షిప్తంగా చెప్పు|daily విశేషాలు ఇవ్వు
where are the ongoing groups|ప్రస్తుతం నడిచే చిట్టీలేవి|active చిట్టీల జాబితా
go to the sheet for entering dues|వసూలు నమోదు పట్టీ చూపించు|sheet లో వసూళ్లు చూపు
compare digital receipts with currency|నగదు ఎంత బదిలీలు ఎంత|cash ఎంత bank ఎంత
can I review previous receipts|ఇచ్చిన రసీదుల వివరాలు|past చెల్లింపులు చూడాలి
download everything as a spreadsheet|దస్త్రంగా వివరాలు దించు|Excel లో దాచు
which user made changes|ఏ లెక్క ఎవరు మార్చారు|audit వివరాలు తెరువు
find the financial reporting section|లెక్కల నివేదికలు తెరువు|reports అన్నీ చూపించు
view the full membership roster|సభ్యుల పేర్లన్నీ చెప్పు|registered సభ్యుల సంఖ్య
what has Sita paid so far|గీత ఖాతా వివరాలు చూపించు|Uma statement తెరువు
get me back to the main dashboard|మొదటి పేజీకి వెళ్ళండి|home కి వెళ్ళు
compose requests for outstanding dues|డబ్బులు కట్టమని గుర్తు చెయ్యి|dues కోసం message రాయి
Anil handed over 340 in cash|రాజు 550 నగదు కట్టాడు|Gita 850 యూపీఐ ఇచ్చింది
how do I set the notification hour|సందేశాలు పంపే సమయం మార్చు|reminder సమయం పెట్టు
abandon the last action|ఇది ఇక వద్దులే|ఇది cancel చేయి`
export function previousPanel(){
 const {test}=romanData()
 return [...test.map(r=>({...r,cohort:'Romanized'})),...controls.trim().split('\n').flatMap((line,i)=>line.split('|').map((text,j)=>({text,intent:test[i*2].intent,cohort:['English','Telugu','mixed'][j]})))]
}
export async function ownerRun(s,tick,save,readRun,path){
 s.ownerRun=true;s.advanced=true
 tick('Owner isolation and safety')
 s.books=verifyBooks();s.ownerChecks=ownerCheck();s.safety=safety()
 const {matrix,...checks}=coverage()
 s.registry=matrix;s.coverage=checks
 assert.equal(new Set(s.registry.map(x=>x.id)).size,s.registry.length)
 s.voice=Object.fromEntries(Object.entries({...read('synthetic-v3'),...Object.fromEntries(Object.entries(read('voice-v4')).map(([k,v])=>['panel4 '+k,v]))}).map(([k,v])=>[k,v.scores]))
 s.scale??=[]
 for(const n of [20,50,100,500]){
 if(s.scale.some(x=>x.groups===n))continue
 tick('Scale '+n)
 s.scale.push(scale(n))
 }
 const {dev,validation,test}=romanData()
 const control=controls.trim().split('\n').flatMap((line,i)=>line.split('|').map((text,j)=>({text,intent:test[i*2].intent,cohort:['English','Telugu','mixed'][j]})))
 const final=[...test.map(r=>({...r,cohort:'Romanized'})),...control]
 const norm=s=>s.toLowerCase().normalize().replace(/[\p{P}\s\d]/gu,'')
 const all=[...dev,...validation,...final]
 const grams=text=>{const a=[...norm(text)];return new Set(a.slice(2).map((_,i)=>a.slice(i,i+3).join('')))}
 const prior=[...dev,...validation,...splits().holdout].map(r=>grams(r.text))
 s.overlap=final.flatMap(r=>{
 const g=grams(r.text)
 const similarity=Math.max(...prior.map(h=>2*g.intersection(h).size/(g.size+h.size)))
 return similarity>=.85?[{text:r.text,similarity}]:[]
 })
 assert.equal(new Set(all.map(r=>norm(r.text))).size,all.length)
 s.distinct={dev:dev.length,validation:validation.length,final:final.length,maskedFinal:new Set(final.map(r=>norm(r.text))).size}
 save(path+'dataset',{dev,validation})
 tick('Fit regional classifiers')
 const fitStart=performance.now(),weights=fitRoman(dev),fitMs=performance.now()-fitStart,p=await predictor(e5)
 const encode=async rows=>{
 const out=[]
 for(const r of rows)out.push({...r,base:await p.predict(r.text),old:advisory(legacy,r.text).intent})
 return out
 }
 const evaluate=(rows,mode)=>{
 const errors=[],language={}
 for(const r of rows){
 const actual=mode==='previous'?r.old:route(r.text,weights,mode,r.base)
 const a=language[r.cohort||'Romanized']??=[0,0];a[1]++
 if(actual===r.intent)a[0]++
 else errors.push({text:r.text,expected:r.intent,actual})
 }
 return {name:mode,correct:rows.length-errors.length,total:rows.length,accuracy:1-errors.length/rows.length,language,errors}
 }
 const val=await encode(validation)
 s.history=['legacy','raw','sound','vote','consensus','e5'].map(mode=>({...evaluate(val,mode),fitMs:['legacy','e5'].includes(mode)?0:fitMs}))
 s.best=s.history.reduce((a,b)=>b.correct>a.correct?b:a)
 s.current=s.best.name;s.total=dev.length;s.processed=dev.length;s.passed=s.best.correct;s.failed=validation.length-s.passed;s.failures=s.best.errors
 const model={name:'E5 with Romanized '+s.current,regionalMode:s.current,weights}
 save(path+'model',model)
 tick('Frozen evaluation')
 const start=performance.now(),rows=await encode(final)
 s.comparisonMsPerRow=(performance.now()-start)/rows.length
 s.final=evaluate(rows,s.current);s.before=evaluate(rows,'e5');s.previous=evaluate(rows,'previous')
 s.regression=evaluate(await encode(splits().holdout),s.current)
 s.ablation=s.history.map(x=>evaluate(rows.filter(r=>r.cohort==='Romanized'),x.name))
 s.detector={roman:test.filter(r=>regional(r.text)).length,other:control.filter(r=>regional(r.text)).length}
 await p.close()
}
