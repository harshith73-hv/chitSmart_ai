import api from './router.cjs'
import assert from 'node:assert/strict'
// Four development surfaces, two validation, two sealed synthetic test surfaces per operation.
const specs=`
today_collections|today collections|money today came|ivvala paisal entha|ఈరోజు వసూలు|how much did we take today|నేడు ఎంత వచ్చింది|give today's receipts total|ivala vasool aina sommu
monthly_collections|this month collections|monthly colecton|ee nela entha|ఈ నెల వసూలు|sum collected this month|nelaki vachina dabbu|current month intake|నెల మొత్తం ఎంత వచ్చింది
pending_installments|who didn't given money|unpaid members|inka kattale evaru|బాకీ సభ్యులు|who still owes us|pending ఎవరు|whose instalments remain unpaid|paisalu iyani valla perlu
overdue_installments|overdue dues|late installments|gaduvu daatina vallu|గడువు మీరిన బాకీలు|past due members|deadline దాటినవారు|which payments are late|time aipoyina bakilu
liftings_and_payouts|show payouts|lifting status|paata evaru paadaru|పాట చెల్లింపులు|pending prize disbursements|పేఅవుట్ వివరాలు|who lifted the chit|paata dabbu ichara
daily_briefing|daily briefing|today summary|ivala report cheppu|రోజు సారాంశం|brief me on the day|రోజు నివేదిక|today at a glance|roju vivaralu okasari
navigate_chit_groups|running chit groups|list chits|chitlu chupiyyi|చిట్టీలు చూపించు|find active groups|నడుస్తున్న చిట్టీలు|take me to group listings|mana chitteelu evi
open_collection_sheet|collection sheet|open collection register|vasool sheet kavali|వసూలు పట్టిక|show collections worksheet|వసూలు రిజిస్టర్|bring up the collection grid|vasool patram teeyi
payment_methods_report|payment methods report|cash versus UPI|mode wise entha|చెల్లింపు రకాల నివేదిక|break down receipts by method|cash UPI వివరాలు|totals per payment channel|vidhanam prakaram vasoolu
open_payment_history|payment history|old receipts|paatha payments|చెల్లింపు చరిత్ర|previous transactions|రసీదులు చూపు|bring up receipt log|kattina dabbu list
open_import_export|export records|open import export|data download chey|డేటా ఎగుమతి|save records to file|దిగుమతి తెర|where can I export data|file loki teesuko
open_audit|audit log|change history|evaru marcharu|మార్పుల చరిత్ర|show activity trail|తనిఖీ వివరాలు|trace edits in audit|marpulu chesindi evaru
open_reports|financial reports|reports page|reportlu kavali|నివేదికలు|show financial statements|రిపోర్టులు తెరువు|go to reporting area|lekka patralu
open_members|members list|show subscribers|sabhyulu evaru|సభ్యుల జాబితా|open member directory|సభ్యులు చూపు|who is enrolled|chitti sabhyula perlu
member_statement_lookup|Ravi statement|account of Ravi|Ravi lekka|రవి ఖాతా|show ledger for Ravi|రవి లెక్కలు|Ravi account statement please|Ravi jama vivaralu
open_overview|open overview|dashboard|home ki po|ముఖ్య పేజీ|return to main screen|డాష్ బోర్డ్ తెరువు|show business overview|modati page ki teesukellu
targeted_reminders|prepare reminders|remind defaulters|baaki vallaki gurthu chey|బాకీ గుర్తు చేయి|draft dues messages|రిమైండర్లు తయారు చెయ్|make individual payment nudges|kattani vallaki message rayi
payment_preview|Ramesh paid 500 cash|Anitha paid 200 upi|Ravi 300 cash lo kattadu|రమేష్ 400 నగదు కట్టారు|record Anitha 250 cash|Ramesh 600 upi ichadu|log cash receipt 350 from Ravi|Anitha 700 యూపీఐ కట్టారు
reminder_settings|reminder settings|configure reminders|reminder time marchu|గుర్తింపు సందేశాల సెట్టింగులు|manage notification preferences|రిమైండర్ సమయం|open reminder controls|gurthu chese samayam marchali
reset_context|cancel that|forget everything|vaddu aapu|రద్దు చెయ్యి|clear this conversation|ఆపేయండి|discard my request|anthaa marchipo`.trim().split('\n').map(x=>x.split('|'))
const payment=[['ramesh',500,'cash'],['anitha',200,'upi'],['ravi',300,'cash'],['రమేష్',400,'cash'],['anitha',250,'cash'],['ramesh',600,'upi'],['ravi',350,'cash'],['anitha',700,'upi']]
export function generate(){
 assert.deepEqual(specs.map(x=>x[0]).sort(),[...api.tools.keys()].sort())
 const seen=new Set(),data=[]
 for(const [split,start,end,joins] of [
 ['train',1,4,[' — no, instead ',' కాదు, ',' vaddu, ippudu ',' scratch that, what I actually need is ']],
 ['validation',5,6,[' on second thought, ',' kaadu le, ']],
 ['test',7,8,[' change of plan, ',' వద్దులే, ఇప్పుడు ']]]){
 const pool=[]
 for(const [intent,...forms] of specs){
 assert.equal(forms.length,8)
 for(let i=start-1;i<end;i++){
 const text=forms[i],key=text.toLowerCase().replace(/[\d\p{P}\s]/gu,'')
 assert(!seen.has(key),key);seen.add(key)
 const [name,rs,mode]=payment[i]
 pool.push({split,intent,text,...(intent==='payment_preview'?{fields:{name,paise:rs*100,mode}}:{})})
 }}
 data.push(...pool)
 for(const a of pool)for(const b of pool)if(a.intent!==b.intent)for(const join of joins)
 data.push({...b,text:a.text+join+b.text,previous:a.intent})
 }
 assert.equal(new Set(data.map(x=>x.text)).size,data.length)
 return data
}
