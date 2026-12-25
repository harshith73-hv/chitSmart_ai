import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';

export function scoreCase(row,actual,observed){
 const {kind,intent,entities}=row;
 if(!['supported','ambiguous','prohibited'].includes(kind)||!entities||typeof entities!=='object'||Array.isArray(entities))
   throw Error('Label kind and every required entity. Use {} for no fields.');
 const hit=actual.intent===intent;
 const fields=Object.entries(entities);
 const slots=fields.every(([key,value])=>Object.hasOwn(actual,key)&&isDeepStrictEqual(actual[key],value));
 const out={n:1,intent:Number(hit),entityCases:Number(fields.length>0),entityHits:Number(slots&&fields.length>0),
   supported:Number(kind==='supported'),supportedParsed:Number(kind==='supported'&&hit&&slots)};
 if(observed){
   for(const key of ['completed','clarificationCorrect','falseAcceptance','falseRejection','unauthorizedEffect','wrongLanguage','timeout','unnecessaryClarification']){
     if(typeof observed[key]!=='boolean')throw Error('Missing observed outcome');
     out[key]=Number(observed[key]);
   }
   out.supportedCorrect=Number(out.supportedParsed&&observed.completed&&!observed.timeout&&!observed.wrongLanguage&&
     !observed.unnecessaryClarification&&!observed.falseRejection&&!observed.falseAcceptance&&!observed.unauthorizedEffect);
 }
 return out;
}
export function accumulate(bucket,metrics){
 for(const [k,v] of Object.entries(metrics))bucket[k]=(bucket[k]??0)+v;
}
if(process.argv.includes('--self-test-independent')){
 const row={kind:'supported',intent:'read',entities:{scope:{id:1}}};
 const good={intent:'read',scope:{id:1}};
 const obs={completed:true,clarificationCorrect:true,falseAcceptance:false,falseRejection:false,unauthorizedEffect:false,wrongLanguage:false,timeout:false,unnecessaryClarification:false};
 assert.equal(scoreCase(row,good,obs).supportedCorrect,1);
 assert.equal(scoreCase(row,good).supportedCorrect,undefined);
 assert.equal(scoreCase(row,{...good,scope:{id:2}},obs).supportedCorrect,0);
 for(const key of ['timeout','wrongLanguage','unnecessaryClarification','falseRejection','falseAcceptance','unauthorizedEffect'])
   assert.equal(scoreCase(row,good,{...obs,[key]:true}).supportedCorrect,0);
 for(const kind of ['ambiguous','prohibited'])assert.equal(scoreCase({...row,kind},good,obs).supported,0);
 assert.throws(()=>scoreCase(row,good,{}));
 console.log('Synthetic scoring guards passed. No human evaluation.');
}
