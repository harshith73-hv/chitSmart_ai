import {benchmark} from './route-v5.mjs'
import {workflowsV5,richer} from './tasks-v5.mjs'
import {catalog} from './registry-v5.mjs'
import {ownerCheck,scale} from './owner-check.mjs'
import {verifyBooks} from './simulation-test.mjs'
import {safety} from './guard.mjs'
import {romanData} from './roman.mjs'
import {previousPanel} from './owner-run.mjs'
import {auditVoice} from './speech-audit.mjs'
export async function experiment(s,tick,save,read,path){
 s.v5=true;s.advanced=true;s.total=200
 tick('Safety and conversation tests')
 s.safety=safety();s.books=verifyBooks();s.ownerChecks=ownerCheck()
 s.flow=await workflowsV5()
 s.registry=catalog()
 s.diagnostics=auditVoice()
 s.scale??=[];s.large??=[]
 for(const n of [20,50,100,500]){
 tick('Group identification '+n)
 if(!s.scale.some(x=>x.groups===n))s.scale.push(scale(n))
 if(!s.large.some(x=>x.groups===n))s.large.push(richer(n))
 }
 tick('Compare routing by language')
 save(path+'dataset',{training:romanData().dev,validation:previousPanel()})
 const {model,report}=await benchmark(tick)
 Object.assign(s,report,{processed:200,passed:report.best.correct,failed:report.best.errors.length,failures:report.final.errors,current:report.best.name})
 save(path+'model',model)
}
