import {advisory,correction,reply,question} from './integration/language.mjs'
// Isolated, per-session fictional books. No classifier is connected to this parser.
import {extract,money,period} from './entities.mjs'
import {cancelled,collect,readRequest} from './conversation.mjs'
export function workshop(now=Date.now,owner='Asha',fixture){
 const registered=new Map([['Asha','Lotus'],['Dev','River'],['Meera','Delta']]).get(owner)
 if(!registered)throw Error('Unknown fictional owner')
 const books=new Map()
 let active,review,context={},pending
 if(fixture){active=registered;books.set(active,structuredClone(fixture))}
 const empty=()=>({groups:{},members:{},tickets:{},receipts:[],prizes:{},events:[],month:'2027-01',history:[]})
 function summary(b){
 const sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)
 const collected=sum(b.receipts,'amount'),paid=sum([...b.history.flatMap(h=>Object.values(h.prizes)),...Object.values(b.prizes)].filter(p=>p.paid),'amount')
 return {collected,paid,net:collected-paid,outstanding:sum(Object.values(b.tickets),'due')}
 }
 function requireThat(ok){if(!ok)throw Error('Clarify the business, unique IDs, amount or operation')}
 function available(b,group){
 const cash=b.receipts.filter(r=>b.tickets[r.id].group===group).reduce((a,r)=>a+r.amount,0)
 return [b,...b.history].reduce((a,h)=>a-(h.prizes[group]?.paid?h.prizes[group].amount:0),cash)
 }
 function execute(b,line,ctx){
 let m
 if(m=/^create group ([A-Z]\d+)(?: (?:worth|of) (.+?) starting (.+?))? installment ([1-9]\d{0,6})$/.exec(line)){
 requireThat(!b.groups[m[1]])
 const amount=m[2]?money(m[2]):null,start=m[3]?period(m[3],b.month):b.month
 requireThat(start&&(!m[2]||amount>=+m[4]))
 b.groups[m[1]]={amount,start,status:start>b.month?'future':'running',installment:+m[4]}
 ctx.group=m[1]
 }else if(m=/^complete group ([A-Z]\d+)$/.exec(line)){
 const g=m[1]
 requireThat(b.groups[g]?.status==='running'&&!Object.values(b.tickets).some(t=>t.group===g&&t.due)&&(!b.prizes[g]||b.prizes[g].paid))
 b.groups[g].status='completed'
 }else if(m=/^reminders (?:at ([01]\d|2[0-3]):([0-5]\d)|(off))$/.exec(line)){
 b.settings=m[3]?{enabled:false}:{enabled:true,time:m[1]+':'+m[2],previewOnly:true}
 }else if(m=/^register (.+)$/.exec(line)){
 for(const person of m[1].split(', ')){
 const match=/^(M\d+) ([A-Za-z\u0c00-\u0c7f]+)$/.exec(person)
 requireThat(match&&!b.members[match[1]])
 b.members[match[1]]=match[2];ctx.member=match[1]
 }
 if(m[1].includes(','))delete ctx.member
 }else if(m=/^rename (M\d+) ([A-Za-z\u0c00-\u0c7f]+)$/.exec(line)){
 requireThat(b.members[m[1]]&&b.members[m[1]]!==m[2])
 b.members[m[1]]=m[2]
 }else if(m=/^enroll (M\d+|them) in ([A-Z]\d+|that group)(?: ticket (T[1-9]\d*))?$/.exec(line)){
 const member=m[1]==='them'?ctx.member:m[1],group=m[2]==='that group'?ctx.group:m[2]
 const id=member+'/'+group+(m[3]?'/'+m[3]:'')
 requireThat(b.members[member]&&b.groups[group]?.status==='running'&&b.groups[group].installment&&!b.tickets[id])
 b.tickets[id]={member,group,due:b.groups[group].installment}
 }else if(m=/^due day ([A-Z]\d+) ([1-9]|1\d|2[0-8])$/.exec(line)){
 requireThat(b.groups[m[1]]?.status==='running')
 for(const t of Object.values(b.tickets))if(t.group===m[1])t.dueDate=b.month+'-'+m[2].padStart(2,'0')
 }else if(line==='next month'){
 requireThat(Object.keys(b.tickets).length&&summary(b).outstanding===0&&Object.values(b.prizes).every(p=>p.paid))
 b.history.push({month:b.month,groups:structuredClone(b.groups),tickets:structuredClone(b.tickets),prizes:b.prizes})
 const date=new Date(b.month+'-01T00:00:00Z')
 date.setUTCMonth(date.getUTCMonth()+1)
 b.month=date.toISOString().slice(0,7)
 for(const t of Object.values(b.tickets))delete t.dueDate
 b.prizes={}
 for(const g of Object.values(b.groups)){
 if(g.status==='future'&&g.start<=b.month)g.status='running'
 if(g.status==='running')g.installment=null
 }
 }else if(m=/^installment ([A-Z]\d+) ([1-9]\d{0,6})$/.exec(line)){
 requireThat(b.groups[m[1]]?.status==='running'&&(!b.groups[m[1]].amount||+m[2]<=b.groups[m[1]].amount)&&!b.receipts.some(r=>r.month===b.month&&b.tickets[r.id].group===m[1]))
 b.groups[m[1]].installment=+m[2]
 for(const t of Object.values(b.tickets))if(t.group===m[1])t.due=+m[2]
 }else if(m=/^pay (M\d+\/[A-Z]\d+(?:\/T[1-9]\d*)?) ([1-9]\d{0,6}) (cash|upi|bank) (R\d+)$/.exec(line)){
 const [,id,value,method,ref]=m,amount=+value
 requireThat(b.tickets[id]?.due>=amount&&!b.receipts.some(r=>r.ref===ref||r.month===b.month&&r.id===id&&r.amount===amount))
 b.tickets[id].due-=amount
 b.receipts.push({id,amount,method,ref,month:b.month})
 }else if(m=/^correct (R\d+) ([1-9]\d{0,6}) (cash|upi|bank)$/.exec(line)){
 const row=b.receipts.find(r=>r.ref===m[1])
 requireThat(row?.month===b.month&&b.groups[b.tickets[row.id].group].status==='running'&&summary(b).net+Number(m[2])>=row.amount&&b.tickets[row.id].due+row.amount>=+m[2]&&!b.receipts.some(r=>r.month===b.month&&r!==row&&r.id===row.id&&r.amount===+m[2]))
 b.tickets[row.id].due+=row.amount-Number(m[2])
 row.amount=+m[2];row.method=m[3]
 requireThat(available(b,b.tickets[row.id].group)>=0)
 }else if(m=/^lift (M\d+\/[A-Z]\d+(?:\/T[1-9]\d*)?) ([1-9]\d{0,6})$/.exec(line)){
 const t=b.tickets[m[1]]
 requireThat(t&&b.groups[t.group].status==='running'&&!b.prizes[t.group])
 b.prizes[t.group]={id:m[1],amount:+m[2],paid:false}
 }else if(m=/^payout (M\d+\/[A-Z]\d+(?:\/T[1-9]\d*)?) ([1-9]\d{0,6})$/.exec(line)){
 const p=b.prizes[b.tickets[m[1]]?.group]
 requireThat(p?.id===m[1]&&!p.paid&&p.amount===+m[2]&&available(b,b.tickets[m[1]].group)>=p.amount)
 p.paid=true
 }else throw Error('Unsupported, ambiguous or incomplete instruction')
 b.events.push(line)
 }
 function run({text,confirm}){
 const prior=review,follow=pending
 review=null;pending=null
 if(confirm){
 requireThat(!text&&prior&&prior.token===confirm&&prior.scope===active&&now()<prior.until)
 books.set(prior.name,prior.book)
 active=prior.name;context=prior.context
 return {...(prior.methodReview?{response:reply('done',prior.methodReview.lang)}:{}),confirmed:true,business:active,report:summary(prior.book)}
 }
 requireThat(typeof text==='string'&&text.length<=500)
 text=text.trim()
 if(cancelled(text)||text==='reset context'){context={};return {cancelled:true}}
 const change=/^switch business ([A-Za-z]+)$/.exec(text)
 if(change){
 context={};requireThat(change[1]===registered&&books.has(change[1]))
 active=change[1];return {business:active}
 }
 const create=/^create business ([A-Za-z]+)$/.exec(text)
 if(create)requireThat(!active&&create[1]===registered)
 else requireThat(active)
 const b=create?empty():books.get(active),ctx=create||now()>=context.until?{}:{...context}
 let dialog,methodReview
 if(!create&&!/;| then /.test(text)){
 const answer=question(text,b,follow?.until>now()&&follow.balance)
 if(answer){
 if(answer.language)pending={balance:answer.language,until:now()+60000}
 return answer
 }
 const response=readRequest(b,text)
 if(response)return structuredClone(response)
 const memory=follow?.dialog&&now()<follow.until?follow.dialog:prior?.dialog&&now()<prior.until?prior.dialog:null
 const receipt=/^(?:receipt |ref )?(R[0-9]+)$/i.exec(text)
 const request=receipt&&follow?.method&&now()<follow.until?follow.method:correction(text)
 if(request&&(!memory||/^r[0-9]+$/.test(request.who||'')||/payment/i.test(text))){
 const {who,from,to,lang}=request
 const ref=receipt?.[1].toUpperCase()||(/^r[0-9]+$/.test(who||'')?who.toUpperCase():null)
 if(!ref){
 pending={method:request,until:now()+60000}
 return {clarify:reply('receipt',lang),from,to,member:who}
 }
 const row=b.receipts.find(r=>r.ref===ref&&r.month===b.month)
 const member=b.tickets[row?.id]?.member
 if(!row||row.method!==from||who&&![ref,member,b.members[member]].some(x=>x.toLowerCase()===who))return {clarify:reply('mismatch',lang)}
 methodReview={lang,ref,member,name:b.members[member],ticket:row.id,amount:row.amount,from,to,response:reply('review',lang)}
 text='correct '+ref+' '+row.amount+' '+to
 }else if(!request&&/^[a-z]+ payment[, ]/i.test(text)&&!/;| then /i.test(text)){
 return {clarify:advisory(text).response}
 }else dialog=collect(b,text,memory)
 if(dialog?.clarify){
 if(dialog.draft)pending={dialog:structuredClone(dialog.draft),until:now()+60000}
 return dialog
 }
 }
 const query=/^(?:show |list )?(running|future|completed) groups(?: worth (.+?))?(?: starting (.+))?$/.exec(text)
 if(query){
 const [,status,value,date]=query
 const amount=value&&money(value),month=date&&period(date,b.month)
 requireThat((!value||amount)&&(!date||month))
 return Object.entries(b.groups).filter(([,g])=>g.status===status&&(!amount||g.amount===amount)&&(!month||g.start===month)).map(([id,g])=>({id,...g}))
 }
 if(text==='open overview'||text==='open import export')return {view:text.slice(5),readOnly:true}
 if(['today collections','daily briefing','overdue installments'].includes(text)){
 const today=b.month+'-15'
 const collected=b.receipts.filter(r=>(r.day||r.month+'-15')===today).reduce((s,r)=>s+r.amount,0)
 if(text==='today collections')return collected
 const overdue=Object.entries(b.tickets).filter(([,t])=>t.due>0&&t.dueDate&&t.dueDate<today).map(([id,t])=>({id,due:t.due}))
 const undated=Object.values(b.tickets).filter(t=>t.due>0&&!t.dueDate).length
 if(text==='overdue installments')return {overdue,undated}
 return {today,collected,overdue,undated,outstanding:summary(b).outstanding}
 }
 const sheet=/^collection sheet ([A-Z]\d+)$/.exec(text)
 if(sheet){
 requireThat(b.groups[sheet[1]])
 return Object.entries(b.tickets).filter(([,t])=>t.group===sheet[1]).map(([ticket,t])=>({ticket,...t,name:b.members[t.member]}))
 }
 const history=/^payment history (M\d+)$/.exec(text)
 if(history){
 requireThat(b.members[history[1]])
 return structuredClone(b.receipts.filter(r=>b.tickets[r.id].member===history[1]))
 }
 if(text==='daily monthly summary'){
 const rows=b.receipts.filter(r=>r.month===b.month)
 return {today:rows.filter(r=>!r.day||r.day===b.month+'-15').reduce((n,r)=>n+r.amount,0),month:rows.reduce((n,r)=>n+r.amount,0)}
 }
 if(text==='pending and overdue')return Object.entries(b.tickets).filter(([,t])=>t.due>0).map(([ticket,t])=>({ticket,due:t.due,status:!t.dueDate?'undated':t.dueDate<b.month+'-15'?'overdue':'pending'}))
 if(text==='payment dashboard')return {...summary(b),month:b.month,transactions:b.receipts.length}
 if(text==='liftings dashboard')return [...b.history,b].flatMap(h=>Object.entries(h.prizes).map(([group,p])=>({group,month:h.month,...p})))
 const groupLifts=/^liftings for ([A-Z]\d+)$/.exec(text)
 if(groupLifts){
 const group=groupLifts[1]
 requireThat(b.groups[group])
 return [...b.history,b].filter(h=>h.prizes[group]).map(h=>({group,month:h.month,...h.prizes[group]}))
 }
 if(text==='my memberships')return [{owner,business:active}]
 if(text==='cycle obligations')return Object.entries(b.tickets).map(([ticket,t])=>({ticket,month:b.month,installment:b.groups[t.group].installment,due:t.due}))
 if(text==='overdue reminders')return Object.entries(b.tickets).filter(([,t])=>t.due&&t.dueDate&&t.dueDate<b.month+'-15').map(([ticket,t])=>({ticket,member:t.member,due:t.due,previewOnly:true}))
 if(text==='member directory')return structuredClone(b.members)
 if(text==='group directory')return structuredClone(b.groups)
 if(text==='group filters')return {values:[...new Set(Object.values(b.groups).map(g=>g.amount).filter(Boolean))],starts:[...new Set(Object.values(b.groups).map(g=>g.start))]}
 const search=/^find member ([A-Za-z\u0c00-\u0c7f]+|M\d+)$/.exec(text)
 if(search)return Object.entries(b.members).filter(([id,name])=>id===search[1]||name.toLowerCase().includes(search[1].toLowerCase())).map(([id,name])=>({id,name}))
 if(text==='payment methods')return Object.fromEntries(['cash','upi','bank'].map(k=>[k,b.receipts.filter(r=>r.method===k).reduce((s,r)=>s+r.amount,0)]))
 if(text==='monthly collections')return b.receipts.filter(r=>r.month===b.month).reduce((s,r)=>s+r.amount,0)
 if(text==='collection sheet')return Object.entries(b.tickets).map(([ticket,t])=>({ticket,...t,name:b.members[t.member]}))
 if(text==='audit history')return [...b.events]
 if(text==='liftings and payouts')return [...b.history,b].map(h=>({month:h.month,prizes:structuredClone(h.prizes)}))
 if(text==='payment history')return structuredClone(b.receipts)
 if(text==='outstanding balances')return structuredClone(b.tickets)
 if(text==='report')return summary(b)
 if(text==='export')return structuredClone(b)
 if(text==='reminders')return Object.values(b.tickets).filter(t=>t.due).map(t=>({...t,name:b.members[t.member],previewOnly:true}))
 const draft=structuredClone(b),lines=(dialog?.line||text).split(/; | then /),resolved=[]
 if(!create)for(let line of lines){
 const answer=/^(?:ticket )?(M\d+\/[A-Z]\d+(?:\/T[1-9]\d*)?)$/.exec(line)
 let payment=extract(line)
 if(answer){
 requireThat(lines.length===1&&follow?.ids&&now()<follow.until&&follow.ids.includes(answer[1]))
 payment=follow.payment
 }
 if(payment){
 const {member,group,amount,method,month,ref}=payment
 requireThat(!month||period(month,draft.month)===draft.month)
 const ids=Object.keys(draft.tickets).filter(id=>{
 const t=draft.tickets[id]
 return (!group||group===t.group)&&(t.member===member||draft.members[t.member].toLowerCase()===member.toLowerCase())
 })
 requireThat(ids.length)
 if(!answer&&(!group||ids.length!==1)){
 requireThat(lines.length===1)
 pending={ids,payment,until:now()+60000}
 return {clarify:'Choose the exact ticket',ids:[...ids]}
 }
 line='pay '+(answer?.[1]||ids[0])+' '+amount+' '+method+' '+ref
 }
 execute(draft,line,ctx);resolved.push(line)
 }
 requireThat(Object.values(draft.groups).every(g=>g.status!=='running'||g.installment))
 if(dialog?.line)draft.receipts.at(-1).day=dialog.draft.day
 review={methodReview,scope:active,name:create?.[1]||active,book:draft,dialog:dialog?.draft,context:{...ctx,until:now()+300000},token:crypto.randomUUID(),until:now()+60000}
 return {...(methodReview?{methodReview}:{}),business:review.name,preview:text,commands:resolved,day:dialog?.draft.day,after:summary(draft),resolved:structuredClone(draft.tickets),token:review.token}
 }
 run.memberNames=()=>Object.values(books.get(active)?.members||{})
 return run
}
