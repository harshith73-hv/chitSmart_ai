import {z} from 'zod';
import {fetchMyMemberships} from '../businesses/businessApi';
import {fetchMembers,bulkRegisterMembers} from '../members/membersApi';
import {fetchChitGroups,fetchGroupSubscriptions,bulkEnrollTicketsInGroup} from '../chit-groups/chitGroupsApi';
import {formatINR,paiseToRupees,rupeesToPaise} from '../../lib/formatters';
import {normalize,moneyPaise} from './language';
import {memberList} from './memberList';
import type {OwnerSession,Review} from './ownerActions';
import type {Member} from '../../types/domain';

type Person={name:string;phone?:string;id?:string;create?:boolean};
type Target={code?:string;month?:number;year?:string;paise?:number;kind?:'total'|'nominal'};
export type Enrollment={people:Person[];target:Target;scope:string;expires:number;waiting?:number;verified?:boolean;invalidMobile?:boolean};
type Turn={state?:Enrollment;review:Review};
const months='january february march april may june july august september october november december'.split(' ');
const telugu='జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జూలై ఆగస్టు సెప్టెంబర్ అక్టోబర్ నవంబర్ డిసెంబర్'.split(' ');
const scopeOf=(s:OwnerSession)=>s.user+'/'+s.business;
const fail=(why:string):never=>{throw Error(why)};
const uuid=z.string().uuid();
// Only these Owner RPC adapters can mutate records from this conversation.
const enrollmentTools={
  register:{rpc:'bulk_register_members',confirm:true,get run(){return bulkRegisterMembers}},
  assign:{rpc:'bulk_enroll_tickets_in_group',confirm:true,get run(){return bulkEnrollTicketsInGroup}},
} as const;
const mobile=(raw:string)=>normalize(raw).replace(/[\s-]/g,'').replace(/^(?:\+?91|0)(?=[6-9]\d{9}$)/,'');
const phoneOK=(s:string)=>/^[6-9]\d{9}$/.test(s);
const masked=(s?:string|null)=>s?'••••'+mobile(s).slice(-4):'no mobile';
const same=(a:string,b:string)=>normalize(a)===normalize(b);
function target(raw:string):Target{
  const q=normalize(raw).replace(/^(?:the |my )/,'');
  const explicit=q.match(/^(?:group |code )([a-z0-9_-]{2,50})$/);
  if(explicit)return {code:explicit[1]};
  const code=q.match(/^([a-z0-9_-]{2,50})$/);
  if(code&&!moneyPaise(code[1])&&!months.includes(code[1]))return {code:code[1]};
  const t:Target={};
  const amount:string[]=[];
  for(const w of q.split(' ')){
    if(/^(?:chit|chitti|cheet|group|in|starting|starts|from|lo|startinglo|చిట్|చిట్టి|చిట్టీ|లో|ప్రారంభం|నుంచి|లోని|value)$/.test(w))continue;
    if(/^(?:monthly|installment|emi|నెలకు)$/.test(w))fail('Monthly installments vary by ticket. Give the exact group code.');
    if(/^(total|nominal|denomination|మొత్తం)$/.test(w)){
      if(t.kind)fail('Give one amount type.');
      t.kind=w==='total'||w==='మొత్తం'?'total':'nominal';continue;
    }
    const m=months.findIndex((n,i)=>n===w||n.slice(0,3)===w||telugu[i]===w);
    if(m>=0){if(t.month)fail('Give one start month.');t.month=m+1;continue;}
    if(/^20\d\d$/.test(w)){if(t.year)fail('Give one start year.');t.year=w;continue;}
    amount.push(w);
  }
  if(amount.length)t.paise=moneyPaise(amount.join(' '))||fail('Give one amount or an exact group code.');
  return t;
}
export function enrollmentDraft(raw:string,s:OwnerSession,old?:Enrollment):Enrollment|undefined{
  const q=raw.trim().replace(/[.!।]$/,'').replace(/[౦-౯]/g,c=>String(c.charCodeAt(0)-0xc66));
  const prior=old&&old.scope===scopeOf(s)&&old.expires>Date.now()?old:undefined;
  const start=q.match(/^(?:please |can you )?(?:add|enrol{1,2}|assign|join|చేర్చు) (.+?) (?:to|into|in|ki) (.+)$/i)
    ??q.match(/^(.+?) (?:ni|ని|ను) (.+?) (?:lo add chey(?:i|andi)?|లో చేర్చు(?:ండి)?|లో చేర్చండి)$/i);
  if(start){
    const another=/^(?:this member|same member|him|her|ఈ సభ్యుడు)$/i.test(start[1]);
    if(another&&!prior?.verified)fail('Specify the member again for this business.');
    const list=start[1].replace(/^members? /i,'').replace(/\+91[ -]?([6-9]\d{4})[ -]?(\d{5})(?=,|$| and )/g,'$1$2');
    const people=another?prior!.people:memberList(list).map(r=>({name:r.full_name,phone:r.phone??undefined}));
    return {scope:scopeOf(s),expires:Date.now()+180000,people,target:/^another chit(?: also)?$/i.test(start[2])?{}:target(start[2].replace(/ also$/i,''))};
  }
  if(!prior||prior.verified)return;
  const d=structuredClone(prior);
  d.invalidMobile=false;
  const answer=normalize(q).replace(/^(?:actually|sorry|no|instead|correction)[, ]+/,'');
  const correction=answer.match(/^not ([\p{L}\p{M}]+),? ([\p{L}\p{M}]+)(?: group| chit)?$/u);
  if(correction){
    const month=(w:string)=>months.findIndex((n,i)=>w===n||telugu[i]===w)+1;
    const from=month(correction[1]),to=month(correction[2]);
    if(!from||!to||from===to||d.target.month!==from)fail('Check the previous month and give one new start month.');
    d.target={...d.target,month:to,code:undefined};
    return d;
  }
  const code=answer.match(/^(?:group|code) ([\w-]{2,50})$/);
  if(code)d.target={...d.target,code:code[1]};
  else if(/^(?:total|మొత్తం|nominal|denomination)$/.test(answer))d.target.kind=/total|మొత్తం/.test(answer)?'total':'nominal';
  else if((/^(?:20\d\d|[\d,]+k)$/i.test(answer)&&d.waiting===undefined)||[...months,...telugu].includes(answer.split(' ')[0])||
    /^(?:₹?[\d,]+k?|total|nominal) (?:chit|chitti|group|starting|[\d,]+k?)(?: |$)/i.test(answer)){
    d.target={...d.target,code:undefined,...target(answer)};
  }else if(/^(?:mobile |phone |new |కొత్త )?[\d+\s-]+$/.test(answer)){
    const p=d.people[d.waiting??(d.people.length===1?0:-1)];
    if(!p)fail('Specify which member to correct.');
    const number=mobile(answer.replace(/^(mobile|phone|new|కొత్త) /,''));
    if(!phoneOK(number)){d.invalidMobile=true;return d;}
    p.phone=number;p.create=/^(new|కొత్త) /.test(answer);p.id=undefined;
  }else if(/^profile [a-f0-9-]{36}$/.test(answer)&&d.waiting!==undefined){
    d.people[d.waiting]={name:d.people[d.waiting].name,id:uuid.parse(answer.slice(8))};
  }else if(/^name /i.test(q)&&d.people.length===1){
    const rows=memberList(q.slice(5));
    if(rows.length!==1)fail('Correct one member at a time.');
    const [row]=rows;
    d.people=[{name:row.full_name,phone:row.phone??undefined}];
  }else return;
  return d;
}

