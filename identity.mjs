import {script} from './greedy.mjs'

const normalize=s=>s.normalize().trim().toLowerCase()
const sound=s=>normalize(s).replace(/ph/g,'f').replace(/sh/g,'s').replace(/[aeiou]+/g,'a').replace(/(.)\1+/g,'$1')

// Only verified host fields can unlock a read. Context merely orders suggestions.
export function identify({members,tickets},{name='',variants=[],group,ticket,member,previous}){
 const query=normalize(name)
 const forms=new Set(variants.map(normalize))
 if(/^[a-z]+$/.test(query))forms.add(script(query))
 const ids=Object.keys(members).filter(id=>{
  if(member!==undefined&&member!==id)return false
  if((ticket!==undefined||group!==undefined)&&!Object.entries(tickets).some(([key,t])=>
   t.member===id&&(ticket===undefined||key===ticket)&&(group===undefined||group===t.group)))return false
  const n=normalize(members[id])
  return !query||query===n||forms.has(n)||(/^[a-z]+$/.test(query)&&sound(n)===sound(query))
 }).sort((a,b)=>Number(b===previous)-Number(a===previous))
 if(ids.length===1&&(member!==undefined||ticket!==undefined)&&(!query||normalize(members[ids[0]])===query))
  return {member:ids[0]}
 return {clarify:true,suggestions:query||group||ticket?ids:[]}
}
