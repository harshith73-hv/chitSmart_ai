import {train,classify} from './linear.mjs'
import {advisory} from './auto.mjs'
import {splits} from './language-v3.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const legacy=JSON.parse(fs.readFileSync('results/1798173532252-model.json'))
export const e5=JSON.parse(fs.readFileSync('results/1798174235207-model.json'))
// Two new training clauses, validation, two frozen evaluation clauses per intent.
const bank=`
today_collections|ivvala entha vasool ayyindi|ee roju jama paisalu|ivala entha vachindi anna|eerojuki mottham enta jamaindhi|poddu nunchi iyyala enni dabbul ochchinay
monthly_collections|ee nela entha vasool|nelaki vachina paisalu|ee nela jama entha|gathanelalo mana vasulu enthaindhi|nela modati nunchi entha dabbu achindi
pending_installments|inka evaru kattaledu|baaki unna valla perlu|evaru inka paisalu ivvale|dabbulu kattani valla list kavale|baakilu migilina sabhyulevaru
overdue_installments|gaduvu daatina baakilu|late aina vaayidaalu|gaduvu minchina vaaru|time daatinaa kattani vaallu evvaru|gaduvu aipoyaka kuda ivvani sabhyulu
liftings_and_payouts|chitti paata evaru paadaru|paata dabbu ichara|evariki paata paisal ivvali|ee saari chit evaru ethukunnaru|paadina vallaki sommu ichindra
daily_briefing|ivvala mukhya vishayalu|roju vivaralu cheppu|nethi mukhyamaina vishayalu|ee roju sangatulu klupthanga cheppava|ivvaala jarigina vishayalu okasari cheppu
navigate_chit_groups|nadiche chitlu chupinchu|chitti grouplu enni|nadustunna chittilu kavali|raa mana chitla jaabitha teeyyi|inka nadise groupulu emunnay
open_collection_sheet|vasoolla sheet chupinchu|vasulu patika teeyi|collection patti kavali|vasool raase sheet ekkada undi|chandala pattika teravara
payment_methods_report|cash upi vidhanam prakaram|ye paddhatilo entha vachindi|cash tho polisthe upi entha|nagadhu online veruveruga enta jama|payment vidhanalu batti lekkalu chupettu
open_payment_history|paatha rasidulu chupinchu|kattina payments jaabitha|mundati raseedulu kavali|inthaka mundhu evarentha kattaru|rasheedula charitra okasari teesthava
open_import_export|data file lo dimpu|excel export cheyyi|file loki data kaavali|lekka mottham download chesukovali|records anni excel lo pampagalava
open_audit|marpulu chesindi evaru|evaru em marcharu|marchina vivaralu teeyi|evadu ye lekka maarchindo choodu|marpula charithra naku kaavale
open_reports|aarthika nivedikalu|lekka reports chupinchu|nivedika page teruvu|vyapara lekkala reportu ivvava|anni nivedikala daggaraki po
open_members|sabhyula perlu chupinchu|join aina valla list|mana sabhyulu enthamandi|sabyulandari perlu kaavalanna|evaru evaru cherinaru cheppu
member_statement_lookup|ravi khata chupinchu|anitha kattina lekka|suresh khaata kavali|latha ippativaraku entha kattindhi|ramu okkadi jama kharchu ivvu
open_overview|modati page ki po|mukhya tera chupinchu|home page ki vellu|mundhu screen ki theesukapo|mana vyaparam ela undho choopettu
targeted_reminders|baaki vallaki gurthu cheyi|kattani vallaku message rayi|gurthu cheyyi kattani vallaki|chanda ivvani vaariki sms raasi pettu|baaki unnavallani kattamani gurtu cheyandi
payment_preview|raju 500 cash ichadu|sita 800 upi kattindi|ramu 650 nagadu ichindu|suresh aidu vandalu icchadu cash lo|latha nunchi rendu velu upi vachinay
reminder_settings|reminder time marchali|message velle samayam pettu|gurthu chese time marchu|automatic sms eppudu vellaalo maarchu|reminder samayam ela pettali
reset_context|vaddu inka aapu|mundhu cheppindi marchipo|oddu cheyyaku|ippudu daanni aapeyyi anna|inthakumundhu adigindi pakkana pettesey`
export function romanData(){
 const dev=splits().train,validation=[],test=[]
 for(const line of bank.trim().split('\n')){
 const [intent,...forms]=line.split('|')
 assert.equal(forms.length,5);assert(dev.some(x=>x.intent===intent))
 forms.forEach((text,i)=>(i<2?dev:i===2?validation:test).push({text,intent}))
 }
 const keys=[...dev,...validation,...test].map(x=>x.text.toLowerCase().replace(/[\d\p{P}\s]/gu,''))
 assert.equal(new Set(keys).size,keys.length)
 return {dev,validation,test}
}
export const phonetic=s=>s.toLowerCase().replace(/\bic+h(?:adu+|indu|inadu)\b/g,'ichadu').replace(/(.)\1+/g,'$1').replace(/th/g,'t').replace(/dh/g,'d').replace(/ch/g,'c').replace(/sh/g,'s').replace(/w/g,'v').replace(/ee/g,'i').replace(/oo/g,'u')
export function regional(text){
 return !/[ఀ-౿]/u.test(text)&&/\b(?:[a-z]*(?:lu|la|ru|du|ndi|ndhi|ani|ina|alli|ali|ava|ayi|ay|alo|ulo|aku|ipo|uko|andi|ey|ettu|eyyi|aga|ara|uga|indhi|ina|indi|alo|tho|indru)|evar\w*|enta\w*|entha\w*|nela|inka|iv\w+|ee|ki|lo|kuda|anna|nunchi|che\w+|ra|vas\w+|ba\w*ki\w*|mar\w+|chitlu|katt\w+|\w*chupu\w*)\b/i.test(text)
}
export function fitRoman(dev){
 return Object.fromEntries(['raw','sound'].map(name=>[name,train(dev.map(r=>({...r,text:name==='raw'?r.text:phonetic(r.text)})),'char',true)]))
}
export function route(text,weights,mode,fallback){
 if(!regional(text)||mode==='e5')return fallback
 const old=advisory(legacy,text).intent
 const raw=classify(weights.raw,text),sound=classify(weights.sound,phonetic(text))
 return {legacy:old,raw,sound,vote:raw===sound?raw:old,consensus:raw===old||sound===old?old:raw===sound?raw:fallback}[mode]
}
