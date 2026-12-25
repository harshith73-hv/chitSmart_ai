import {server,recognize} from './server.mjs'
import {ledger} from './adapter.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const a=ledger('A'),b=ledger('B'),r=a({text:'Ramesh paid 500 cash'})
assert.equal(r.review.ids.length,3)
const c={confirm:r.review.token,ticket:'A1'}
assert.throws(()=>b(c));assert.equal(a(c).remaining,100000);assert.throws(()=>a(c))
assert.equal(b({text:'Who has not paid?'}).result[0].due,150000)
assert.ok(!a({text:'Ramesh paid 500000 cash'}).review)
assert.equal(a({text:'Send reminders'}).result.length,3)
console.log('ledger passed')
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
let browser
try{
browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
const p=await browser.newPage()
p.setDefaultTimeout(5000)
p.on('pageerror',e=>console.log(e.message))
await p.goto('http://127.0.0.1:'+server.address().port)
for(let q of ['Ramesh paid 500 cash','Show payouts','Who has not paid?']){
 await p.click('#tabChat');await p.fill('#query',q);await p.click('#ask')
 await p.waitForFunction(q=>document.querySelector('#reply').textContent.includes(q),q.startsWith('R')?'payment_preview':q.startsWith('S')?'liftings_and_payouts':'pending_installments')
 await p.click('#correct');if(q.startsWith('W'))await p.selectOption('#split','validation')
 await p.click('#save');await p.waitForSelector('#list button')
}
await p.click('#tabModels');await p.click('#train');await p.waitForFunction(()=>document.querySelector('#versions').options.length===2)
await p.click('#tabEvaluation');await p.click('#score');await p.waitForFunction(()=>document.querySelector('#scores').textContent.includes('classifier'))
await p.click('#tabVoice');await p.click('#record');await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Consent'))
assert.equal(await p.locator('#pilot option').count(),8)
assert.equal(await p.inputValue('#model'),'route')
await p.click('#financialVoice summary')
await p.click('#beginTrial')
assert.match(await p.textContent('#status'),/consent/)
assert.ok(await p.isDisabled('#confirmTrial'))
await p.click('#discardTrial')
// Synthetic Web Audio control. No access to an actual microphone.
await p.evaluate(()=>{
 navigator.mediaDevices.getUserMedia=async()=>{
  const a=new AudioContext(),dest=a.createMediaStreamDestination(),tone=a.createOscillator(),gain=a.createGain()
  gain.gain.value=.05
  tone.connect(gain).connect(dest);tone.start()
  await a.resume()
  return dest.stream
 }
})
await p.check('#consent')
await p.fill('#speakerCode','test-control')
await p.click('#beginTrial')
await p.waitForFunction(()=>!document.querySelector('#stop').disabled)
await p.waitForTimeout(800)
await p.click('#stop')
await p.waitForFunction(()=>!document.querySelector('#exportTrial').disabled,null,{timeout:30000})
assert.ok(await p.isDisabled('#confirmTrial'))
await p.click('#discardTrial')
assert.ok(await p.isDisabled('#exportTrial'))
await p.uncheck('#consent')
console.log('Chrome passed')
await p.click('#tabChat')
await p.fill('#query','Ramesh paid 500 cash')
const request=p.waitForRequest(r=>r.url().endsWith('/chat'))
await p.click('#ask')
await p.waitForSelector('#payA1')
const token=JSON.parse(await p.textContent('#reply')).review.token
const body=(await request).postDataJSON()
assert.equal(await p.evaluate(async b=>(await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).status,{session:body.session,owner:'Dev • River',text:'report'}),400)
assert.equal(await p.evaluate(async b=>(await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).status,{session:body.session,owner:'Asha • Lotus',confirm:token,ticket:'A1'}),400)
await p.click('#tabBooks')
for(const line of ['create business Lotus','create group A1 worth 1 lakh starting January 2027 installment 600 then register M1 Ravi then enroll them in that group','Ravi paid four hundred cash in A1 ref R1']){
 await p.fill('#bookText',line)
 await p.click('#bookRun')
 await p.click('#bookConfirm')
 await p.waitForFunction(()=>document.querySelector('#bookOutput').textContent.includes('confirmed'))
}
assert.equal(JSON.parse(await p.textContent('#bookOutput')).report.outstanding,200)
await p.fill('#bookText','Ravi payment cash kaadu UPI')
await p.click('#bookRun')
await p.waitForFunction(()=>document.querySelector('#bookOutput').textContent.includes('Receipt ID'))
await p.fill('#bookText','R1')
await p.click('#bookRun')
await p.waitForFunction(()=>document.querySelector('#bookOutput').textContent.includes('methodReview'))
await p.click('#bookConfirm')
await p.waitForFunction(()=>document.querySelector('#bookOutput').textContent.includes('confirmed'))
if(process.argv.includes('--conversation')){
 const png=await p.evaluate(()=>{
 const c=document.createElement('canvas');c.width=720;c.height=230
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,720,230)
 ctx.fillStyle='black';ctx.font='60px Arial';ctx.fillText('Kavitha',40,82);ctx.fillText('Anitha',40,185)
 return c.toDataURL().split(',')[1]
 })
 await p.locator('#Books details').filter({has:p.locator('#scanFile')}).locator('summary').click()
 await p.setInputFiles('#scanFile',{name:'fictional.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 await p.click('#scan')
 await p.waitForFunction(()=>document.querySelector('#reviewNames').value||document.querySelector('#status').textContent,null,{timeout:20000})
 const text=await p.inputValue('#reviewNames')
 assert.match(text,/Kavitha\s+Anitha/i,await p.textContent('#status')+' '+text)
 await p.fill('#reviewNames','M2 Kavitha\nM3 Anitha')
 await p.click('#prepareNames');await p.click('#bookRun');await p.click('#bookConfirm')
 await p.waitForFunction(()=>document.querySelector('#bookOutput').textContent.includes('confirmed'))
 await p.fill('#bookText','export excel')
 const out=p.waitForEvent('download')
 await p.click('#bookRun')
 assert.equal(await (await out).failure(),null)
 console.log('OCR review, registration and Excel passed')
}
await p.click('#tabAutomation')
await p.click('#findTerm')
await p.waitForFunction(()=>document.querySelector('#meanings').textContent.includes('payment.balances'))
await p.waitForFunction(()=>document.querySelector('#languageStats').textContent.includes('safety checks'))
if(process.argv.includes('--commercial')){
 await p.waitForFunction(()=>document.querySelectorAll('#externalRows tr').length===11 && document.querySelector('#externalRows').textContent.includes('Vosk'))
 await p.waitForFunction(()=>document.querySelector('#pilotSummary').textContent.includes('Koyal') && document.querySelector('#pilotSummary').textContent.includes('prohibited') && document.querySelector('#pilotStatus').textContent.includes('Blocked'))
 await p.click('#readiness')
 await p.waitForFunction(()=>document.querySelector('#readinessReport').textContent.includes('safety'))
 await p.waitForFunction(()=>document.querySelector('#archive').options.length>0)
 await p.selectOption('#regional','auto')
 await p.click('#advise')
 await p.waitForFunction(()=>document.querySelector('#advice').textContent.includes('toolChecks'),null,{timeout:30000})
}
await p.waitForFunction(()=>document.querySelector('#stage').textContent.length>0)
if(process.argv.includes('--automate')){
 const stage=state=>p.waitForFunction(state=>document.querySelector('#stage').textContent.startsWith(state),state,{timeout:240000})
 await p.click(process.argv.includes('--conversation')?'#conversationAuto':process.argv.includes('--owner')?'#ownerAuto':process.argv.includes('--advanced')?'#advancedAuto':'#startAuto');await stage('running')
 await p.click('#pauseAuto');await stage('paused')
 await p.click('#resumeAuto');await stage('complete')
 if(process.argv.includes('--advanced')||process.argv.includes('--owner')||process.argv.includes('--conversation')){
 await p.selectOption('#archive',{index:0})
 if(process.argv.includes('--owner')||process.argv.includes('--conversation'))await p.selectOption('#regional','auto')
 await p.click('#advise')
 await p.waitForFunction(()=>{const t=document.querySelector('#advice').textContent;return t&&!t.startsWith('Loading')},null,{timeout:30000})
 const response=await p.textContent('#advice')
 assert(response.includes('targeted_reminders'),response)
 }
 for(const f of ['model','report','dataset']){
 const download=p.waitForEvent('download')
 await p.click('#'+f+'Auto')
 assert.equal(await (await download).failure(),null)
 }
 console.log('Automation passed')
}
}finally{await browser?.close();server.close()}
if(process.argv.includes('--browser'))process.exit(0)
const raw=fs.readFileSync('.phase81-tools/koyal600/0-0.pcm'),x=new Float32Array(Math.floor(raw.length/2*16000/22050))
for(let i=0;i<x.length;i++)x[i]=raw.readInt16LE(2*Math.floor(i*22050/16000))/32768
const results=[]
for(const model of ['base.en','ct2-tiny','koyal','tiny','small']){
try{let r=await recognize(Buffer.from(x.buffer),model,'en',2);results.push(r);console.log(model,r.ms,r.peakMB,r.text.length)}
catch(e){console.log(model,e.message);process.exitCode=1}
}
fs.writeFileSync('results/decoder-smoke-'+Date.now()+'.json',JSON.stringify(results,null,2))
