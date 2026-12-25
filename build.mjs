import {build} from 'esbuild'
import fs from 'node:fs'
const dir='./src/features/ai-assistant/'
await build({stdin:{contents:"export {parseDeterministicIntent as parse} from './deterministicRouter'; export {periodFor,moneyPaise} from './language';export {tools} from './planner'",resolveDir:dir},platform:'node',bundle:true,outfile:'router.cjs',plugins:[{name:'offline',setup(b){
 b.onResolve({filter:/Api$/},a=>({path:a.path,external:true}))
}}]})
let code=fs.readFileSync('router.cjs','utf8').replace(/require\("[^"]+Api"\)/g,'Object.freeze({})')
if(/supabase\.co|require\("[^"]+Api"\)/.test(code))throw Error('network dependency')
fs.writeFileSync('router.cjs',code)
for(let name of ['conversation','safety']){
let s=fs.readFileSync('scripts/phase81-'+name+'.mjs','utf8').replace(/^import .*from 'vite';/m,"import api from '../router.cjs';const createServer=()=>({ssrLoadModule:()=>({...api,parseDeterministicIntent:api.parse}),close(){}})").replaceAll('test-results/phase81/','results/')
fs.mkdirSync('results',{recursive:true})
fs.writeFileSync('scripts/local-'+name+'.mjs',s)
}