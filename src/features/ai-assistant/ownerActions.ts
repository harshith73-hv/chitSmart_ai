import {z} from 'zod';
import {createBusinessWithOwner,fetchMyMemberships} from '../businesses/businessApi';
import {createBusinessSchema} from '../businesses/schemas';
import {fetchMembers,bulkRegisterMembers} from '../members/membersApi';
import {memberList} from './memberList';
import {createChitGroupSchema} from '../chit-groups/schemas';
import {fetchChitGroups,createChitGroup,bulkEnrollTicketsInGroup,fetchGroupSubscriptions} from '../chit-groups/chitGroupsApi';
import {fetchMemberPaymentHistory,previewChitCycleObligations,publishChitCycle,fetchGroupCycleCollectionSheet} from '../payments/paymentsApi';
import {fetchPhase7DailyMonthlySummary,fetchPhase7PaymentMethodBreakdown} from '../reports/reportsApi';
import {previewChitLifting,recordChitLifting,fetchGroupLiftingsAndPayouts,recordLiftingPayout} from '../liftings/liftingsApi';
import {formatINR,todayIstDateString,paiseToRupees,rupeesToPaise} from '../../lib/formatters';
import {normalize,moneyPaise} from './language';
import {fetchBusinessReminderSettings,updateBusinessReminderSettings} from '../reminders/remindersApi';
import {voidPayment} from '../payments/paymentsApi';

