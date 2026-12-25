import {fit,predict,evaluate} from './learn.js'
const $=id=>document.getElementById(id),v=id=>$(id).value,show=(id,x)=>$(id).textContent=typeof x==='string'?x:JSON.stringify(x,null,2)
function on(id,fn){$(id).onclick=async()=>{show('status','');try{await fn()}catch(e){show('status',e.message)}}}
async function api(path,b={}){
 const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
 const result=await r.json();if(!r.ok)throw Error(result.error);return result
}
const meta=await api('meta'),session=crypto.randomUUID()
on('readiness',async()=>show('readinessReport',await api('readiness')))
let bookToken
function clearBook(){
 bookToken=null;$('bookConfirm').disabled=true;show('bookOutput','')
}
$('bookText').oninput=clearBook
async function books(body){
 clearBook()
 const r=await api('books',{session,...body})
 if(r.xlsx){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(r.xlsx),c=>c.charCodeAt(0))]))
 a.download='fictional-'+(body.text.split(' ')[2]||'receipts')+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 return show('bookOutput','Exported fictional spreadsheet')
 }
 show('bookOutput',r)
 bookToken=r.token
 $('bookConfirm').disabled=!bookToken
 if(body.text==='export'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(r)],{type:'application/json'}))
 a.download='fictional-books.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
}
on('scan',async()=>{
 clearBook();$('reviewNames').value=''
 const file=$('scanFile').files[0]
 if(!file||file.size>5000000)throw Error('Choose a fictional image under 5 MB')
 const bitmap=await createImageBitmap(file)
 const scale=Math.min(1,1500/Math.max(bitmap.width,bitmap.height))
 const c=document.createElement('canvas')
 c.width=bitmap.width*scale;c.height=bitmap.height*scale
 c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
 const r=await api('names',{png:c.toDataURL().split(',')[1],lang:v('scanLang')})
 $('reviewNames').value=r.lines.join('\n')
 show('bookOutput','OCR confidence '+r.confidence+' · Check every line before adding IDs')
})
on('prepareNames',()=>{
 clearBook()
 const lines=v('reviewNames').trim().split('\n')
 if(!lines.every(line=>/^M\d+ [a-zఀ-౿]+$/iu.test(line)))throw Error('Use one ID and name per line')
 $('bookText').value='register '+lines.join(', ')
})
on('bookRun',()=>books({text:v('bookText')}))
on('bookConfirm',()=>books({confirm:bookToken}))
on('bookCancel',()=>books({text:'cancel'}))
on('advise',async()=>{
 show('advice','Loading local model…')
 try{show('advice',await api('advice',{id:v('archive'),routing:v('regional'),turns:v('turns').trim().split('\n')}))}
 catch(e){show('advice',e.message)}
})
function tab(id){for(const s of document.querySelectorAll('section[id]')){s.hidden=s.id!==id;$('tab'+s.id).className=s.hidden?'':'active'}}
function button(parent,label,id,fn){const b=document.createElement('button');b.textContent=label;b.id=id;$(parent).append(b);on(id,fn)}
document.querySelector('nav').id='tabs'
for(const s of document.querySelectorAll('section[id]'))button('tabs',s.id,'tab'+s.id,()=>tab(s.id))
tab('Chat')
$('tabAutomation').textContent='Automated Training'
async function monitor(action){
 const s=await api('auto',{action})
 show('stage',[s.status,s.stage,s.current,s.error].filter(Boolean).join(' · '))
 show('ownerScore',s.ownerChecks?`Books · ${s.ownerChecks.endToEnd} reconciled workflow · ${s.ownerChecks.blocked} new rejections · ${s.registry.length} registry entries including archived APIs`:'')
 show('conversationReport',s.v5?{workflow:s.flow,scale:s.large,voice:s.diagnostics?.scores,decision:s.deployment,clips:s.diagnostics?.clips,registry:s.registry}:'')
 $('cohorts').replaceChildren(...Object.entries((s.ownerRun||s.v5)&&s.final?.language||{}).map(([lang,[n,total]])=>{
 const item=document.createElement('p')
 item.textContent=lang+' · '+n+'/'+total+' ('+(100*n/total).toFixed(1)+'%) · E5 '+s.before.language[lang][0]+'/'+total
 return item
 }))
 if(s.coverage)$('ownerScore').textContent+=' · '+s.coverage.passedOperations+' operations checked · '+s.coverage.entity.correct+'/'+s.coverage.entity.total+' complete entity probes'
 show('ownerDetails',s.ownerRun?{workflow:s.ownerChecks,entities:s.coverage?.entity,scale:s.scale,voice:s.voice,coverage:s.registry}:'')
 $('meter').max=s.total||1;$('meter').value=s.processed||0
 show('counts',s.advanced?`Training clauses · ${s.total||0} · Best validation · ${s.passed} passed · ${s.failed} failed`:s.total?`Router development · ${s.processed} / ${s.total} · ${s.passed} passed · ${s.failed} failed`:'')
 show('usage',s.total?`CPU ${s.cpuMs} ms · Peak ${s.peakMB} MB · Free RAM ${s.freeMB} MB · Disk available ${s.diskMB} MB`:'')
 $('historyAuto').replaceChildren(...(s.history||[]).map(r=>{
 const line=document.createElement('div')
 line.textContent=r.name+' · '+(100*r.accuracy).toFixed(2)+'% · '+r.fitMs.toFixed(0)+' ms fit'
 return line
 }))
 show('winner',s.best?'Best on validation · '+s.best.name+(s.final?' · Synthetic test '+(100*s.final.accuracy).toFixed(2)+'%':''):'')
 show('detailsAuto',{books:s.books,before:s.before?.accuracy,after:s.final?.accuracy,dialogue:s.dialogue,failures:s.failures,safety:s.safety,final:s.final,audit:s.audit})
 const id=v('archive')
 $('archive').replaceChildren(...s.versions.reverse().map(k=>new Option(new Date(+k).toLocaleString(),k)))
 if(s.versions.includes(id))$('archive').value=id
}
for(const a of ['start','advanced','owner','conversation','pause','resume','stop'])on(a+'Auto',()=>monitor(a))
for(const file of ['report','model','dataset'])on(file+'Auto',async()=>{
 const id=v('archive'),obj=await api('auto',{action:'export',file,id})
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}))
 link.download=id+'-'+file+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
})
setInterval(()=>{if(!$('Automation').hidden)monitor().catch(e=>show('status',e.message))},1000)
for(const [id,items] of Object.entries({model:meta.models,language:meta.languages,pilot:meta.pilot.map((p,i)=>(i+1)+' • '+meta.languages[p.lang])}))items.forEach(x=>$(id).add(new Option(x)))
$('model').add(new Option('Auto - language aware','route'),0)
$('model').value='route'
$('pilot').onchange=()=>show('prompt',meta.pilot[$('pilot').selectedIndex].text)
$('pilot').onchange()
show('weights',meta.weights.map(x=>x.path+' • '+(x.bytes/1e6).toFixed(2)+' MB\n'+x.sha).join('\n\n'))
show('baseline',meta.historical);show('rerun',{...meta.rerun,slots:meta.slots})
const db=await new Promise((resolve,reject)=>{let r=indexedDB.open('chitsmart-lab',1);r.onupgradeneeded=()=>r.result.createObjectStore('lab');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
function data(key,val){return new Promise((resolve,reject)=>{let t=db.transaction('lab',val?'readwrite':'readonly'),s=t.objectStore('lab'),r=val?s.put(val,key):s.get(key);t.oncomplete=()=>resolve(r.result||[]);t.onabort=()=>reject(t.error)})}
let rows=await data('rows'),models=await data('models'),runs=await data('runs'),last,editing=-1,extra={},clip,recognitions=[],stop
const active=()=>models[$('versions').selectedIndex-1]
function refresh(){
 $('savedSpeech').replaceChildren(new Option('Choose saved recording',''))
 rows.forEach((r,i)=>{if(r.consent&&r.audio)$('savedSpeech').add(new Option((i+1)+' '+(r.heard||r.text),i))})
 $('list').replaceChildren()
 rows.forEach((r,i)=>button('list',r.split+' · '+r.language+' · '+r.intent+' — '+r.text,'row'+i,()=>edit(r,i)))
 $('versions').replaceChildren(new Option('Router only'),...models.map((m,i)=>new Option('v'+(i+1)+' • '+m.date)))
 $('versions').selectedIndex=models.length
 show('resources',models.length+' classifier checkpoints • '+rows.length+' reviewed examples • decoder peak memory and latency appear in Voice')
}
refresh()
function edit(r={},i=-1){
 editing=i;extra=r
 for(let k of ['intent','reference','split','language'])$(k).value=k==='reference'?r.text||'':r[k]||$(k).options?.[0]?.value||''
 $('block').checked=!!r.block; $('fields').value=JSON.stringify(r.fields||{});$('history').value=JSON.stringify(r.history||[])
 show('attachment',r.audio?'Audio attached • '+r.model+' • '+r.heard:'Text only')
 tab('Dataset')
}
on('clear',()=>edit())
function validate(items){
 const seen=new Set()
 for(const r of items){
 if(!r||typeof r.text!=='string'||!r.text.trim()||r.text.length>500||!/^[-a-z0-9_]{1,80}$/.test(r.intent||'')||!meta.languages.includes(r.language)||!['train','validation','test'].includes(r.split)||!Array.isArray(r.history||[])||(r.history||[]).length>10||(r.history||[]).some(t=>typeof t!=='string'||t.length>500)||r.heard!==undefined&&typeof r.heard!=='string'||r.audio&&(r.consent!==true||typeof r.audio!=='string'||r.audio.length>2560000)||r.fields&&typeof r.fields!=='object')throw Error('Invalid labels, history or consent')
 const key=[...(r.history||[]),r.text].join('|').normalize().toLowerCase().replace(/[\s\p{P}]+/gu,'')
 if(seen.has(key))throw Error('Duplicate across examples or splits: '+r.text);seen.add(key)
 }
}
async function update(a){validate(a);await data('rows',a);rows=a;const selected=$('versions').selectedIndex;refresh();$('versions').selectedIndex=selected;edit();show('status','Saved locally')}
on('save',async()=>{
 if(extra.audio&&editing<0&&!$('consent').checked)throw Error('Consent required')
 const r={...extra,text:v('reference').trim(),intent:v('intent').trim(),language:v('language'),split:v('split'),fields:JSON.parse(v('fields')),history:JSON.parse(v('history')),block:$('block').checked}
 let a=rows.slice();a[editing<0?a.length:editing]=r;await update(a)
})
on('import',async()=>{const f=$('file').files[0];if(!f)throw Error('Choose JSON');const a=JSON.parse(await f.text());if(!Array.isArray(a))throw Error('Expected array');await update(rows.concat(a))})
on('export',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}));a.download='reviewed.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)})
on('train',async()=>{const m={...fit(rows),date:new Date().toISOString(),examples:rows.filter(r=>r.split==='train').map(r=>r.text)};await data('models',[...models,m]);models.push(m);refresh()})
async function chat(body){
 const owner=v('owner');$('review').replaceChildren()
 const r=await api('chat',{owner,session,...body})
 if(owner!==v('owner'))return
 if(body.text){last={text:body.text,intent:r.plan.intent,fields:r.plan.draft};r.advisory=predict(active(),body.text)}
 show('reply',r)
 if(r.review)for(const id of r.review.ids)button('review','Confirm simulated ₹'+(r.review.draft.paise/100).toLocaleString('en-IN',{minimumFractionDigits:2})+' • '+id,'pay'+id,()=>chat({confirm:r.review.token,ticket:id}))
}
$('owner').onchange=async()=>{last=null;show('reply','');$('review').replaceChildren();$('query').value=''
 try{await api('chat',{owner:v('owner'),session,switchOnly:true})}catch(e){show('status',e.message)}}
