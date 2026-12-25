const words=new Map(Object.entries({
 one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
 ఒక:1,రెండు:2,మూడు:3,నాలుగు:4,ఐదు:5,ఆరు:6,ఏడు:7,ఎనిమిది:8,తొమ్మిది:9,పది:10,
 oka:1,rendu:2,moodu:3,naalugu:4,aidu:5,ayidu:5,aaru:6,edu:7,padi:10
}))
const units={hundred:100,వందలు:100,వంద:100,vandalu:100,thousand:1000,వేలు:1000,వెయ్యి:1000,velu:1000,lakh:100000,lakhs:100000,laksha:100000,లక్ష:100000,లక్షలు:100000}
export function money(input){
 const parts=input.toLowerCase().replace(/^₹\s*/,'').split(' ')
 let sum=0,limit=Infinity
 while(parts.length){
 const part=parts.shift()
 const digit=/^(?:[1-9]\d*|[1-9]\d?(?:,\d\d)*,\d{3}|[1-9]\d\d,\d{3})$/.test(part)
 const n=digit?Number(part.replaceAll(',','')):words.get(part)??(['వెయ్యి','వంద'].includes(part)?1:NaN)
 const u=['వెయ్యి','వంద'].includes(part)?units[part]:Object.hasOwn(units,parts[0])?units[parts.shift()]:1
 if(!Number.isSafeInteger(n)||!Number.isInteger(u)||u>=limit||n*u>=limit)return
 limit=u;sum+=n*u
 }
 if(sum>0&&sum<=9999999)return sum
}
export function period(s,current){
 if(['this month','ee nela','ఈ నెల'].includes(s))return current
 if(s==='last month'||s==='next month'){
 const d=new Date(current+'-01T00:00:00Z')
 d.setUTCMonth(d.getUTCMonth()+(s==='last month'?-1:1))
 return d.toISOString().slice(0,7)
 }
 if(/^20\d\d-(0[1-9]|1[012])$/.test(s))return s
 const m=/^([a-z]+) (20\d\d)$/i.exec(s)
 if(m){
 const index='january february march april may june july august september october november december'.split(' ').indexOf(m[1].toLowerCase())
 if(index>=0)return m[2]+'-'+String(index+1).padStart(2,'0')
 }
}
export function extract(line){
 line=line.replace(/\s+(?:rupayalu|rupees|రూపాయలు) (cash|upi|నగదు|యూపీఐ) lo kattindu /iu,' $1 kattadu ')
 const match=/^(?:record (?:partial )?payment from |received from )?([a-zఀ-౿]+|M\d+)(?: paid| gave| nunchi| నుంచి)? (.+?) (cash|upi|bank transfer|నగదు|యూపీఐ)(?: (?:ic{1,2}h(?:adu+|indu|inadu)|kattadu|కట్టారు|ఇచ్చారు))?(?: (?:in|for group) ([A-Z]\d+))?(?: for (.+?))? ref (R\d+)$/iu.exec(line)
 if(!match||!/^(?:record |received )| paid | gave | nunchi | నుంచి | (?:ic{1,2}h(?:adu+|indu|inadu)|kattadu|కట్టారు|ఇచ్చారు) /iu.test(line))return
 const [,member,raw,method,group,month,ref]=match
 const amounts=raw.split(/(?:,? (?:no actually|sorry|kaadu|కాదు) )/i).map(money)
 if(amounts.length>2||amounts.some(n=>!n))return
 const m=method.toLowerCase()
 return {member,amount:amounts.at(-1),method:({'bank transfer':'bank','నగదు':'cash','యూపీఐ':'upi'})[m]||m,group:group?.toUpperCase(),month,ref:ref.toUpperCase()}
}
