import {z} from 'zod';
import {moneyPaise,normalize} from './language';
import {isConversationReset} from './planner';
import {paiseToRupees} from '../../lib/formatters';

const questions={
  meaning:'Is the amount the total chit value or the nominal denomination?',
  name:'What name should I use for the group?',
  code:'What unique group code should I use?',
  type:'Which group type, auction or custom? Scheduled lifting needs a separate schedule.',
  denomination:'What is the nominal denomination?',
  value:'What is the total chit value?',
  slots:'How many ticket slots?',
  months:'How many months will it run?',
  start:'What is the full start date (YYYY-MM-DD)?',
  status:'Should the group be future or running?',
  max:'What is the maximum number of lifters per month?',
};
type Field=keyof typeof questions;
export type GroupDraft={values:Partial<Record<Field,string>>;month?:number;year?:number; expires:number};
export function groupConversation(query:string,saved?:GroupDraft):{draft?:GroupDraft;text?:string;command?:string}|undefined{
  const q=normalize(query).replace(/[.!]$/,'');
  if(isConversationReset(query))return;
  const start=q.match(/^(?:please )?(?:create|start|make|set up) (?:a |an |new )?(?:(?:total|nominal) )?(.+?) (?:chit|chitti)(?: group)?(?: starting ([a-z]+)(?: (20\d\d))?)?(?: with ([\w ]+) (?:members|slots))?$/);
  let draft:GroupDraft;
  if(start&&moneyPaise(start[1])){
    const month=start[2]?Array.from({length:12},(_,i)=>new Date(2020,i,1).toLocaleString('en',{month:'long'}).toLowerCase()).indexOf(start[2])+1:undefined;
    const count=start[4]?moneyPaise(start[4]):null;
    if(start[2]&&!month)return {text:'Give a valid start month.'};
    const meaning=/\btotal /.test(q)?'value':/\bnominal /.test(q)?'denomination':'meaning';
    draft={values:{[meaning]:start[1]},year:start[3]?Number(start[3]):undefined,month:month||undefined,expires:Date.now()+300000};
    if(count&&count%100===0&&count>=200&&count<=100000)draft.values.slots=String(count/100);
  }else{
    if(!saved||/^(?:cancel|reset|forget|clear|start over|show|open|find|register|create|add|record|switch)\b/.test(q))return;
    if(saved.expires<Date.now())return {text:'The group draft expired. Please start again.'};
    draft={...saved,values:{...saved.values}};
    const correction=q.match(/^(?:change|correct) (name|code|denomination|value|months|slots|start|status|max|type) to (.+)$/);
    const field=(correction?.[1]??next(draft)) as Field;
    const value=correction?query.trim().replace(/^.*? to /i,''):query.trim();
    const token=normalize(value);
    const repeat=(msg:string)=>({draft:saved,text:msg+' '+questions[field]});
    if(field==='meaning'){
      const target=/^(?:total|value|total chit value|chit value|total value|మొత్తం విలువ|చిట్ మొత్తం|mottam viluva)$/.test(token)?'value':
        /^(?:nominal|denomination|nominal denomination|నామమాత్రపు విలువ)$/.test(token)?'denomination':undefined;
      if(!target)return repeat('I need to distinguish these amounts.');
      draft.values[target]=draft.values.meaning;delete draft.values.meaning;
    }else if(['months','slots','max','denomination','value'].includes(field)){
      const n=moneyPaise(token);
      if(!n||(['slots','max','months'].includes(field)&&n%100!==0))return repeat('Use a single positive number.');
      draft.values[field]=String(paiseToRupees(n));
    }else if(field==='start'){
      if(!z.iso.date().safeParse(token).success||!correction&&((draft.month&&Number(token.slice(5,7))!==draft.month)||(draft.year&&Number(token.slice(0,4))!==draft.year)))
        return repeat('Check the requested month and year.');
      draft.values.start=token;
    }else{
      const rules={name:/^[\p{L}\p{M}\d .'-]{2,80}$/u,code:/^[\w-]{2,50}$/,type:/^(auction|custom)$/,status:/^(future|running)$/};
      if(!rules[field as keyof typeof rules]?.test(token)||/[?]|(?:\b(?:cancel|ignore|delete|paid|payment|payout|instead|actually)\b)/i.test(token))return repeat('Please clarify.');
      draft.values[field]=value;
    }
  }
  const field=next(draft),v=draft.values;
  if(field)return {draft,text:questions[field]};
  return {command:'Create '+v.type+' group '+v.name+' code '+v.code+' denomination '+v.denomination+' value '+v.value+' '+v.months+' months '+v.slots+' slots starting '+v.start+' '+v.status+' max '+v.max};
}
function next(draft:GroupDraft){
  return (Object.keys(questions) as Field[]).find(key=>key==='meaning'?!!draft.values.meaning:!draft.values[key]);
}