on('ask',()=>chat({text:v('query')}))
on('correct',()=>{if(!last)throw Error('Run a command first');edit(last)})
function encode(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
on('record',async()=>{
 if(!$('consent').checked)throw Error('Consent required')
 if(!trialDraft)resetTrial()
 const epoch=trialEpoch
 const ctx=new AudioContext({sampleRate:16000})
 if(ctx.sampleRate!==16000){await ctx.close();throw Error('Audio requires a 16 kHz context')}
 await ctx.resume()
 let stream
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
 catch(e){await ctx.close();if(epoch===trialEpoch)resetTrial();throw e}
 if(epoch!==trialEpoch||!$('consent').checked||stop){stream.getTracks().forEach(t=>t.stop());await ctx.close();return}
 const src=ctx.createMediaStreamSource(stream),node=ctx.createScriptProcessor(4096,1,1),buf=new Float32Array(480000)
 let n=0
 clip=null;recognitions=[];show('heard','Recording…');$('record').disabled=true;$('stop').disabled=false
 const timer=setTimeout(()=>stop?.(),30000)
 stop=()=>{clearTimeout(timer);stop=null;node.disconnect();src.disconnect();stream.getTracks().forEach(t=>t.stop());ctx.close();$('record').disabled=false;$('stop').disabled=true
 if(!$('consent').checked)return
 clip=encode(new Uint8Array(buf.buffer,0,n*4))
 const wav=new DataView(new ArrayBuffer(44+n*2))
 for(const [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let j=0;j<s.length;j++)wav.setUint8(i+j,s.charCodeAt(j))
 for(const [i,x] of [[4,36+n*2],[16,16],[24,16000],[28,32000],[40,n*2]])wav.setUint32(i,x,true)
 for(const [i,x] of [[20,1],[22,1],[32,2],[34,16]])wav.setUint16(i,x,true)
 for(let i=0;i<n;i++)wav.setInt16(44+i*2,Math.max(-32768,Math.min(32767,buf[i]*32767)),true)
 URL.revokeObjectURL($('audio').src);$('audio').src=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));show('heard',(n/16000).toFixed(1)+' seconds ready');finishTrial()}
 node.onaudioprocess=e=>{const a=e.inputBuffer.getChannelData(0).subarray(0,buf.length-n);buf.set(a,n);n+=a.length}
 src.connect(node);node.connect(ctx.destination);await ctx.resume()
})
on('stop',()=>stop?.())
$('consent').onchange=()=>{if(!$('consent').checked){resetTrial();sendTrial('cancel').catch(()=>{});stop?.();clip=null;recognitions=[];$('audio').removeAttribute('src');show('heard','')}}
on('decode',async()=>{
 if(!clip||!$('consent').checked)throw Error('Record with consent first')
 const audio=clip;show('heard','Running local decoder…')
 if(v('model')==='route'){
 const comparison=await api('compare-speech',{audio,session,consent:true,lang:v('lang')})
 if(clip===audio&&$('consent').checked){
 recognitions=comparison.rows
 show('heard',comparison)
 }
 return
 }
 if(v('model')==='base.en'&&v('lang')!=='en')throw Error('English-only model. Select English explicitly or use automatic routing.')
 const r=await api('speech',{audio,consent:true,model:v('model'),lang:v('lang'),threads:+v('threads')})
 if(clip===audio){
 recognitions.push(r)
 const review=await api('speech-review',{session,rows:recognitions.map(({model,text})=>({model,text}))})
 if(clip===audio&&$('consent').checked)show('heard',{review,transcripts:recognitions.map(({text,model,ms,peakMB})=>({text,model,ms,peakMB}))})
 }
})
on('pair',()=>{const r=recognitions.at(-1);if(!r)throw Error('Transcribe first');edit({text:r.text,heard:r.text,model:r.model,ms:r.ms,language:meta.languages[meta.pilot[$('pilot').selectedIndex].lang],intent:r.plan?.intent,fields:r.plan?.draft,audio:clip,consent:true})})
show('scores',runs.slice(-2))
on('score',async()=>{
 let a=rows.filter(r=>r.split===v('subset')&&(v('source')==='reference'||r.heard!==undefined))
 if(!a.length)throw Error('No eligible examples')
 if(active()&&v('subset')!=='train'&&a.some(r=>active().examples.includes(r.text)))throw Error('Checkpoint saw held-out text')
 let plans=[]
 for(let i=0;i<a.length;i+=100)plans.push(...await api('score',{rows:a.slice(i,i+100).map(r=>({history:r.history,text:v('source')==='reference'?r.text:r.heard||'[silence]'}))}))
 const result=evaluate(a,plans,active())
 const run={date:new Date().toISOString(),split:v('subset'),source:v('source'),version:v('versions'),...result}
 runs.push(run);await data('runs',runs);show('scores',runs.slice(-2))
})
const panel=document.querySelector('#externalRows')
api('external').then(({inventory,report:r,pilot,spelling,audit,commercial,application,evidence})=>{
 const {heldOut:h}=r.metrics
 const pct=(n,d)=>(100*n/d).toFixed(1)+'%'
 show('pilotStatus',audit.release+' · Simulation only. Independent human financial speech unmeasured. Targets remain 98% independent text and 95% voice commands.')
 const card=(title,body)=>{
  const node=document.createElement('div'),heading=document.createElement('strong'),p=document.createElement('p')
  heading.textContent=title
  p.textContent=body
  node.append(heading,p)
  $('pilotSummary').append(node)
 }
 const comparison=(before,after)=>pct(before.after,before.total)+' → '+pct(after.top1,after.total)+' exact · '+pct(after.top5,after.total)+' top five'
 card('Human Telugu · '+pilot.all.samples+' read clips','Koyal '+pilot.all.wer+'% word error · '+pilot.all.cer+'% character error · '+pilot.peakMB+' MB peak')
 card('PARTIAL - Koyal INT8 candidate','CC BY 4.0 / four files verified. CPU '+pilot.cpuSeconds+' s total, '+pilot.meanMs+' ms mean. No production approval.')
 card('FAIL - Synthetic financial audio','0/3 Telugu or mixed trials completed. Human financial commands NOT TESTED.')
 card('Independent text',evidence.independent?evidence.independent.joint+'/'+evidence.independent.n+' joint / target 98%':'NOT TESTED - target 98%')
 card('Local microphone',evidence.microphone?evidence.microphone+' pilot clips - excluded from independent target':'NOT TESTED - target 95% independent voice commands')
 card('PARTIAL - Simulator coverage',application.coverage['Fully executable']+'/'+application.legitimate+' legitimate workflows. '+application.coverage.Prohibited+' prohibited. Remaining archive functions and owner authentication block release.')
 card('Spelling · two trials complete',comparison(h,spelling.test))
 card('Named entities',comparison(r.metrics.names,spelling.names))
 card('Authored financial examples',audit.domain.entities+'/'+audit.domain.total+' exact entity sets · '+audit.domain.clarification+' correct clarification decisions')
 card('PASS - Financial simulation',application.prior+' prior + '+application.added.length+' targeted checks passed · '+audit.unsafeObserved+' unsafe executions observed')
 card('Matched first eight · word error','Koyal '+pilot.original.wer+'% · Vosk '+r.asr.vosk.wer.toFixed(2)+'% · Tiny '+r.asr['ct2-tiny'].wer.toFixed(2)+'%')
 show('pilotDetails',[
  ...Object.entries(application.coverage).map(([name,n])=>name+' · '+n),
  'Prior synthetic text regression',
  ...Object.entries(commercial.languageRegression).map(([name,[k,n]])=>name+' · '+k+'/'+n),
  'Authored domain cases · intent / exact entities / total',
  ...Object.entries(audit.language).map(([name,a])=>name+' · '+a.intent+' / '+a.entities+' / '+a.total),
  'Authored misses', ...audit.misses, 'Simulator tasks passed', ...audit.tasks
 ].join('\n'))
 const counts=[40000+h.total+r.metrics.validation.total,pilot.all.samples+r.english,r.chat.reduce((a,b)=>a+b)]
 const patterns=[/^(tel\.|train|valid|test\.jsonl|rules)/,/wav$|^english|^speech|tsv$/, /^(telugu|chat|review)/]
 const results=[
  'Exact spelling '+pct(h.before,h.total)+' → '+pct(h.after,h.total),
  'Word error · Vosk '+r.asr.vosk.wer.toFixed(1)+'% · Tiny '+r.asr['ct2-tiny'].wer.toFixed(1)+'%',
  'Registry ranking · synthetic '+r.retrieval.before+' → '+r.retrieval.after+' / '+r.retrieval.total
 ]
 inventory.forEach(([name,source,license,lang,type,size,status],i)=>{
  const row=panel.insertRow()
  const link=document.createElement('a')
  link.href=source.startsWith('https:')?source:'https://huggingface.co/datasets/'+source
  link.textContent=name
  link.target='_blank'
  link.rel='noreferrer'
  row.insertCell().append(link)
  const bytes=(i===1?pilot.addedBytes:0)+r.files.filter(f=>patterns[i]?.test(f.name)).reduce((n,f)=>n+f.bytes,0)
  for(const text of [license,lang,type,size,i<3?'Subset complete':'Skipped',(bytes/1e6).toFixed(2)+' MB',counts[i]??0,status,results[i]??'Unevaluated'])row.insertCell().textContent=text
 })
}).catch(e=>show('externalError',e.message))
let trialDraft,activeTrial,trialToken,trialEpoch=0
const sendTrial=(step,fields={})=>api('trial',{session,consent:$('consent').checked,step,...fields})
function resetTrial(){
 trialEpoch++
 trialDraft=activeTrial=trialToken=null
 for(const id of ['reviewTrial','confirmTrial','exportTrial'])$(id).disabled=true
 for(const id of ['restated','trialTicket'])$(id).value=''
 show('trialOutput','')
 show('trialAudit','')
}
async function finishTrial(){
 const epoch=trialEpoch,labels=trialDraft
 trialDraft=null
 if(!labels||!clip||!$('consent').checked)return
 show('trialOutput','Decoding locally…')
 try{
  const outcome=await sendTrial('audio',{audio:clip,language:labels.language,expected:labels.expected})
  if(epoch!==trialEpoch||!$('consent').checked)return
  activeTrial={...labels,outcome,audit:[outcome.event]}
  show('trialOutput',outcome)
  $('reviewTrial').disabled=outcome.event.status!=='restate'
  $('exportTrial').disabled=false
 }catch(e){if(epoch===trialEpoch)show('trialOutput',e.message)}
}
on('beginTrial',async()=>{
 if(stop||!$('consent').checked)throw Error('Stop other recordings and grant consent first')
 const speaker=v('speakerCode').trim()
 if(!/^[A-Za-z0-9_-]{2,24}$/.test(speaker))throw Error('Use a pseudonymous speaker code')
 const expected=JSON.parse(v('expectVoice'))
 if(!expected?.intent||!expected.entities||typeof expected.clarify!=='boolean')throw Error('Check expected fields')
 resetTrial()
 trialDraft={version:1,source:'microphone-pilot',consent:true,speaker,language:v('spoken'),region:v('accent'),expected}
 await $('record').onclick()
})
on('discardTrial',async()=>{
 resetTrial()
 stop?.()
 clip=null;recognitions=[]
 URL.revokeObjectURL($('audio').src);$('audio').removeAttribute('src');show('heard','')
 await sendTrial('cancel')
})
on('reviewTrial',async()=>{
 const epoch=trialEpoch
 $('reviewTrial').disabled=true
 const r=await sendTrial('review',{text:v('restated'),ticket:v('trialTicket')})
 if(epoch!==trialEpoch||!activeTrial)return
 activeTrial.audit.push({...r.event,entities:r.proposal?.entities,memberId:r.proposal?.memberId})
 trialToken=r.proposal
 $('confirmTrial').disabled=!trialToken
 show('trialAudit',r)
})
for(const id of ['restated','trialTicket'])$(id).oninput=()=>{
 if(trialToken){trialToken=null;$('confirmTrial').disabled=true;sendTrial('cancel').catch(()=>{})}
}
on('confirmTrial',async()=>{
 const epoch=trialEpoch,{confirm,key}=trialToken
 trialToken=null
 $('confirmTrial').disabled=true
 const r=await sendTrial('confirm',{confirm,key})
 if(epoch!==trialEpoch||!activeTrial)return
 activeTrial.audit.push({...r.event,output:r.output})
 show('trialAudit',r)
})
on('exportTrial',()=>{
 if(!clip||!activeTrial||!$('consent').checked)throw Error('No consented trial')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({...activeTrial,correction:v('restated'),ticket:v('trialTicket'),audio:clip,encoding:'base64 mono float32 16kHz'})],{type:'application/json'}))
 a.download='trial-'+crypto.randomUUID()+'.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
})
on('replaySpeech',async()=>{
 if(stop||!$('consent').checked||!v('savedSpeech'))throw Error('Select a consented saved clip')
 const saved=rows[Number(v('savedSpeech'))]
 if(!saved?.audio||!saved.consent)throw Error('Missing audio or consent')
 show('heard','Comparing the saved clip locally…')
 const result=await api('compare-speech',{session,consent:true,audio:saved.audio,lang:'auto'})
 if($('consent').checked)show('heard',result)
})
on('findTerm',async()=>{
 const r=await api('lookup',{text:v('term'),preferred:v('preferred')})
 show('meanings',r.matches.length?r.matches:{response:r.response,execute:false})
})
api('language').then(({stats:s,dictionary:d,model:m})=>{
 show('languageSummary','PARTIAL · Lookup ready · Training complete · Candidate rejected · Independent language and financial voice accuracy unmeasured')
 show('languageStats',[
  d.entries+' records · '+d.senses+' dictionary senses · 40,000 training pairs',
  d.en+' English gloss tokens · '+d.te+' Telugu · '+d.roman+' Roman forms · '+d.regional+' regional variants',
  m.mixed+' mixed-script synthetic turns · '+m.authored+' financial concepts across '+m.tools+' registry IDs',
  'Authored lookup checks '+Object.entries(s.retrieval).map(([k,r])=>k+' '+r.indexed+'/'+r.total).join(' / '),
  'CC BY-SA 4.0 lookup only · CC0 mined pairs · CC BY 4.0 synthetic text · IndicCMix gated',
  ((d.bytes+d.meta.bytes)/1e6).toFixed(1)+' MB index and source',
  'Synthetic intent test '+m.before.correct+'/'+m.before.n+' → '+m.after.correct+'/'+m.after.n+' · existing hybrid unchanged',
  'Authored response checks '+s.response.passed+'/'+s.response.total+' · exposed human correction audio unavailable',
  'Koyal human read WER 19.17% · automatic mixed routing compares two local decoders',
  s.checks+' safety checks · '+s.coverage['Fully executable']+' simulated workflows · remaining archive gaps and independent evidence block release'
 ].join('\n'))
}).catch(e=>show('languageSummary',e.message))
