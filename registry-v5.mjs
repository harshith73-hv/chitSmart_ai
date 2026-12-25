import fs from 'node:fs'
import ts from 'typescript'
import {inspect} from './adapter.mjs'
const keys=JSON.parse(fs.readFileSync('archive-keys.json'))
function signature(r){
 const file=ts.createSourceFile(r.source,fs.readFileSync('src/features/'+r.source,'utf8'),ts.ScriptTarget.Latest,true)
 const fn=file.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===r.id.slice(8))
 const required=[],optional=[]
 for(const p of fn.parameters){
 const fields=p.type&&ts.isTypeLiteralNode(p.type)?p.type.members:[p]
 for(const f of fields)(p.questionToken||p.initializer||f.questionToken?optional:required).push(f.name.getText(file))
 }
 return {required,optional}
}
import {romanData} from './roman.mjs'
import {coverage} from './coverage.mjs'
const roman=`Lotus namodu chey|rendo vyaparam srushtinchu|River ki maaru|vyaparam peru marchu|laksha chitti modalupettu|nadustunna chitlu|rabooye chittilu|mugisina chitlu|chitti muginchu|rendu lakshala January chitlu|Ravi ni cherchu|Ravi Geetha ni cherchu|Ravi ni A1 lo veyyi|photo perlu chaduvu|A1 vayida aidu vandalu|vache nela enimidi vandalu|Ravi aidu vandalu nagadu ichadu|R1 nalugu vandalu cheyi|paata chellimpulu|migili unna baaki|kontam sommu jama chey|paata namodu|paata dabbu ivvu|gurthu cheyi|gurthu chese samayam marchu|Ravi ki phone cheyi|sandesam raayi|raseedu pampu|lekkalu sari chudu|lekkalu dimpu|vallani aa chittilo veyyi|cherchi namodu chey|vaddu aapu|Ravi dabbu ichadu|anumathi lekunda jama chey`.split('|')
// Bilingual descriptions for the archived API inventory, in frozen source order.
const topics=`
పునరావృత నిరోధక గుర్తింపు|punaravrutha nirodhaka gurthimpu
సహాయక వినియోగ పరిమితులు|sahayaka viniyoga parimitulu
రోజు సారాంశం|roju saramsam
బాకీ గుర్తు చేయాల్సినవారు|baaki gurthu cheyalsina varu
సందేశ తెర తెరిచిన నమోదు|sandesam terichina namodu
సమూహ సందేశ తయారీ నమోదు|samuha sandesa namodu
సమూహ ఈమెయిల్ పంపకం|samuha email pampakam
ఆదేశాల తనిఖీ|adesala tanikhi
యజమాని సమీక్ష|yajamani sameeksha
నా సభ్యత్వాలు|naa sabhyatvalu
యజమాని వ్యాపార నమోదు|vyapara namodu
ఇటీవలి మార్పులు|iteevali marpulu
చిట్టీ వడపోత ఎంపికలు|chitti vadapotha empikalu
చిట్టీ జాబితా|chitti jabita
కొత్త చిట్టీ|kotha chitti
చిట్టీ స్థితి మార్పు|chitti sthithi marpu
గ్రూపు సభ్యత్వాలు|group sabhyatvalu
సామూహిక టికెట్ నమోదు|samuha ticket namodu
భవిష్యత్ సభ్యత్వం తొలగింపు|bhavishya sabhyatvam teeyadam
పాట పునరావృత నిరోధం|paata punaravrutha nirodham
పాట మునుజూపు|paata mundu chupu
పాట నమోదు|paata namodu
పాట సవరణ|paata savarana
పాట రద్దు|paata raddu
పాట చెల్లింపు నమోదు|paata chellimpu namodu
పాట చెల్లింపు రద్దు|paata chellimpu raddu
గ్రూపు పాటలు చెల్లింపులు|group paatalu chellimpulu
పాటల సారాంశం|paatala saramsam
సభ్యుల వివరాలు|sabhyula vivaralu
సామూహిక సభ్య నమోదు|samuha sabhya namodu
సభ్యుని వివరాల సవరణ|sabhya vivarala savarana
సభ్యుని ఈమెయిల్ ఎంపికలు|email empikalu
చందా బాధ్యతల మునుజూపు|chanda badhyatala chupu
నెల చందా ప్రచురణ|nela chanda prachurana
లెక్కలో లేని టికెట్లు|lekka lo leni ticketlu
మిగిలిన టికెట్ల జోడింపు|migilina ticketlu jodinchu
వాయిదా సవరణ|vayida savarana
చందా చెల్లింపు|chanda chellimpu
చెల్లింపు రద్దు|chellimpu raddu
గ్రూపు వసూలు పట్టిక|group vasulu pattika
వసూలు సారాంశం|vasulu saramsam
సభ్యుని చెల్లింపుల చరిత్ర|sabhya chellimpula charitra
వసూళ్ల ఎగుమతి|vasulla egumati
గుర్తింపు సందేశం పునరావృత నిరోధం|sandesa punaravrutha nirodham
సందేశ ఎంపికలు|sandesa empikalu
సందేశ సమయం మార్పు|sandesa samayam marpu
వాట్సాప్ సమ్మతి|whatsapp sammathi
గడువు దాటిన సభ్యులు|gaduvu datina sabhyulu
సందేశ పంపకం నమోదు|sandesa pampakam namodu
నమూనా సందేశ చక్రం|namuna sandesa chakram
సందేశ చరిత్ర|sandesa charitra
రోజు నెల సారాంశం|roju nela saramsam
చెల్లింపు విధానాలు|chellimpu vidhanalu
బాకీ గడువు నివేదిక|baaki gaduvu nivedika
పాటల నివేదిక|paatala nivedika
సభ్యుని ఖాతా|sabhyuni khata
గ్రూపు లెక్కల ఎగుమతి|group lekkala egumati
చందా స్థితి ఎగుమతి|chanda sthiti egumati
పాట వివరాల ఎగుమతి|paata vivarala egumati
సభ్యుడి ఖాతా ఎగుమతి|sabhya khata egumati
ముద్రణ నివేదిక|mudrana nivedika`.trim().split('\n')
const specs={
 'identity.register':'registeredName','groups.create':'group installment','groups.complete':'group','groups.filter':'status','members.register':'memberId name','members.bulk':'memberList','members.enroll':'memberId group','members.ocr':'image language','cycle.configure':'group installment','cycle.advance':'installments','payment.receive':'member amount method ticket reference','payment.partial':'member amount method ticket reference','payment.correct':'reference amount method','prize.lift':'ticket amount','prize.payout':'ticket amount','contact.settings':'timeOrOff','contact.phone':'memberId','contact.email':'memberId','contact.sms':'memberId','dialogue.multiple':'steps','router.payment_preview':'member amount method','router.member_statement_lookup':'member'
}
const changes={
 'identity.register':'initialize the assigned business once',
 'groups.create':'add group with start month, category and installment',
 'groups.complete':'freeze settled group as completed',
 'members.register':'add one unique member ID','members.bulk':'add reviewed member IDs atomically',
 'members.enroll':'add member/group ticket and current due','cycle.configure':'replace current installment and eligible ticket dues',
 'cycle.advance':'archive settled cycle and open owner-configured dues',
 'payment.receive':'append receipt and reduce ticket due','payment.partial':'append partial receipt and retain balance',
 'payment.correct':'revise receipt and apply difference to current due',
 'prize.lift':'mark one ticket as cycle winner','prize.payout':'mark prize paid and reduce group funds',
 'contact.settings':'save local preview schedule only','dialogue.followup':'resolve recent IDs before applying enrollment',
 'dialogue.multiple':'commit all reviewed steps atomically','dialogue.cancel':'clear pending review and references'
}
const tested=new Set(['contact.settings','contact.phone','contact.sms','contact.email'])
export function catalog(){
 const rows=coverage().matrix,dev=romanData().dev.slice(160)
 if(keys.length!==topics.length)throw Error('Refresh archive translations')
 const entries=rows.map((r,i)=>{
 const api=!!r.source,router=r.feature==='router',id=r.id
 const j=api?keys.indexOf(id):-1
 const [te,rt]=api?topics[j].split('|'):[r.te,router?dev.find(x=>x.intent===id.slice(7)).text:roman[i]]
 const en=api?id.slice(8).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/Phase\d/g,'').trim():({'contact.phone':'preview call M1','contact.sms':'preview sms M1','contact.email':'preview email M1','contact.settings':'reminders at 09:35'})[id]||r.en
 const blocked=['blocked','verification required'].includes(r.status)
 const preview=['contact.phone','contact.sms','contact.email','contact.whatsapp','members.ocr'].includes(id)
 const write=['identity.register','groups.create','groups.complete','members.register','members.bulk','members.enroll','cycle.configure','cycle.advance','payment.receive','payment.partial','payment.correct','prize.lift','prize.payout','dialogue.followup','dialogue.multiple','contact.settings'].includes(id)
 const params=api?signature(r):null
 const required=params?.required||specs[id]?.split(' ')||[]
 const examples={en,te,romanized:rt,mixed:te+' కోసం help కావాలి'}
 const checks=r.checks+Number(tested.has(id))
 const routeChecks=router?Object.fromEntries(Object.entries(examples).map(([k,v])=>[k,inspect(v).plan.intent])):undefined
 const hits=router?Object.values(routeChecks).filter(x=>x===id.slice(7)).length:0
 return {id,feature:r.feature,intent:id.split('.')[1],examples,required,
 optional:api?params.optional:r.feature==='groups'?['amount','startMonth']:r.feature==='payment'?['paymentDate']:id==='contact.whatsapp'?['excludedMember']:[],
 context:api?'archived only':id==='dialogue.followup'?'fresh member and group':id==='identity.register'?'assigned owner':'active fictional business',
 clarification:blocked?'deny':api?'unavailable':required.length?'resolve missing or ambiguous fields before use':'clarify ambiguous scope',
 confirmation:blocked||api?'unavailable':write?'single-use review':preview?'review only':'no execution',
 operation:api?id.slice(8):id,state:changes[id]||'no ledger change',
 implementation:blocked?'unauthorized':api?'planned':router||preview?'partial':'supported',
 text:router?(hits===4?'PASS':hits?'PARTIAL':'FAIL'):checks?'PASS bounded check':'NOT TESTED',
 checks:router?4:checks,routeChecks,voice:id==='router.payment_preview'?'PARTIAL on synthetic clips':'NOT TESTED',source:r.source}
 })
 for(const [id,en,te,romanized,mixed,operation] of [
 ['members.statement','Ramesh statement','రమేష్ ఖాతా','Ramesh khata chupinchu','రమేష్ statement','read a unique member’s receipts and tickets'],
 ['reports.xlsx','export excel','రసీదుల పట్టిక దించు','rasidulu excel lo dimpu','receipts ఎక్సెల్ లో ఇవ్వు','download current and historical receipts as XLSX'],
 ['contact.readSettings','reminder settings','గుర్తుచేసే సమయం చూపు','gurthu chese samayam chupinchu','reminder వేళ చూపు','read preview schedule'],
 ['groups.previousLifts','last month liftings','గత నెల ఎవరు చిట్టీ ఎత్తారు','gatha nela evaru chitti etharu','last month చిట్టీ పాట ఎవరిది','read archived cycle winner or return unavailable'],
 ['payment.dueByValue','2 lakh group lo Ravi balance','రెండు లక్షల చిట్టీ లో రవి ఎంత కట్టాలి','rendu lakh chitti lo Ravi entha kattali','రెండు లక్షల group lo Ravi balance','resolve member and denomination or request ticket'],
 ['dialogue.navigation','go to members','సభ్యులు','members chupinchu','members చూపించు','return a simulated view name']
 ]){
 entries.push({id,feature:id.split('.')[0],intent:id.split('.')[1],examples:{en,te,romanized,mixed},required:id==='payment.dueByValue'?['member','amount']:id==='members.statement'?['member']:[],optional:[],context:'active fictional business',clarification:'ask for unique reference when ambiguous',confirmation:'read only',operation,state:'no ledger change',implementation:'partial',text:'PASS bounded check',checks:1,voice:'NOT TESTED'})
 }
 return entries
}
