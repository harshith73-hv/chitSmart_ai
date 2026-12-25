import {money,period} from './entities.mjs'
const norm=s=>s.trim().toLowerCase().replace(/[?!.]+$/u,'').replace(/\s+/g,' ')
const mode=s=>({cash:'cash',upi:'upi',bank:'bank','bank transfer':'bank',నగదు:'cash',యూపీఐ:'upi'})[s]
const dates='yesterday|ninna|నిన్న|today|ivala|ఈరోజు'
const method='cash|upi|bank transfer|bank|నగదు|యూపీఐ'
const name='[a-zఀ-౿]+|m[0-9]+'
export const cancelled=t=>/^(?:(?:nenu |నేను )?(?:mundu |ముందు )?(?:cheppina |చెప్పిన )?(?:last |previous |pending )?(?:payment |చెల్లింపు )?)?(?:cancel(?: chey| చేయి| it| that)?|stop|వద్దు|రద్దు(?: చెయ్యి| చేయి)?|aapu|vaddu(?: inka aapu)?|oddu)$/iu.test(norm(t))
function groupSpec(b,s){
 const spec=/^(?:aa |ఆ )?(.+?) (?:chitti|chit|group|చిట్టీ)(?: starting (.+))?$/.exec(s)
 if(!spec)return
 const amount=money(spec[1]),date=spec[2]&&period(spec[2],b.month)
 if(!amount||spec[2]&&!date)return []
 return Object.keys(b.groups).filter(k=>{
 const g=b.groups[k]
 return g.amount===amount&&g.status==='running'&&(!date||g.start===date)
 })
}
function matches(b,who,groups){
 return Object.keys(b.tickets).filter(id=>{
 const t=b.tickets[id]
 return (!groups||groups.includes(t.group))&&b.groups[t.group].status==='running'&&(t.member.toLowerCase()===who||norm(b.members[t.member])===who)
 })
}
export function readRequest(b,text){
 const s=norm(text)
 let m
 if(m=/^(?:show |open )?([a-zఀ-౿]+|m\d+) (?:statement|account statement|ఖాతా|khata)(?: chupinchu| చూపు)?$/.exec(s)){
 const members=Object.keys(b.members).filter(k=>norm(b.members[k])===m[1]||k.toLowerCase()===m[1])
 if(members.length!==1)return {clarify:'Provide a unique member ID',members}
 const member=members[0]
 return {member,tickets:Object.entries(b.tickets).filter(([,t])=>t.member===member),receipts:b.receipts.filter(r=>b.tickets[r.id].member===member)}
 }
 if(/^(?:ee nela |ఈ నెల |this month )?(?:inka |ఇంకా )?(?:evaru kattale(?:du|dhu)?|ఎవరు కట్టలేదు|who (?:has not|hasn't) paid|unpaid members)$/.test(s))return {outstanding:Object.entries(b.tickets).filter(([,t])=>t.due>0).map(([id,t])=>({id,name:b.members[t.member],due:t.due}))}
 if(/^(?:last month|gatha nela|గత నెల) (?:evaru (?:chit|chitti) (?:etharo|ettaru)(?: chupinchu)?|liftings|ఎవరు చిట్టీ ఎత్తారు|who lifted the chit)$/.test(s)){
 const month=period('last month',b.month),h=b.history.find(x=>x.month===month)
 return {month,liftings:h?.prizes??null,available:!!h}
 }
 if(m=/^(?:show |open |go to )?(members|groups|payments|reports|సభ్యులు|చిట్టీలు|నివేదికలు)$/.exec(s))return {view:m[1],readOnly:true}
 if(m=/^(?:preview )?(call|sms|email|whatsapp) (?:for |to )?(m\d+)$/.exec(s)){
 const member=m[2].toUpperCase()
 if(!b.members[member])throw Error('Unknown member')
 return {previewOnly:true,channel:m[1],member,name:b.members[member],body:'Please review your installment statement.',sent:false}
 }
 if(m=/^(?:andariki reminders? pampu kani |remind everyone except |preview reminders except |అందరికీ గుర్తు చేయి కానీ )([a-zఀ-౿]+|m\d+)(?: ki pampaku| కి పంపకు)?$/.exec(s)){
 const excluded=Object.keys(b.members).filter(k=>norm(b.members[k])===m[1]||k.toLowerCase()===m[1])
 if(!excluded.length)return {clarify:'Identify the member to exclude'}
 return {previewOnly:true,excluded,recipients:[...new Set(Object.values(b.tickets).filter(t=>t.due&&!excluded.includes(t.member)).map(t=>t.member))],sent:false}
 }
 if(s==='reminder settings')return {settings:b.settings||{enabled:false},dispatch:false}
 if(m=/^(.+?) (?:lo|లో) ([a-zఀ-౿]+|m\d+) (?:entha kattali|ఎంత కట్టాలి|balance)$/.exec(s)){
 const groups=groupSpec(b,m[1]),ids=groups?matches(b,m[2],groups):[]
 if(ids.length!==1)return {clarify:'Specify group start month and member ID',ids}
 return {id:ids[0],due:b.tickets[ids[0]].due}
 }
}
export function collect(b,text,prior){
 const s=norm(text)
 let m,d
 if(prior){
 d={...prior}
 if(m=new RegExp('^(?:('+name+') (?:di |ది )?)?(?:('+method+') (?:kaadu|కాదు|not) )?('+method+')$').exec(s)){
 if(m[1]&&m[1]!==d.who||m[2]&&d.method&&mode(m[2])!==d.method)return {clarify:'Restate the payment and method'}
 d.method=mode(m[3])
 }else if(m=/^(?:make it|actually|amount|change amount to) (.+)$/.exec(s)){
 d.amount=money(m[1])
 }else if(m=/^(?:ticket )?(m\d+\/[a-z]\d+(?:\/t[1-9]\d*)?)$/.exec(s)){
 d.id=m[1].toUpperCase()
 }else if(m=/^(?:ref|reference) (r\d+)$/.exec(s))d.ref=m[1].toUpperCase()
 else d=null
 }
 if(!d){
 if(s.includes(' ref ')&&!s.includes(' group starting ')&&!s.includes(' chitti ')&&!s.includes(' lakh '))return
 const ref=/ ref (r\d+)$/.exec(s)
 let body=ref?s.slice(0,ref.index):s
 const spec=/ in (.+)$/.exec(body)
 if(spec)body=body.slice(0,spec.index)
 const groups=spec?groupSpec(b,spec[1]):undefined
 if(spec&&!groups)return
 m=new RegExp('^('+name+') (?:('+dates+') )?(?:(paid|gave) )?(.+?)(?: ('+method+'))?(?: (ichadu+|icchadu|ichindu|ichinadu|kattadu|kattindu|కట్టాడు|కట్టారు|ఇచ్చారు))?(?: ('+dates+'))?$').exec(body)
 if(!m||(!m[3]&&!m[6])||m[2]&&m[7])return
 const date=m[2]||m[7]
 const amount=money(m[4].replace(/\baidhu\b/g,'aidu'))
 if(!amount)return {clarify:'Restate a single exact rupee amount'}
 d={who:m[1],amount,method:mode(m[5]),groups,ref:ref?.[1].toUpperCase(),day:b.month+(/^(yesterday|ninna|నిన్న)$/.test(date)?'-14':'-15')}
 }
 const ids=matches(b,d.who,d.groups)
 if(!d.amount||!ids.length||d.id&&!ids.includes(d.id))return {clarify:'Check amount, member and group'}
 if(!d.id&&d.groups&&ids.length===1)d.id=ids[0]
 const missing=['method','id','ref'].filter(k=>!d[k])
 if(missing.length)return {clarify:'Provide '+missing.join(', '),ids,draft:d}
 return {draft:d,line:'pay '+d.id+' '+d.amount+' '+d.method+' '+d.ref}
}