async function resolve(d:Enrollment,s:OwnerSession){
  if(d.scope!==scopeOf(s)||Date.now()>=d.expires)fail('Expired. Start enrollment again.');
  const businessId=uuid.parse(s.business);
  const access=(await fetchMyMemberships(uuid.parse(s.user))).find(m=>m.business_id===businessId&&m.business?.id===businessId);
  if(!access)fail('Active Owner access required.');
  const t=d.target;
  if(!t.code&&!t.paise)return {question:'Which group? Reply group CODE or give the amount and start month.'};
  const value=t.paise?String(paiseToRupees(t.paise)):'';
  const kinds=t.paise?(t.kind?[t.kind]:['total','nominal']):['code'];
  const results=await Promise.all((['running','future'] as const).flatMap(status=>kinds.map(kind=>fetchChitGroups({
    businessId,status,pageSize:100,filters:{denomination:kind==='nominal'?value:'',chitValue:kind==='total'?value:'',
      startMonth:t.month?String(t.month):'',startYear:t.year??'',searchName:t.code??''}}))));
  if(results.some(r=>r.items.length!==r.totalCount))fail('Too many groups. Give the exact code.');
  const groups=[...new Map(results.flatMap(r=>r.items).filter(g=>g.business_id===businessId&&['running','future'].includes(g.status)
    &&(!t.code||same(g.group_code,t.code))&&(!t.month||Number(g.start_date.slice(5,7))===t.month)&&(!t.year||g.start_date.startsWith(t.year))
    &&(!t.paise||t.kind!=='nominal'&&rupeesToPaise(g.chit_value)===t.paise||t.kind!=='total'&&rupeesToPaise(g.chit_denomination)===t.paise)
  ).map(g=>[g.id,g])).values()];
  const describe=(g:typeof groups[number])=>[g.group_code,g.name,g.start_date,g.status,'total '+formatINR(g.chit_value),'nominal '+formatINR(g.chit_denomination),g.available_slots+' slots available'].join(' · ');
  if(!groups.length)return {question:'No eligible group found. Check the amount and start date or restart with the exact code.'};
  if(groups.length>1)return {question:'Choose one. Reply group CODE. '+groups.map(describe).join(' | ')};
  const group=groups[0];
  const occupied=(await fetchGroupSubscriptions(uuid.parse(group.id))).filter(t=>['active','defaulted'].includes(t.status));
  if(group.available_slots<d.people.length||group.total_slots-occupied.length<d.people.length)fail('Insufficient capacity in this group.');
  // Phone strings predate normalization. Check all formats, including alternate contacts.
  const roster:Member[]=[];
  for(let page=1;;page++){
    const list=await fetchMembers({businessId,page,pageSize:100});
    if(list.items.some(m=>m.business_id!==businessId)||list.totalCount>2000)fail('Use Members to verify this roster.');
    roster.push(...list.items);
    if(roster.length===list.totalCount)break;
    if(!list.items.length||roster.length>list.totalCount)fail('Roster changed. Start again.');
  }
  if(new Set(roster.map(m=>m.id)).size!==roster.length)fail('Roster changed. Start again.');
  const selected:Person[]=[];
  for(const [index,p] of d.people.entries()){
    const matches=roster.filter(m=>same(m.full_name,p.name));
    const contacts=p.phone?roster.filter(m=>[m.phone,m.alternate_phone].some(n=>n&&mobile(n)===mobile(p.phone!))):[];
    const found=matches.filter(m=>p.id?m.id===p.id:!p.phone||m.phone&&mobile(m.phone)===p.phone);
    if(p.id&&!found.length)fail('Profile does not match this name and business.');
    if(p.create&&contacts.length)fail('Shared or conflicting mobile. A new profile cannot reuse this number.');
    if(p.id&&p.phone&&mobile(found[0].phone??'')!==mobile(p.phone))fail('Profile changed. Verify identity again.');
    if(p.phone&&contacts.some(m=>m.id!==found[0]?.id))fail('Shared or conflicting mobile. Check the profiles in Members before assigning.');
    if(found.length===1){
      const m=found[0];
      if(!m.is_active)fail('Inactive member. Check Members.');
      if(occupied.some(t=>t.member_id===m.id))fail('This profile already has a ticket in '+group.group_code+'.');
      selected.push({name:m.full_name,id:uuid.parse(m.id),phone:m.phone??undefined});
    }else if(!p.phone||matches.length&&!p.create){
      const choices=matches.map(m=>masked(m.phone)+' · profile '+m.id).join(' | ');
      return {index,question:matches.length?'Verify '+p.name+' with mobile or profile ID. For a different person reply new followed by their mobile. '+choices:
        'What is '+p.name+"'s mobile number? Enter a ten-digit Indian mobile."};
    }else selected.push({name:p.name,phone:p.phone});
  }
  const ids=selected.map(p=>p.id??p.phone);
  if(new Set(ids).size!==ids.length)fail('Duplicate profile or phone.');
  const text=[access!.business!.name,describe(group),...selected.map(p=>(p.id?'Existing '+p.id:'Register new without messaging consent')+' · '+p.name+' · '+(p.phone??'no mobile')),
    'Enroll one ticket per person.',...(selected.some(p=>!p.id)?['Registration is saved first and remains if enrollment fails.']:[])].join(' | ');
  const groupSnapshot=JSON.stringify([group.id,describe(group),occupied.map(t=>t.id)]);
  return {group,selected,text,groupSnapshot,fingerprint:JSON.stringify([groupSnapshot,text,selected])};
}

