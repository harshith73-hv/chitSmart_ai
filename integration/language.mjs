import {normalize} from './lexicon.mjs'
import {interpret} from './domain.mjs'
const modes=new Map([['cash','cash'],['nagadu','cash'],['నగదు','cash'],['క్యాష్','cash'],['upi','upi'],['యూపీఐ','upi'],['యుపిఐ','upi'],['bank transfer','bank'],['bank','bank'],['బ్యాంక్','bank']])
const style=s=>/[ఀ-౿]/u.test(s)?'te':/\b(kaadu|kadu|kaadhu|kadhu|badulu|ninna|velu|ichindu|kattindu|vaddu|evaru)\b/i.test(s)?'roman':'en'
const messages={
 receipt:['Which payment? Enter the receipt ID and verify the original method.','ఏ చెల్లింపు? రసీదు నంబరు ఇచ్చి పాత పద్ధతిని సరిచూడండి.','Ye payment? Receipt ID ichi paata method sari chudandi.'],
 mismatch:['The receipt, member or original method does not match. Nothing changed.','రసీదు, సభ్యుడు లేదా పాత పద్ధతి సరిపోలలేదు. ఏ మార్పూ చేయలేదు.','Receipt, member leda paata method match kaaledu. Emi marchaledu.'],
 unclear:['I could not verify the payment. Please repeat the member, receipt and method.','చెల్లింపు వివరాలు స్పష్టంగా లేవు. సభ్యుడు, రసీదు, పద్ధతి మళ్లీ చెప్పండి.','Payment clear ga ledu. Member, receipt, method malli cheppandi.'],
 review:['Check the member, receipt, amount and new method before confirming.','సభ్యుడు, రసీదు, మొత్తం, కొత్త పద్ధతి చూసి నిర్ధారించండి.','Member, receipt, amount, kotta method chusi confirm cheyandi.'],
 cancel:['Cancelled. Nothing changed.','రద్దు చేశాను. ఏ మార్పూ లేదు.','Cancel chesanu. Emi marchaledu.'],
 done:['Confirmed in the simulator.','సిమ్యులేషన్‌లో నిర్ధారించాను.','Simulation lo confirm ayyindi.'],
 method:['How was it paid: cash, UPI or bank transfer?','నగదు, యూపీఐ లేదా బ్యాంక్ ద్వారా చెల్లించారా?','Cash, UPI leda bank transfer aa?'],
 ticket:['Which member ticket should be used?','ఏ సభ్యుడి టికెట్ వాడాలి?','Ye member ticket vaadali?'],
 unsupported:['I cannot perform that operation here. Please specify the record and action.','ఇక్కడ ఆ పని చేయలేను. ఏ రికార్డుపై ఏ పని చేయాలో చెప్పండి.','Aa pani ikkada cheyalenu. Record mariyu pani cheppandi.']
}
export const reply=(key,lang)=>messages[key][lang==='te'?1:lang==='roman'?2:0]
export function correction(raw){
 if(typeof raw!=='string'||raw.length>240)return
 const s=raw.normalize().toLowerCase().trim().replace(/[.।]$/u,'').replace(/\s+/g,' ')
 const who='([a-zఀ-౿]+|m[0-9]+|r[0-9]+)'
 const pay='(?:payment|receipt|chellimpu|చెల్లింపు|పేమెంట్)'
 const mode='('+[...modes.keys()].join('|')+')'
 const m=new RegExp('^(?:('+who+' )?(?:'+pay+' )?)?'+mode+' (?:kaadu|kaadhu|kadu|kadhu|కాదు|బదులు|badulu|not) '+mode+'$').exec(s)
 const eng=new RegExp('^(?:change|correct) '+who+' (?:'+pay+' )?from '+mode+' to '+mode+'$').exec(s)
 const neg=new RegExp('^'+who+' (?:'+pay+' )?not '+mode+' (?:but |use )?'+mode+'$').exec(s)
 const a=m?[m[2],m[3],m[4]]:eng?.slice(1)??neg?.slice(1)
 if(!a||modes.get(a[1])===modes.get(a[2]))return
 const identity=a[0]&&!/^(payment|receipt|chellimpu|చెల్లింపు|పేమెంట్)$/.test(a[0])?a[0]:undefined
 return {intent:'payment.correct',who:identity,from:modes.get(a[1]),to:modes.get(a[2]),lang:style(s)}
}
export function advisory(text,preferred){
 const lang=preferred||style(text),change=correction(text)
 if(change)return {...change,lang,action:'clarify',response:reply('receipt',lang)}
 const p=interpret(text)
 const key=p.intent==='cancel'?'cancel':p.intent==='payment'?(p.missing.includes('restate')?'unclear':p.entities.method?'ticket':'method'):/(payment|cash|upi|చెల్లింపు|నగదు|పేమెంట్)/u.test(normalize(text))?'unclear':'unsupported'
 return {...p,response:reply(key,lang),lang}
}
export function route(language){
 if(language==='en')return [['base.en','en']]
 if(language==='te')return [['koyal','te']]
 return [['koyal','te'],['small','auto']]
}
export function consensus(rows){
 const raw=rows.map(r=>r.text)
 const changes=raw.map(correction)
 const same=raw.length>1&&new Set(rows.map(r=>r.model)).size>1&&changes.every(c=>c&&c.who===changes[0].who&&c.from===changes[0].from&&c.to===changes[0].to)
 const lang=style(raw.join(' '))
 return {raw,execute:false,decision:'clarify',reason:same?'receipt required':'unverified or conflicting transcripts',response:reply(same?'receipt':'unclear',lang),...(same?{candidate:changes[0]}:{})}
}
export function question(text,b,previous){
 const s=normalize(text),lang=style(s)
 const balance=/^(?:(?:how much does|balance for) )?([a-zఀ-౿]+|m\d+)(?: ki| కు)? (?:owe|balance|entha kattali|entha baaki|బకాయి|ఎంత కట్టాలి)$/.exec(s)
 const follow=/^(?:and |mari |మరి )?([a-zఀ-౿]+|m\d+) (?:also|sangathi|సంగతి)$/.exec(s)
 if(!balance&&!(previous&&follow))return
 const key=(balance||follow)[1]
 const ids=Object.keys(b.members).filter(id=>id.toLowerCase()===key||normalize(b.members[id])===key)
 const language=follow?previous:/kattali|baaki/.test(s)?'roman':lang
 if(ids.length!==1)return {clarify:reply('ticket',language),members:ids}
 const member=ids[0]
 const tickets=Object.entries(b.tickets).filter(([,t])=>t.member===member)
 if(!tickets.length)return {clarify:reply('ticket',language)}
 const due=tickets.reduce((n,[,t])=>n+t.due,0)
 const name=b.members[member],money='₹'+due.toLocaleString('en-IN')
 return {member,due,tickets:tickets.map(([id])=>id),readOnly:true,language,response:language==='te'?name+' మొత్తం బకాయి '+money:language==='roman'?name+' motham baaki '+money:name+' owes '+money+' across '+tickets.length+' ticket(s).'}
}