export interface OwnerSession { user:string; business:string; switchTo:(id:string)=>Promise<void> }
interface Ready {text:string; fingerprint?:string; commit?:(key:string)=>Promise<string>}
export interface Review {text:string; confirm?:(active:()=>boolean)=>Promise<string>}
const same=(a:string,b:string)=>normalize(a)===normalize(b);
function check(ok:unknown,why='Result could not be verified. Check the ledger before trying again.'):asserts ok {
  if(!ok) throw new Error(why);
}
const amount=(s:string)=>{
  const value=moneyPaise(s);
  check(value,'Please provide one positive amount.');
  return paiseToRupees(value);
};
const eq=(a:number,b:number)=>rupeesToPaise(a)===rupeesToPaise(b);
async function groupByCode(businessId:string,code:string){
  check(/^[\w-]{2,50}$/.test(code),'Use the exact group code.');
  const results=await Promise.all((['running','future','completed'] as const).map(status=>
    fetchChitGroups({businessId,status,filters:{denomination:'',chitValue:'',startYear:'',startMonth:'',searchName:code},pageSize:100})));
  check(results.every(r=>r.totalCount===r.items.length),'Use a more specific group code.');
  const groups=results.flatMap(r=>r.items).filter(g=>g.business_id===businessId&&same(g.group_code,code));
  check(groups.length<=1,'Several groups match.');
  return groups[0];
}
async function prepare(query:string,s:OwnerSession,readOnly=false):Promise<Ready|undefined>{
  const raw=query.trim().replace(/[.!?]$/,'');
  // Only paraphrase an entire read request. Preserve group codes verbatim.
  const roster=raw.match(/^(?:please |can you )?(?:(?:show|list) (?:me )?(?:all )?(?:the )?(?:members?|memebers?) (?:in|of|for) (?:the )?(?:group |chit )?|who (?:is|are) in (?:the )?(?:group|chit) )([\w-]+)$/i)
    ??raw.match(/^([\w-]+) (?:group |chit )?(?:lo (?:members evaru|evaru unnaru|members chupinchu)|లో (?:ఎవరున్నారు|సభ్యులు ఎవరు))$/iu);
  const q=roster?'group members '+roster[1]:
    /^(?:which business am i in|what is my current business|ippudu ye business lo unna|ప్రస్తుతం ఏ వ్యాపారంలో ఉన్నాను)$/iu.test(raw)?'show business details':raw;
  const business=q.match(/^(?:create (?:a )?(?:new )?business(?: called| named)?|switch to(?: business)?|కొత్త వ్యాపారం) (.+)$/i);
  const register=q.match(/^(?:register|add new|నమోదు) members? (.+)$/i);
  const enroll=q.match(/^(?:add|enroll|చేర్చు) (.+?) (?:to|in) (?:the )?(?:group )?([\w-]+)$/i);
  const byMonth=q.match(/^(?:add|enroll) (.+?) (?:to|in) (?:the |my )?([a-z]+) (.+?) (?:chit|group)$/i);
  const toggle=q.match(/^(?:turn|switch) (on|off) (?:automatic |auto )?(?:whatsapp )?reminders$/i);
  const reversal=q.match(/^void (?:payment|receipt) ([\w/-]{3,40}) (?:because|reason) (.{5,200})$/i);
  const create=q.match(/^create (?:an? )?(auction|custom) (?:chit )?group (.+?) code ([\w-]+) denomination (.+?) value (.+?) (\d+) months (\d+) slots starting (\d{4}-\d\d-\d\d) (running|future) max (\d+)$/i);
  const details=q.match(/^(?:group details|group members|select group) ([\w-]+)$/i);
  const period=q.match(/^(export|show|generate) (?:me )?(?:the )?(?:excel )?(?:financial |yearly )?report (?:for )?(20\d\d)(?: group ([\w-]+))?$/i);
  const cycle=q.match(/^(?:publish|set) installments? (?:for )?([\w-]+) cycle (\d+) due (\d{4}-\d\d-\d\d) amount (.+?)(?: after lifting (.+))?$/i);
  const lifting=q.match(/^record auction lifting (?:for )?([\w-]+) cycle (\d+) ticket (\d+) gross (.+?) discount (.+?) no commission today$/i);
  const payout=q.match(/^record payout (?:for )?([\w-]+) ticket (\d+) amount (.+?) (cash|upi|bank transfer) today$/i);
  const history=/^(?:(?:show |retrieve )?(?:me )?(?:my )?payment history(?: please)?|payment history chupinchu|చెల్లింపుల చరిత్ర చూపించు)$/i.test(q);
  const info=/^(?:show |my )?business details$/i.test(q);
  if(readOnly)check(info||details||history||period?.[1].toLowerCase()==='show','Separate actions. Only combine supported read requests.');
  if(![business,register,enroll,byMonth,create,details,period,cycle,lifting,payout,history,info,toggle,reversal].some(Boolean))return;
  const b=z.string().uuid().parse(s.business);
  const memberships=await fetchMyMemberships(z.string().uuid().parse(s.user));
  const current=memberships.find(m=>m.business_id===b);
  check(current?.business?.id===b,'Active Owner access required.');
  const label=current.business.name;
  if(toggle){
    const settings=await fetchBusinessReminderSettings(b);
    const enable=toggle[1].toLowerCase()==='on';
    check(settings.business_id===b&&settings.provider_mode!=='official_whatsapp_live','Live providers cannot be changed here.');
    if(enable===settings.auto_reminders_enabled)return {text:'Already '+toggle[1]+' for '+label};
    const mode=enable?'mock_sandbox':'disabled';
    return {text:label+' · Automatic reminders '+toggle[1]+' · '+mode+' only. No live sends.',
      fingerprint:JSON.stringify(settings),commit:async key=>{
        await updateBusinessReminderSettings({businessId:b,autoRemindersEnabled:enable,providerMode:mode,
          dailySendHourIst:settings.daily_send_hour_ist,dailySendMinuteIst:settings.daily_send_minute_ist,
          preferredLanguage:settings.preferred_language,maxRetries:settings.max_retries,idempotencyKey:key});
        const updated=await fetchBusinessReminderSettings(b);
        check(updated.business_id===b&&updated.auto_reminders_enabled===enable&&updated.provider_mode===mode);
        return 'Verified automatic reminder setting '+toggle[1]+' · '+mode;
      }};
  }
  if(reversal){
    const lookup=async()=> (await fetchMemberPaymentHistory({businessId:b,limit:100})).items.filter(i=>i.receipt_number===reversal[1]);
    const records=await lookup(),p=records[0];
    check(records.length===1&&p.status==='posted'&&p.receipt_status==='issued','Use one posted single-payment receipt in the latest 100 payments.');
    return {text:[label,'Void receipt',p.receipt_number,p.member_name,p.group_code,'ticket '+p.ticket_number,'cycle '+p.cycle_number,
      p.payment_date,p.payment_mode,formatINR(p.amount),'Reason',reversal[2]].join(' · '),fingerprint:p.payment_id,commit:async key=>{
        const result=await voidPayment({paymentId:p.payment_id,voidReason:reversal[2],confirmVoid:true,idempotencyKey:key});
        check(result.payment.id===p.payment_id&&result.payment.business_id===b&&result.receipt.id===p.receipt_id&&
          result.receipt.status==='voided'&&(await lookup()).some(i=>i.payment_id===p.payment_id&&i.status==='voided'));
        return 'Verified void • '+p.receipt_number+'. Review the balance before recording a replacement.';
      }};
  }
  if(byMonth){
    const month=Array.from({length:12},(_,i)=>new Date(2020,i,1).toLocaleString('en',{month:'long'}).toLowerCase()).indexOf(byMonth[2].toLowerCase())+1;
    check(month&&/^[\p{L}\p{M} .',&-]+$/u.test(byMonth[1]),'Give the group code and member names.');
    const value=amount(byMonth[3]);
    const results=await Promise.all((['running','future'] as const).flatMap(status=>[false,true].map(total=>fetchChitGroups({
      businessId:b,status,filters:{startYear:'',startMonth:String(month),denomination:total?'':String(value),chitValue:total?String(value):'',searchName:''},pageSize:100}))));
    const choices=new Map(results.flatMap(r=>r.items).filter(g=>g.business_id===b).map(g=>[g.id,g]));
    check(results.every(r=>r.totalCount===r.items.length)&&choices.size===1,'More or fewer than one matching group. Specify its exact code.');
    return prepare('Enroll '+byMonth[1]+' in group '+[...choices.values()][0].group_code,s);
  }
  if(info)return {text:'Current business • '+label+' · '+(current.business.legal_name??'Owner workspace')};
  if(business){
    const input=createBusinessSchema.parse({name:business[1],defaultCommissionPct:null});
    const found=memberships.filter(m=>m.business&&same(m.business.name,input.name));
    if(/^switch/i.test(q)){
      check(found.length===1,'Give one exact authorized business name.');
      return {text:'Switch to '+input.name,fingerprint:found[0].business_id,commit:async()=>{
        await s.switchTo(found[0].business_id);return 'Switched business.';
      }};
    }
    check(!found.length,'A business with this name already exists.');
    return {text:'Create business '+input.name+' · commission unspecified',commit:async()=>{
      const row=await createBusinessWithOwner(input);
      check(row?.id&&same(row.name,input.name)&&(await fetchMyMemberships(s.user)).some(m=>m.business_id===row.id));
      await s.switchTo(row.id);
      return 'Business verified • '+row.name;
    }};
  }
  if(history){
    const r=await fetchMemberPaymentHistory({businessId:b,limit:20});
    return {text:'Payment history • '+label+' · '+r.total_count+' records. '+r.items.map(i=>
      [i.member_name,i.group_code,i.payment_date,i.payment_mode,formatINR(i.amount),i.status,i.receipt_number].join(' ')).join(' | ')};
  }
  if(period){
    const group=period[3]?await groupByCode(b,period[3]):undefined;
    check(!period[3]||group,'Group not found.');
    const filters={date_from:period[2]+'-01-01',date_to:period[2]+'-12-31',chit_group_id:group?.id};
    const summary=await fetchPhase7DailyMonthlySummary(b,filters);
    check(summary.business_id===b);
    const text=label+' '+period[2]+' '+(group?.group_code??'all groups')+' · net collections '+formatINR(summary.period.net_collected)+' · outstanding due '+formatINR(summary.period.outstanding_due_in_range)+' · payouts '+formatINR(summary.period.net_payouts_in_range);
    if(!/^export/i.test(q))return {text};
    return {text:'Download Excel • '+text,fingerprint:JSON.stringify(summary.group_breakdown),commit:async()=>{
      const breakdown=await fetchPhase7PaymentMethodBreakdown(b,filters);
      await (await import('../reports/reportsExporter')).exportPhase7GroupFinancialSummary('xlsx',summary,breakdown);
      return 'Excel download requested.';
    }};
  }
  if(create){
    const [,groupType,name,groupCode,den,value,totalMonths,totalSlots,startDate,status,maxLiftersPerMonth]=create;
    const input=createChitGroupSchema.parse({groupType:groupType.toLowerCase(),name,groupCode,
      chitDenomination:amount(den),chitValue:amount(value),totalMonths,totalSlots,startDate:z.iso.date().parse(startDate),
      status:status.toLowerCase(),maxLiftersPerMonth});
    check(!await groupByCode(b,groupCode),'This group code is already used.');
    return {text:label+' · '+q+' · commission unspecified',commit:async()=>{
      const saved=await createChitGroup(b,input);
      const g=await groupByCode(b,groupCode);
      check(g&&saved.id===g.id&&g.name===name&&g.start_date===startDate&&g.status===input.status&&g.group_type===input.groupType&&
        eq(g.chit_value,input.chitValue)&&eq(g.chit_denomination,input.chitDenomination)&&g.total_slots===input.totalSlots&&g.total_months===input.totalMonths);
      return 'Verified group '+g.group_code;
    }};
  }
  if(register||enroll){
    const rows=memberList((enroll??register)![1]);
    const names=rows.map(r=>r.full_name);
    const phones=rows.flatMap(r=>r.phone?[r.phone]:[]);
    check(!enroll||!phones.length,'Use exact names to assign tickets.');
    const lookup=async()=>Promise.all(names.map(async search=>{
      const result=await fetchMembers({businessId:b,search,pageSize:100});
      check(result.items.length===result.totalCount,'Too many matches. Refine the name.');
      const matches=result.items.filter(m=>m.business_id===b&&same(m.full_name,search));
      check(matches.length<=1,'Several members match '+search+'. Check the identity first.');
      return matches[0];
    }));
    const found=await lookup();
    if(!enroll){
      check(found.every(m=>!m),'A member already exists. Separate existing and new names.');
      for(const search of phones){
        const result=await fetchMembers({businessId:b,search,pageSize:100});
        check(result.totalCount===0,'Phone may already exist. Check Members.');
      }
      const details=rows.map(r=>[r.full_name,r.phone].filter(Boolean).join(' ')).join(', ');
      return {text:label+' · Register '+details+(phones.length?' without messaging consent':' without phone or messaging consent'),commit:async key=>{
        const saved=await bulkRegisterMembers(b,rows,key);
        const verified=await lookup();
        check(saved.length===names.length&&verified.every((m,i)=>m&&saved.some(r=>r.id===m.id)&&(!rows[i].phone||m.phone===rows[i].phone)));
        return 'Verified registration of '+names.join(', ');
      }};
    }
    check(found.every(m=>m?.is_active),'Register missing members first or check their active status.');
    const group=await groupByCode(b,enroll[2]);
    check(group&&group.status!=='completed','Provide an exact running or future group code.');
    const subscriptions=await fetchGroupSubscriptions(group.id);
    const active=subscriptions.filter(t=>t.status==='active'||t.status==='defaulted');
    check(group.available_slots>=found.length&&!active.some(t=>found.some(m=>m.id===t.member_id)),'Insufficient capacity or existing ticket.');
    return {text:label+' · Enroll '+names.join(', ')+' in '+group.name+' '+group.group_code+' · '+group.available_slots+' available',
      fingerprint:JSON.stringify([group.id,found.map(m=>m.id),active.map(t=>t.id)]),commit:async key=>{
        const saved=await bulkEnrollTicketsInGroup(group.id,found.map(m=>({member_id:m.id})),key);
        const tickets=await fetchGroupSubscriptions(group.id);
        check(saved.length===names.length&&found.every(m=>tickets.some(t=>t.member_id===m.id&&t.business_id===b&&t.status==='active'&&saved.some(r=>r.id===t.id))));
        return 'Verified tickets • '+tickets.filter(t=>saved.some(r=>r.id===t.id)).map(t=>t.member?.full_name+' #'+t.ticket_number).join(', ');
      }};
  }
  const code=(cycle??lifting??payout??details)![1];
  const g=await groupByCode(b,code);
  check(g,'No authorized group with this code.');
  if(details){
    const tickets=await fetchGroupSubscriptions(g.id);
    return {text:label+' · '+g.name+' '+code+' '+g.status+' · '+g.available_slots+' available · '+tickets.map(t=>t.member?.full_name+' #'+t.ticket_number+' '+t.status).join(', ')};
  }
  check(g.status==='running','Choose a running group.');
  const day=todayIstDateString();
  const title=label+' · '+g.name+' · '+q+' · '+day+' IST';
  if(cycle){
    const args={chitGroupId:g.id,cycleNumber:Number(cycle[2]),paymentDeadline:z.iso.date().parse(cycle[3]),
      defaultAmount:amount(cycle[4]),beforeLiftingAmount:cycle[5]?amount(cycle[4]):null,afterLiftingAmount:cycle[5]?amount(cycle[5]):null};
    const preview=await previewChitCycleObligations(args);
    check(preview.business_id===b&&preview.chit_group_id===g.id&&preview.cycle_number===args.cycleNumber&&preview.payment_deadline===args.paymentDeadline&&preview.preview_hash&&!preview.already_published&&preview.rows.length,'No new eligible installments.');
    return {text:title+' · '+preview.rows.map(r=>r.member_name+' #'+r.ticket_number+' '+formatINR(r.installment_amount)).join(', '),
      fingerprint:preview.preview_hash,commit:async key=>{
        await publishChitCycle({...args,expectedPreviewHash:preview.preview_hash,idempotencyKey:key});
        const sheet=await fetchGroupCycleCollectionSheet(g.id,args.cycleNumber);
        check(sheet.cycle?.business_id===b&&sheet.cycle.chit_group_id===g.id&&sheet.cycle.cycle_number===args.cycleNumber&&sheet.cycle.payment_deadline===args.paymentDeadline&&sheet.rows.length===preview.rows.length&&
          preview.rows.every(r=>sheet.rows.some(t=>t.subscription_id===r.subscription_id&&eq(t.actual_installment_amount,r.installment_amount))));
        return 'Verified installments • '+sheet.rows.length;
      }};
  }
  if(lifting){
    const cycleNumber=Number(lifting[2]),gross=amount(lifting[4]),discount=amount(lifting[5]);
    const p=await previewChitLifting(g.id,cycleNumber);
    const eligible=p.eligible_tickets.filter(r=>r.ticket_number===Number(lifting[3]));
    check(eligible.length===1&&p.chit_group.id===g.id&&p.cycle_number===cycleNumber&&p.today_ist===day,'Refresh the group, ticket and cycle.');
    const t=eligible[0];
    check(t&&p.chit_group.business_id===b&&p.remaining_lifter_slots>0&&g.group_type==='auction'&&
      rupeesToPaise(gross)!+rupeesToPaise(discount)! ===rupeesToPaise(g.chit_value),'Check auction ticket, gross amount and bid discount.');
    return {text:title+' · '+t.member_name,fingerprint:JSON.stringify([g.id,t.subscription_id,t.member_id,p.active_lifters_in_cycle]),commit:async key=>{
      const saved=await recordChitLifting({chitGroupId:g.id,subscriptionId:t.subscription_id,cycleNumber,liftingMethod:'auction',
        liftingDate:day,grossLiftingAmount:gross,auctionBidDiscount:discount,commissionAmount:0,confirmCommission:false,idempotencyKey:key});
      const result=await fetchGroupLiftingsAndPayouts(g.id);
      check(result.liftings.some(r=>r.id===saved.lifting.id&&r.business_id===b&&r.chit_group_id===g.id&&r.cycle_number===cycleNumber&&r.member_id===t.member_id&&r.subscription_id===t.subscription_id&&r.status==='active'&&eq(r.net_payable_amount,gross)));
      return 'Verified lifting • '+t.member_name+' '+formatINR(gross);
    }};
  }
  check(payout);
  const ledger=await fetchGroupLiftingsAndPayouts(g.id);
  check(ledger.group.id===g.id&&ledger.group.business_id===b);
  const rows=ledger.liftings.filter(r=>r.ticket_number===Number(payout[2])&&r.business_id===b&&r.status==='active');
  const value=amount(payout[3]),r=rows[0];
  const ticket=(await fetchGroupSubscriptions(g.id)).find(t=>t.id===r?.subscription_id&&t.member_id===r.member_id&&t.chit_group_id===g.id&&t.business_id===b&&t.ticket_number===r.ticket_number);
  check(rows.length===1&&r.chit_group_id===g.id&&ticket?.member&&value<=r.outstanding_payout_amount&&value<=ledger.recorded_funds.group_recorded_available&&
    value<=ledger.recorded_funds.business_recorded_available,'Check the ticket, remaining payout and available funds.');
  const mode=z.enum(['cash','upi','bank_transfer']).parse(payout[4].toLowerCase().replace(' ','_'));
  return {text:title+' · '+ticket.member.full_name+' · unpaid '+formatINR(r.outstanding_payout_amount),
    fingerprint:JSON.stringify([g.id,r.id,r.member_id,r.subscription_id,r.cycle_number,r.adjustment_version,r.amount_paid_out]),commit:async key=>{
      const saved=await recordLiftingPayout({liftingId:r.id,amount:value,paymentMode:mode,payoutDate:day,
        confirmPayout:true,acknowledgeFundsWarning:false,idempotencyKey:key});
      const updated=(await fetchGroupLiftingsAndPayouts(g.id)).liftings.find(x=>x.id===r.id);
      check(saved.payout.business_id===b&&saved.payout.chit_lifting_id===r.id&&saved.payout.member_id===r.member_id&&
        saved.payout.status==='posted'&&eq(saved.payout.amount,value)&&updated&&
        rupeesToPaise(updated.outstanding_payout_amount)===rupeesToPaise(r.outstanding_payout_amount)!-rupeesToPaise(value)!);
      return 'Verified payout • '+saved.payout.voucher_number+' · remaining '+formatINR(updated.outstanding_payout_amount);
    }};
}

export async function ownerReview(query:string,s:OwnerSession):Promise<Review|undefined>{
  const parts=query.split(/\s+(?:and then|tarvata|తర్వాత)\s+/iu);
  if(parts.length>1){
    check(parts.length<=3,'Ask for up to three reads at once.');
    const replies:string[]=[];
    for(const part of parts){
      const action=await prepare(part,s,true);
      check(action&&!action.commit,'Request one change at a time.');
      replies.push(action.text);
    }
    return {text:replies.join('\n')};
  }
  const draft=await prepare(query,s);
  if(!draft?.commit)return draft?{text:draft.text}:undefined;
  const expires=Date.now()+90000,key='ai81-'+crypto.randomUUID();
  let used=false;
  return {text:draft.text,confirm:async active=>{
    check(!used,'Request a new preview.');
    used=true;
    const fresh=await prepare(query,s);
    check(active()&&Date.now()<expires&&fresh?.commit&&fresh.text===draft.text&&fresh.fingerprint===draft.fingerprint,
      'The selection changed or expired. Request a new preview.');
    return fresh.commit(key);
  }};
}
