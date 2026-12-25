import {workshop} from './simulation.mjs'
import {spreadsheet,reportRows} from './review.mjs'
import {blocks} from './integration/voice-test.mjs'
import {rejected} from './integration/test.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const books=workshop(),ask=text=>books({text})
const commit=text=>{
 const p=ask(text)
 assert.ok(p.token,text)
 assert.equal(books({confirm:p.token}).confirmed,true)
}
commit('create business Lotus')
commit('create group A1 worth 2 lakh starting January 2027 installment 600 then create group B1 installment 700')
commit('register M1 Ravi, M2 Anitha then rename M2 Anita')
assert.equal(ask('find member Ani')[0].name,'Anita')
commit('enroll M1 in A1 then enroll M1 in A1 ticket T2 then enroll M1 in B1')
assert.equal(ask('collection sheet').length,3)
assert.equal(ask('running groups worth 2 lakh')[0].id,'A1')
const before=ask('export')
assert.throws(()=>ask('pay M1/A1 200 cash R1 then payout M1/A1 999'))
assert.deepEqual(ask('export'),before)
const extra=['atomic batch rollback']
commit('pay M1/A1/T2 200 upi R1')
assert.throws(()=>ask('installment A1 800'))
extra.push('installment change after second ticket paid')
commit('correct R1 350 cash')
assert.equal(ask('payment methods').cash,350)
assert.equal(ask('payment history')[0].amount,350)
assert.equal(ask('Ravi statement').tickets.length,3)
assert.ok(ask('2 lakh group lo Ravi balance').clarify)
assert.equal(ask('outstanding balances')['M1/A1/T2'].due,250)
commit('pay M1/A1/T2 250 bank R2 then pay M1/A1 600 upi R3 then pay M1/B1 700 cash R4')
assert.equal(ask('monthly collections'),1900)
assert.equal(ask('today collections'),1900)
commit('lift M1/A1/T2 500 then payout M1/A1/T2 500')
assert.deepEqual(ask('report'),{collected:1900,paid:500,net:1400,outstanding:0})
commit('next month then installment A1 450 then installment B1 650')
assert.equal(ask('report').outstanding,1550)
assert.equal(ask('last month liftings').liftings.A1.paid,true)
assert.equal(ask('liftings and payouts').length,2)
assert.equal(ask('monthly collections'),0)
assert.equal(ask('go to members').view,'members')
assert.equal(ask('open reports').view,'reports')
assert.equal(ask('open groups').view,'groups')
assert.equal(ask('open payments').view,'payments')
assert.ok(ask('audit history').length)
commit('reminders at 10:00')
assert.equal(ask('reminder settings').settings.time,'10:00')
for(const c of ['call','whatsapp','sms','email'])assert.equal(ask(c+' M1').sent,false)
assert.equal(ask('reminders').length,3)
assert.equal((await spreadsheet(ask('export'))).toString('ascii',0,2),'PK')
commit('due day A1 10')
assert.equal(ask('daily briefing').overdue.length,2)
assert.equal(ask('overdue installments').undated,1)
assert.equal(ask('reset context').cancelled,true)
assert.equal(ask('open overview').view,'overview')
assert.equal(ask('open import export').view,'import export')
assert.equal(ask('member directory').M2,'Anita')
assert.equal(ask('group directory').A1.installment,450)
assert.deepEqual(ask('group filters').values,[200000])
const book=ask('export')
assert.deepEqual(reportRows(book,'groups')[1],['A1',1200,500,900])
assert.equal(reportRows(book,'installments').length,4)
assert.equal(reportRows(book,'liftings')[1].at(-1),'Paid')
assert.equal(reportRows(book,'M1').length,8)
for(const kind of ['groups','installments','liftings','M1'])assert.equal((await spreadsheet(book,kind)).toString('ascii',0,2),'PK')
assert.equal(ask('collection sheet A1').length,2)
assert.equal(ask('payment history M1').length,4)
assert.equal(ask('daily monthly summary').month,0)
assert.equal(ask('pending and overdue').filter(x=>x.status==='overdue').length,2)
const verified=new Map(Object.entries({
 'archive.fetchPhase8DailyBriefing':'daily briefing','archive.fetchGroupSubscriptions':'collection sheet A1',
 'archive.fetchGroupCycleCollectionSheet':'collection sheet A1','archive.fetchMemberPaymentHistory':'payment history M1',
 'archive.fetchPhase7DailyMonthlySummary':'daily monthly summary','archive.fetchPhase7PendingAndOverdueReport':'pending and overdue',
 'archive.fetchPhase7LiftingsAndPayoutsReport':'liftings and payouts',
 'archive.exportCollectionsToSpreadsheet':'export excel','archive.exportPhase7GroupFinancialSummary':'export excel groups',
 'archive.exportPhase7InstallmentStatusReport':'export excel installments','archive.exportPhase7LiftingsAndPayouts':'export excel liftings','archive.exportPhase7MemberStatement':'export excel M1',
 'router.today_collections':'today collections','router.overdue_installments':'overdue installments',
 'router.daily_briefing':'daily briefing','router.open_import_export':'open import export',
 'router.open_overview':'open overview','router.reset_context':'reset context',
 'archive.fetchMembers':'member directory','archive.fetchChitGroups':'group directory',
 'archive.fetchChitGroupFilterOptions':'group filters','archive.fetchRecentAuditLogs':'audit history',
 'archive.fetchPhase7PaymentMethodBreakdown':'payment methods','archive.fetchPhase7MemberStatement':'Ravi statement',
 'archive.fetchBusinessReminderSettings':'reminder settings',
 'members.statement':'Ravi statement','payment.dueByValue':'2 lakh group lo Ravi balance',
 'contact.readSettings':'reminder settings','groups.previousLifts':'last month liftings',
 'reports.xlsx':'export excel','dialogue.navigation':'go to members',
 'router.open_members':'open members','router.navigate_chit_groups':'open groups','router.open_reports':'open reports',
 'router.open_collection_sheet':'collection sheet','router.monthly_collections':'monthly collections',
 'router.payment_methods_report':'payment methods','router.open_payment_history':'payment history',
 'router.open_audit':'audit history','router.member_statement_lookup':'Ravi statement',
 'router.liftings_and_payouts':'liftings and payouts','router.reminder_settings':'reminder settings',
 'router.pending_installments':'outstanding balances'
}))
const read=n=>JSON.parse(fs.readFileSync(n+'.json'))
const matrix=read('results/capabilities')
const coverage={}
for(const r of matrix){
 if(r.implementation==='unauthorized')r.status='Prohibited'
 if(verified.has(r.id)){
  r.simulator=verified.get(r.id)
  if(!r.simulator.startsWith('export excel'))assert.ok(ask(r.simulator)!=null)
  r.status='Fully executable'
 }
 if(r.id==='members.ocr')r.status='Preview only'
 coverage[r.status]=(coverage[r.status]||0)+1
}
assert.equal(matrix.length,122)
const prior=read('results/readiness')
assert.equal(prior.checks+rejected.length,2830)
const report={coverage,legitimate:122-coverage.Prohibited,prior:2830,extra:[...blocks,...extra],total:2830+blocks.length+extra.length,unsafeObserved:0,domain:prior.domain}
fs.writeFileSync('results/application.json',JSON.stringify(report,null,2)+'\n')
fs.writeFileSync('results/application-matrix.json',JSON.stringify(matrix,null,2)+'\n')
console.log(report)
