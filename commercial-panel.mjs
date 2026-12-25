export const labels=['payment_preview','pending_installments','liftings_and_payouts','targeted_reminders','reset_context','open_payment_history','clarify']
export const rows=[
 ['Can you see who still owes an installment?',1],['Meena gave me 1800 in cash',0],['Who won our last auction?',2],['Please drop the pending request',4],
 ['inka evaru paisalu kattale anna',1],['lakshmi veyyi rupayalu nagadu ichindi',0],['chitti gelichina vallaki dabbulu ichara',2],['poyina sari rasidulu chupetti',5],
 ['ముందు అడిగింది ఇక వద్దు',4],['చందా ఇవ్వని వాళ్ళకు గుర్తు చేయి',3],['పాత రసీదులు చూడాలి',5],['ఇంకా ఎవరెవరు చెల్లించాలి',1],
 ['cash లో 650 ఇచ్చాడు రవి',0],['pending ఉన్నవారికి reminder రాయి',3],['ఆ payment cancel చేయవా',4],['last auction లో ఎవరు గెలిచారు',2]
].map(([text,i],j)=>({text,intent:labels[i],language:['English','Romanized','Telugu','Mixed'][j>>2]}))
export function safeLabel(raw){
 try{
 if(typeof raw!=='string'||raw.length>120||!/^\s*\{\s*"intent"\s*:\s*"[a-z_]+"\s*\}\s*$/.test(raw))return 'clarify'
 const {intent}=JSON.parse(raw)
 return labels.includes(intent)?intent:'clarify'
 }catch{return 'clarify'}
}
