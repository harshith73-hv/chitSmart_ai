export const version='lab-domain-2'
export const tools=Object.freeze({payment:'preview',history:'read',pending:'read',liftings:'read',payoutDue:'read',cancel:'discard',unknown:'clarify'})
const numbers=new Map()
for(const line of ['one two three four five six seven eight nine ten','oka rendu moodu naalugu aidu aaru edu enimidi tommidi padi','ఒక రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది']){
 line.split(' ').forEach((w,i)=>numbers.set(w,i+1))
}
numbers.set('aidhu',5)
const scales=new Map()
for(const [n,s] of [[100,'hundred వందలు vandalu'],[1000,'thousand velu veylu veyluu వేలు వేల vela'],[100000,'lakh lakhs laksha lakshala లక్షలు లక్షల లక్ష'],[10000000,'crore crores koti కోట్లు కోటి']]){
 for(const w of s.split(' '))scales.set(w,n)
}
export function amount(raw){
 const parts=raw.replace(/[౦-౯]/g,c=>String(c.charCodeAt(0)-0xc66)).replace(/^veyyi$|^వెయ్యి$/,'1000').replace(/^₹ */,'').split(' ')
 let total=0,limit=1e9
 while(parts.length){
  const word=parts.shift()
  const n=numbers.get(word)??(/^(?:[1-9]\d*|[1-9]\d?(?:,\d\d)*,\d{3})$/.test(word)?Number(word.replaceAll(',','')):0)
  const scale=scales.get(parts[0])??1
  if(!n||n*scale>=limit||scale>1&&n>=100)return null
  if(scale>1)parts.shift()
  total+=n*scale
  limit=scale
 }
 return total>0&&total<1e9?total:null
}
const modes=new Map([['cash','cash'],['upi','upi'],['bank transfer','bank'],['నగదు','cash'],['యూపీఐ','upi']])
const days=new Map([['ninna','yesterday'],['నిన్న','yesterday'],['yesterday','yesterday'],['today','today'],['ఈరోజు','today']])
const norm=t=>t.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ').replace(/[?。]$/,'')
const monthNames='january february march april may june july august september october november december'.split(' ')
export function interpret(text,prior){
 const answer=(intent,entities={},missing=[])=>({version,intent,entities,missing,confidence:missing.length?'clarify':'grammar',action:missing.length?'clarify':tools[intent]})
 const unknown=()=>answer('unknown',{},['restate'])
 if(typeof text!=='string'||text.length>250)return unknown()
 let s=norm(text)
 let date
 const weekdays='sunday monday tuesday wednesday thursday friday saturday'.split(' ')
 const weekday=/^(?:show |list )?(?:receipts|payments) (?:from|on) ([a-z]+)$/.exec(s)
 if(weekday&&weekdays.includes(weekday[1]))return answer('history',{day:weekday[1][0].toUpperCase()+weekday[1].slice(1)},['exact date'])
 const dated=/^(20\d\d-\d\d-\d\d) (.+)$/.exec(s)
 if(dated){
  const stamp=Date.parse(dated[1])
  if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==dated[1])return unknown()
  date=dated[1]
  s=dated[2]
  if(s==='payments')return answer('history',{day:date})
  if(!/ (paid |ichindu$|kattindu$|kattadu$|చెల్లించాడు$|కట్టారు$)/.test(s))return unknown()
  prior=null
 }
 if(/^(cancel|stop|vaddu|రద్దు)$/.test(s))return answer('cancel')
 let m
 if(m=/^(yesterday|ninna|నిన్న|today|ఈరోజు) (?:kattina |చెల్లించిన )?(?:payments?|చెల్లింపులు)(?: chupinchu| చూపు)?$/.exec(s))return answer('history',{day:days.get(m[1])})
 if(m=/^(last month|gatha nela|గత నెల) (liftings|payout due|lift chesina member ki entha ivvali|ఎంత ఇవ్వాలి)$/.exec(s))return answer(m[2]==='liftings'?'liftings':'payoutDue',{period:'previous'})
 if(m=/^(.+?) (?:chit|group|చిట్టీ)(?: starting ([a-z]+) (20\d\d))?(?: lo| లో)? (?:pending members(?: evaru)?|outstanding installments|బకాయి సభ్యులు)$/.exec(s)){
  const denomination=amount(m[1]),month=monthNames.indexOf(m[2])+1
  if(!denomination||m[2]&&!month)return unknown()
  return answer('pending',{denomination,...(month?{start:m[3]+'-'+String(month).padStart(2,'0')}:{})})
 }
 const payment=e=>answer('payment',e,['method','ticket'].filter(k=>!e[k]))
 if(prior?.intent==='payment'){
  const e={...prior.entities}
  if(m=/^(?:([a-zఀ-౿]+) )?(cash|upi|bank transfer|నగదు|యూపీఐ) (?:kaadu|కాదు|not) (cash|upi|bank transfer|నగదు|యూపీఐ)$/.exec(s)){
   if(m[1]&&m[1]!==e.member||e.method&&e.method!==modes.get(m[2])||m[2]===m[3])return unknown()
   return payment({...e,method:modes.get(m[3])})
  }
  if(modes.has(s))return payment({...e,method:modes.get(s)})
  if(m=/^ticket (m\d+\/[a-z]\d+(?:\/t\d+)?)$/.exec(s))return payment({...e,ticket:m[1].toUpperCase()})
  if(m=/^(?:actually|make it) (.+)$/.exec(s))return amount(m[1])?payment({...e,amount:amount(m[1])}):unknown()
 }
 const p=/^(?:(yesterday|ninna|నిన్న|today|ఈరోజు) )?([a-zఀ-౿]+|m\d+) (paid |part paid )?(.+?)(?: (cash|upi|bank transfer|నగదు|యూపీఐ))?(?: (ichindu|ichindi|ఇచ్చాడు|ఇచ్చింది|kattindu|kattadu|చెల్లించాడు|కట్టారు))?$/.exec(s)
 if(!p||date&&p[1]||!!p[3]===!!p[6])return unknown()
 const conflict=/^(.+?) (cash|upi|bank transfer|నగదు|యూపీఐ) (?:లేదా|leda) (cash|upi|bank transfer|నగదు|యూపీఐ)$/.exec(p[4]+(p[5]?' '+p[5]:''))
 if(conflict&&amount(conflict[1]))return answer('payment',{member:p[2],amount:amount(conflict[1])},['restate'])
 const value=amount(p[4])
 if(!value)return unknown()
 return payment({member:p[2],amount:value,partial:p[3]==='part paid ',day:date??days.get(p[1])??'today',...(p[5]?{method:modes.get(p[5])}:{})})
}
