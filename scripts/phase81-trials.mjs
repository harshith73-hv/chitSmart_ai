import rows from './phase81-frozen.mjs';
export const languages=['English','Romanized Telugu','Telugu','Mixed'];
export function trialAt(i){
 const lang=i%4,block=Math.floor(i/120),part=Math.floor(i/20)%6,slot=Math.floor(i%20/4);
 if(slot===4&&part<5){
   const n=(part+block)%5;
   const name=(lang===2?['రమేష్','సురేష్','శ్రీను','శ్రీనూ','అనిత']:['Ramesh','Suresh','Srinu','Sreenu','Anitha'])[n];
   const amount=[500,1500,5000,12500,50000][part];
   const cash=(n+part+lang)%2===0,method=cash?'cash':'upi';
   const text=[name+' paid '+amount+' '+method,name+' '+amount+' '+method+' lo pay chesadu',name+' '+amount+' '+(cash?'నగదు':'యూపీఐ')+' కట్టారు',name+' '+amount+' '+(cash?'నగదు':'యూపీఐ')+' లో కట్టారు'][lang];
   return {lang,text,intent:'payment_preview',fields:{name:name.toLowerCase(),paise:amount*100,mode:method}};
 }
 const [,text,intent]=rows[(lang*25+part*4+slot)*10+block];
 return {lang,text,intent};
}
export function summary(scores){
 return languages.map((language,l)=>{
   const set=scores.filter(x=>x.lang===l);
   const sum=k=>set.reduce((s,row)=>s+Number(row[k]||0),0);
   return {language,count:set.length,intents:sum('intentCorrect'),empty:sum('empty'),
     wer:sum('wordErrors')/sum('words'),cer:sum('charErrors')/sum('chars'),
     reviewed:set.filter(x=>x.manual!=='pending').length,manualCorrect:set.filter(x=>x.manual==='correct').length,
     complete:set.filter(x=>x.amountOK&&x.nameOK&&x.methodOK).length,
     meanCaptureMs:set.length?Math.round(sum('captureMs')/set.length):null,
     payments:set.filter(x=>'amountOK' in x).length,names:sum('nameOK'),amounts:sum('amountOK'),methods:sum('methodOK')};
 });
}
