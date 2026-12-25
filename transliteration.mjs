// Diagnostic only. Greedy grapheme mapping cannot resolve unmarked vowel length.
import {romanData,e5} from './roman.mjs'
import {predictor} from './semantic.mjs'
import fs from 'node:fs'
import {script} from './greedy.mjs'
const p=await predictor(e5),summary={}
try{
 for(const [key,rows] of Object.entries(romanData())){
 if(key==='dev')continue
 const probes=[]
 for(const {text,intent} of rows){
 const converted=script(text)
 probes.push({text,converted,intent,actual:await p.predict(converted)})
 }
 summary[key]={correct:probes.filter(r=>r.intent===r.actual).length,total:rows.length,probes}
 console.log(key,summary[key].correct,rows.length)
 }
}finally{await p.close()}
const path='results/transliteration-diagnostic.json'
if(!fs.existsSync(path))fs.writeFileSync(path,JSON.stringify(summary,null,2)+'\n')
