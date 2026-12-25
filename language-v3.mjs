import {generate} from './corpus.mjs'
import assert from 'node:assert/strict'
// Each line is an operation specification followed by extra training, validation and locked evaluation clauses.
const source=`
today_collections|what came in since morning|ivvala collection mottham|పొద్దునుంచి ఎంత జమైంది|today receipts ఎంత|today cash inflow total|ఇవాళ జమ ఎంత|how much have we taken so far today|todays takings pls|ippatidaaka ivvala enni paisal vachinay|ఈ పూట వసూలైన మొత్తం చెప్పవా|today కట్టిన మొత్తం కావాలి|how much peoples paid today
monthly_collections|money received this month|nela vasoollu|ఈ మాసం జమ|month collection sum|month to date receipts|ఈ నెల వసూళ్లు ఎంత|can I get what came in during May|sum of this month's payments|ee month motham kattindi entha|నెల ఆరంభం నుంచి ఎంత వచ్చింది|April వసూలు లెక్క చెప్పు|last mnth how much received
pending_installments|list people yet to pay|evaru paisal iyale|డబ్బులు కట్టని వాళ్లు|pending dues names|who owes a balance|ఎవరి బాకీ మిగిలింది|anybody still to pay their share|who all not given installment|inka ivvani perlu cheppu anna|చందా చెల్లించాల్సిన వారు ఎవరు|balance ఉన్న members ఎవరక్కా|unsettld dues list
overdue_installments|payments past due date|late ga kattani vallu|గడువు ముగిసిన వాయిదాలు|overdue member names|instalments in arrears|తేదీ దాటిన బాకీ|who missed the due date|anything outstanding beyond deadline|gaduvu ayipoyina inka evaru kattale|ఆలస్యమైన చందాలు చూపెట్టు|due date దాటినా ఎవరు ఇవ్వలేదు|delayed instalments only
liftings_and_payouts|who won the auction|paata payment pending|పాట పాడినవాళ్ళు ఎవరు|prize money paid status|which winner awaits money|విజేతకు డబ్బు ఇచ్చామా|has anyone received their prize yet|show liftng details|chitti paadina vaadiki ichinama|పాట మొత్తం ఇంకా ఎవరికి ఇవ్వాలి|auction winner కి payout అయిందా|check disbursal of chit winnings
daily_briefing|give today's highlights|roju summary cheppu|ఇవాళ ముఖ్యాంశాలు|day briefing kavali|morning business digest|రోజంతా ఏం జరిగింది|walk me through today's activity|quick rundown for the day|ivvala emem jarigindo cheppu|నేటి వ్యాపార సారాంశం కావాలి|today ముఖ్య విషయాలు చెప్పండి|can you brief me before I start today
navigate_chit_groups|find groups by value|chitti list teeyi|కొనసాగుతున్న గ్రూపులు|January chit groups|which chits start in May|గ్రూపుల జాబితా|show groups worth 50000 starting in March 2027|any active chits left|nadusthunna chitlu enni ra|జూన్ లో మొదలయ్యే చిట్టీలు ఏవి|December లో స్టార్ట్ అయ్యే groups|go to my chits page
open_collection_sheet|bring up collection form|collection sheet teeyi|కలెక్షన్ షీట్ తెరువు|vasool register open chey|I need the daily collection grid|చందాల పట్టిక చూపు|where do I enter collections in a sheet|collections spreadsheet please|vasoolla patti chupistava|వసూళ్ల పట్టీకి తీసుకెళ్ళు|collection పట్టిక open చేయి|take me straight to the collections register
payment_methods_report|how much by each method|cash upi split cheppu|నగదు యూపీఐ విడిగా|method wise totals|compare bank and cash receipts|చెల్లింపు విధానం వారీగా మొత్తం|break receipts into cash and transfers|cash vs online how much|vidhanala vaariga vachindi entha|ఏ పద్ధతిలో ఎంత కట్టారు|UPI లో ఎంత cash లో ఎంత|modewise collection breakup
open_payment_history|list past transactions|receiptlu chupinchu|పాత చెల్లింపులు|payment log teeyi|old payment records|గత రసీదులు|let me look back at earlier payments|where are all the receipts|mundu kattina payments evi|ఇంతకుముందు కట్టిన వివరాలు|previous payments చూపించండి|need transaction timeline
open_import_export|download data as csv|file export kavali|ఫైలుగా సేవ్ చెయ్యి|excel lo records|where is data import|ఎక్సెల్ డౌన్లోడ్|can I take a copy of these records|put data into an excel file|records ni bayataki ela teesedi|దిగుమతి ఎంపిక చూపించు|CSV గా వివరాలు ఇవ్వు|go to the upload and download page
open_audit|who changed the data|audit trail teeyi|ఎవరు ఏం మార్చారు|edit log chupinchu|history of edits|మార్పుల నమోదు|can I see who edited this entry|show actions by users|evaru em marcharo cheppu|మార్పు చేసిన వ్యక్తి ఎవరు|last edit ఎవరు చేశారు|where is the activity log
open_reports|accounting reports|reports ki po|ఆర్థిక నివేదికలు|finance report teeyi|open report centre|లెక్కల నివేదిక చూపించు|show me financial performance reports|where do I see my reports|lekka reportlu ekkada|వ్యాపార నివేదికల పేజీ|finance నివేదికలు కావాలి|go to statements and reports
open_members|who joined|members perlu|సభ్యులు ఎవరు|show member names|who signed up|సభ్యత్వ జాబితా|take me to the subscriber directory|how many members do we have|mana daggara evaru join ayyaru|నమోదైన వారి పేర్లు చెప్పండి|members అందరినీ చూపు|list registered people
member_statement_lookup|Anitha account statement|Sita khaata|రమేష్ లెక్క చెప్పు|Ravi ledger kavali|show Anitha's statement|సురేష్ ఖాతా వివరాలు|what does Ravi's ledger show|bring up the statement for Uma|anitha kattina mottam chupiyyi|లక్ష్మి జమ ఖర్చుల వివరాలు|Suresh ఖాతా చూపు|need account summary for Gita
open_overview|go home|dashboard chupiyyi|మొదటి తెర చూపు|main screen kavali|back to overview|హోమ్ కి తీసుకెళ్ళు|return me to the starting page|how is the business doing overall|modatiki vellu|ప్రధాన తెరకి వెళ్ళు|dashboard కి తిరిగి వెళ్లు|show my business at a glance
targeted_reminders|draft payment reminders|kattani vallaki sms rayi|బాకీ వాళ్లకు సందేశం రాయి|remind unpaid members|compose a dues reminder|చెల్లించమని గుర్తు చేయండి|write a polite note asking them to pay|prepare a reminder for each defaulter|baaki unnollaki gurthu cheyyava|వాయిదా కట్టమని సందేశం తయారు చెయ్యి|pending members కి message తయారు చేయి|help me nudge people who owe dues
payment_preview|record Ravi payment 600 cash|anitha 450 upi ichindi|రవి 800 నగదు ఇచ్చాడు|add receipt for Ramesh 300 cash|Anitha paid 555 cash|రమేష్ 200 యూపీఐ కట్టారు|credit 650 cash to Anitha|Ramesh paid 900 by bank transfer|ravi 150 upi lo kattindu|అనిత 350 నగదు చెల్లించింది|Ramesh 750 cash ఇచ్చాడు|received 1200 via upi from Ravi
reminder_settings|change reminder schedule|reminder settings ki po|రిమైండర్ సెట్టింగ్స్|set notification time|configure reminder timing|గుర్తు చేసే సమయం|where do I change reminder preferences|adjust automatic reminder time|message velle time marchali|రిమైండర్లు ఎప్పుడు వెళ్ళాలో మార్చాలి|notification settings తెరవండి|manage scheduled payment alerts
reset_context|cancel my request|aapey vaddu|వద్దు ఆపేయ్|clear chat|never mind that|రద్దు చేయండి|drop what I just asked|stop this please|oddule inka cheyyaku|ఏమీ చేయొద్దు|cancel చేసెయ్|forget the previous instruction`
export function splits(){
 const base=generate().filter(r=>!r.previous)
 const out={train:[],validation:[],regression:[],holdout:[]}
 for(const {text,intent,split} of base)out[split==='test'?'regression':split].push({text,intent})
 for(const line of source.trim().split('\n')){
 const [intent,...forms]=line.split('|')
 assert.equal(forms.length,12)
 assert(base.some(r=>r.intent===intent))
 forms.forEach((text,i)=>out[i<4?'train':i<6?'validation':'holdout'].push({text,intent,...(i>=6?{cohort:['English','English','Romanized','Telugu','mixed','English'][i-6]}:{})}))
 }
 const seen=new Set()
 for(const rows of Object.values(out))for(const {text} of rows){
 const key=text.normalize().toLowerCase().replace(/[\s\p{P}\d]/gu,'')
 assert(!seen.has(key),text);seen.add(key)
 }
 return out
}
