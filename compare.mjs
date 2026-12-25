import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const hash=createHash('sha256')
for(const p of ['spelling.mjs','greedy.mjs',...['train','valid','test'].map(x=>'private/external/'+x+'.jsonl')])hash.update(fs.readFileSync(p))
const key=hash.digest('hex')
const file='results/spelling.json'
if(!fs.existsSync(file)||JSON.parse(fs.readFileSync(file)).key!==key){
 execFileSync(process.execPath,['spelling.mjs'],{stdio:'inherit'})
 const report=JSON.parse(fs.readFileSync(file))
 fs.writeFileSync(file,JSON.stringify({...report,key},null,2)+'\n')
}else console.log('Reused spelling comparison')