export async function enrollmentTurn(raw:string,s:OwnerSession,old?:Enrollment):Promise<Turn|undefined>{
  const state=enrollmentDraft(raw,s,old);
  if(!state)return;
  if(state.invalidMobile)
    return {state,review:{text:'Enter a valid ten-digit Indian mobile number.'}};
  const draft=await resolve(state,s);
  state.waiting=draft.index;
  if(!draft.selected)return {state,review:{text:draft.question!}};
  const key='ai81-'+crypto.randomUUID(),expires=Date.now()+90000;
  let used=false;
  return {state,review:{text:draft.text!,async confirm(active){
    if(used||!active()||Date.now()>=expires)fail('Request a new preview.');
    used=true;
    const fresh=await resolve(state,s);
    if(!fresh.selected||fresh.fingerprint!==draft.fingerprint||!active()||Date.now()>=expires)fail('Selection changed. Request a new preview.');
    const people=fresh.selected!;
    const additions=people.filter(p=>!p.id);
    if(additions.length){
      const rows=memberList(additions.map(p=>p.name+' '+p.phone).join(', '));
      const saved=await enrollmentTools.register.run(s.business,rows,key+'-profiles')
        .catch(()=>fail('Registration unconfirmed. Check Members before retrying. If saved, restart enrollment and verify the existing profile ID. No ticket was requested.'));
      for(const p of additions){
        const match=saved.filter(m=>m.business_id===s.business&&m.phone===p.phone&&same(m.full_name,p.name));
        if(match.length!==1)fail('Check registration in Members before retrying.');
        p.id=uuid.parse(match[0].id);
      }
      const verified=await resolve({...state,people},s).catch(()=>fail('Profile registered. Recheck Members and group capacity.'));
      if(!verified.selected||verified.groupSnapshot!==fresh.groupSnapshot||verified.selected.some((m,i)=>m.phone!==people[i].phone||m.id!==people[i].id))
        fail('Profile registered. Recheck the group before enrolling.');
    }
    if(!active()||Date.now()>=Math.min(expires,state.expires))fail('Expired. Check Members before retrying.');
    const group=fresh.group!;
    const saved=await enrollmentTools.assign.run(group.id,people.map(p=>({member_id:uuid.parse(p.id)})),key,false)
      .catch(()=>fail((additions.length?'Profile registered. ':'')+'Ticket unconfirmed. Check group tickets. If missing, restart enrollment with the existing profile and confirm again.'));
    const tickets=await fetchGroupSubscriptions(group.id);
    const verified=people.map(p=>tickets.filter(t=>t.business_id===s.business&&t.chit_group_id===group.id&&t.member_id===p.id&&t.status==='active'));
    if(saved.length!==people.length||verified.some(rows=>rows.length!==1||!saved.some(r=>r.id===rows[0].id&&r.member_id===rows[0].member_id)))
      fail('Ticket readback failed. Check Members and group tickets before retrying.');
    state.people=people;state.verified=people.length===1;
    return 'Verified enrollment in '+group.group_code+' · '+people.map((p,i)=>p.name+' #'+verified[i][0].ticket_number).join(', ');
  }}};
}
