// Sparse TF-IDF with online multiclass logistic or structured hinge loss.
function features(text,kind){
 const s=' '+text.normalize().toLowerCase()+' ',words=s.trim().split(/\s+/)
 const keys=kind==='word'?[]:Array.from({length:s.length-2},(_,i)=>'c'+s.slice(i,i+3))
 if(kind!=='char')words.forEach((w,i)=>keys.push('w'+w,'b'+(words[i-1]||'')+' '+w))
 return [...new Set(keys)]
}
function vector(m,text){
 let norm=0
 const x=[]
 for(const k of features(text,m.kind)){
 const id=m.index[k]
 if(id===undefined)continue
 const v=m.idf[id]
 norm+=v*v;x.push([id,v])
 }
 for(const pair of x)pair[1]/=Math.sqrt(norm)
 return x
}
function scores(m,x){
 const y=m.labels.map(()=>0)
 for(const [j,v] of x)for(let c=0;c<y.length;c++)y[c]+=v*m.weights[j][c]
 return y
}
export function classify(m,text){
 const y=scores(m,vector(m,text))
 return m.labels[y.indexOf(Math.max(...y))]
}
export function ranked(m,text){
 const values=scores(m,vector(m,text))
 const order=m.labels.map((label,i)=>({label,value:values[i]})).sort((a,b)=>b.value-a.value)
 return {label:order[0].label,margin:order[0].value-order[1].value}
}
export function train(rows,kind,hinge){
 const m={kind,labels:[...new Set(rows.map(r=>r.intent))],index:{},idf:[],weights:[]}
 for(const r of rows)for(const k of features(r.text,kind)){
 if(m.index[k]===undefined){m.index[k]=m.idf.length;m.idf.push(0);m.weights.push(m.labels.map(()=>0))}
 m.idf[m.index[k]]++
 }
 m.idf=m.idf.map(n=>1+Math.log((rows.length+1)/(n+1)))
 let seed=43
 const order=rows.slice()
 for(let i=order.length-1;i>0;i--){
 const j=(seed=seed*16807%2147483647)%(i+1)
 ;[order[i],order[j]]=[order[j],order[i]]
 }
 for(const r of order){
 const x=vector(m,r.text),y=scores(m,x),t=m.labels.indexOf(r.intent)
 if(hinge){
 const truth=y[t];y[t]=-Infinity
 const rival=y.indexOf(Math.max(...y))
 if(truth>=1+y[rival])continue
 for(const [j,v] of x){m.weights[j][t]+=.25*v;m.weights[j][rival]-=.25*v}
 }else{
 const exp=y.map(Math.exp),sum=exp.reduce((a,b)=>a+b)
 for(const [j,v] of x)for(let c=0;c<y.length;c++)m.weights[j][c]+=.45*v*((c===t?1:0)-exp[c]/sum)
 }
 }
 return m
}
