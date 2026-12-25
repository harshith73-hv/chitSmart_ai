const consonants={kh:'ఖ',gh:'ఘ',ch:'చ',jh:'ఝ',th:'థ',dh:'ధ',ph:'ఫ',bh:'భ',sh:'శ',k:'క',g:'గ',c:'చ',j:'జ',t:'త',d:'ద',n:'న',p:'ప',b:'బ',m:'మ',y:'య',r:'ర',l:'ల',v:'వ',w:'వ',s:'స',h:'హ',f:'ఫ'}
const vowels={aa:'ఆా',ee:'ఈీ',ii:'ఈీ',oo:'ఊూ',uu:'ఊూ',ai:'ఐై',au:'ఔౌ',a:'అ',e:'ఎె',i:'ఇి',o:'ఒొ',u:'ఉు'}
export function script(text){
 return text.toLowerCase().replace(/[a-z]+/g,word=>{
 if(/^(cash|upi|bank|online|file|records|download|list|payment|payments|group|report|sms|message|home|sheet|reminder|time|excel|page)$/.test(word))return word
 let out='',pending=false
 while(word){
 const pair=word.slice(0,2),token=consonants[pair]||vowels[pair]?pair:word[0]
 if(consonants[token]){
 out+=(pending?'్':'')+consonants[token];pending=true
 }else{
 out+=vowels[token]?(pending?vowels[token].slice(1):vowels[token][0]):token
 pending=false
 }
 word=word.slice(token.length)
 }
 return out+(pending?'్':'')
 })
}
