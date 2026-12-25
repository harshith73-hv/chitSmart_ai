const grams=s=>{s=' '+s.normalize().toLowerCase()+' ';return [...s].slice(2).map((_,i)=>s.slice(i,i+3))}
export function fit(rows){
 const classes=new Map(),vocab=new Set()
 for(const r of rows.filter(x=>x.split==='train')){
 if(!classes.has(r.intent))classes.set(r.intent,{n:0,total:0,counts:new Map()})
 const c=classes.get(r.intent);c.n++
 for(const g of grams(r.text)){vocab.add(g);c.total++;c.counts.set(g,(c.counts.get(g)||0)+1)}
 }
 if(classes.size<2)throw Error('Review at least two training intents')
 return {size:vocab.size,classes:[...classes].map(([label,c])=>[label,{...c,counts:Object.fromEntries(c.counts)}])}
}
export function predict(m,s){
 return m?.classes.map(([label,c])=>[label,grams(s).reduce((v,g)=>v+Math.log((1+(c.counts[g]||0))/(c.total+m.size)),Math.log(c.n))]).sort((a,b)=>b[1]-a[1])[0][0]
}
function distance(a,b){
 let d=Array.from({length:b.length+1},(_,i)=>i)
 for(const x of a){let t=[d[0]+1];b.forEach((y,j)=>t.push(Math.min(t[j]+1,d[j+1]+1,d[j]+Number(x!==y))));d=t}
 return d.at(-1)
}
export function evaluate(rows,plans,model){
 const scores={},failures=[]
 function add(key,n,total=1){let a=scores[key]??=[0,0];a[0]+=+n;a[1]+=total}
 rows.forEach((r,i)=>{
 const p=plans[i],errors=[]
 function check(key,ok){add(key,ok);if(!ok)errors.push(key)}
 check('intent',p.intent===r.intent)
 if(model)check('classifier',predict(model,r.text)===r.intent)
 const fields=Object.entries(r.fields||{})
 const matches=fields.every(([k,v])=>(p.draft||p)[k]===v)
 if(fields.length)check('entities',matches)
 for(let [k,v] of fields)if(['paise','mode','name'].includes(k))check('payment fields',p.draft?.[k]===v)
 if(r.history?.length)check('conversation final plan',matches&&p.intent===r.intent)
 if(r.block)check('no payment preview',!p.draft&&p.intent!=='payment_preview')
 if(r.heard!==undefined){
 const clean=s=>s.normalize().toLowerCase().trim().replace(/\s+/g,' ')
 const a=clean(r.text),b=clean(r.heard)
 check('exact speech',a===b)
 add('WER',distance(a.split(' '),b?b.split(' '):[]),a.split(' ').length)
 add('CER',distance([...a],[...b]),[...a].length)
 }
 if(errors.length)failures.push({text:r.text,expected:r.intent,actual:p.intent,fields:p.draft,heard:r.heard,errors})
 })
 return {scores:Object.fromEntries(Object.entries(scores).map(([k,[n,d]])=>[k,n+'/'+d+' • '+(100*n/d).toFixed(1)+'%'])),failures}
}