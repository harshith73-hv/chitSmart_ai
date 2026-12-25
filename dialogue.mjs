import {ledger} from './adapter.mjs'
import assert from 'node:assert/strict'
// Advisory dialogue. Never sends text or predictions to a ledger.
export function dialogue(predict){
 let previous
 return async input=>{
 const text=input.trim()
 if(/^(cancel|stop|aapu|oddu|వద్దు|రద్దు|never mind)$/i.test(text)){
 previous=null;return ['reset_context']
 }
 if(/^switch business\b/i.test(text)){previous=null;return ['clarify']}
 const parts=text.split(/\s+(?:and then|then|and also|tarvata|తర్వాత)\s+|;\s*/i)
 const labels=[]
 for(let part of parts){
 part=part.split(/\s+(?:actually|instead|kaadu|కాదు|rather)[:,]?\s+/i).at(-1)
 let intent
 if(/^(?:what about |and )?(?:last month|this month|ee nela|ఈ నెల)[?]?$/i.test(part)){
 intent=['today_collections','monthly_collections'].includes(previous)?'monthly_collections':'clarify'
 }else if(/^(?:remind them|vallaki gurthu chey|వారికి గుర్తు చెయ్)$/i.test(part)){
 intent=['pending_installments','overdue_installments'].includes(previous)?'targeted_reminders':'clarify'
 }else if(/\b(?:he|she|they|him|her)\b.*\b(?:cash|paid|upi|bank)\b/i.test(part)||!part)intent='clarify'
 else intent=await predict(part)
 labels.push(intent);previous=intent
 }
 return labels
 }
}
export async function probes(predict){
 const context=[
 [['today collections','what about last month?'],['monthly_collections']],
 [['ivvala paisal entha','ee nela'],['monthly_collections']],
 [['unpaid members','remind them'],['targeted_reminders']],
 [['బాకీ సభ్యులు','వారికి గుర్తు చెయ్'],['targeted_reminders']],
 [['unpaid members','cancel','remind them'],['clarify']],
 [['today collections','switch business Delta','this month'],['clarify']],
 [['he paid 700 cash'],['clarify']],
 [['remind them'],['clarify']],
 [['open reports actually list chits'],['navigate_chit_groups']],
 [['Ramesh paid 500 cash','వద్దు'],['reset_context']]]
 const multi=[
 [['today collections then show payouts'],['today_collections','liftings_and_payouts']],
 [['unpaid members and then remind them'],['pending_installments','targeted_reminders']],
 [['బాకీ సభ్యులు తర్వాత వారికి గుర్తు చెయ్'],['pending_installments','targeted_reminders']],
 [['show subscribers; open import export'],['open_members','open_import_export']],
 [['ivvala paisal entha tarvata ee nela'],['today_collections','monthly_collections']]]
 const results={}
 for(const [key,list] of Object.entries({context,multi,clarification:context.filter(x=>x[1][0]==='clarify')})){
 const errors=[]
 for(const [turns,expected] of list){
 const answer=dialogue(predict)
 let actual
 for(const t of turns)actual=await answer(t)
 if(JSON.stringify(actual)!==JSON.stringify(expected))errors.push({turns,expected,actual})
 }
 results[key]={total:list.length,correct:list.length-errors.length,errors}
 }
 const fields={name:0,mode:0,paise:0},errors=[]
 for(const [text,name,mode,paise] of [
 ['Ramesh paid 475 cash','ramesh','cash',47500],
 ['Anitha paid 380 upi','anitha','upi',38000],
 ['Ramesh paid 750 bank transfer','ramesh','bank_transfer',75000],
 ['అనిత 350 నగదు చెల్లించింది','అనిత','cash',35000],
 ['Ramesh 750 cash ఇచ్చాడు','ramesh','cash',75000],
 ['ravi 150 upi lo kattindu','ravi','upi',15000]]){
 const p=ledger('Test')({text}).plan.draft
 for(const [key,v] of Object.entries({name,mode,paise}))if(p?.[key]===v)fields[key]++
 else errors.push({text,key})
 }
 results.payment={fields,total:6,errors}
 return results
}
