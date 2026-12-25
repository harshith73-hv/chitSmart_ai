import { paiseToRupees, rupeesToPaise } from '../../lib/formatters';
import type { Phase8TargetedCandidatesResponse } from '../../types/domain';
import { fetchChitGroups } from '../chit-groups/chitGroupsApi';
import { normalize, type WindowDates } from './language';

export interface TicketScope {
  exclude?: string;
  restricted?: boolean;
  denomination?: number | null;
  period?: WindowDates;
  overdue?: boolean;
  partial?: boolean;
  ids?: string[];
}
export async function runningGroups(businessId:string) {
  const groups = [];
  for (let page=1;page<=20;page++) {
    const result=await fetchChitGroups({businessId,status:'running',page,pageSize:100,
      filters:{denomination:'',chitValue:'',startYear:'',startMonth:'',searchName:''}});
    groups.push(...result.items);
    if (groups.length>=result.totalCount) return groups;
  }
  throw new Error('Too many groups to resolve safely. Open the report and select a group.');
}

export function restrictTickets(data:Phase8TargetedCandidatesResponse, businessId:string, scope:TicketScope,
  groups: {id:string;chit_denomination:number}[]) {
  if (data.business_id!==businessId) throw new Error('Business changed. Refresh the list.');
  const allowed=new Set(groups.filter(g=>Number(g.chit_denomination)===scope.denomination).map(g=>g.id));
  const ids=scope.ids && new Set(scope.ids);
  let rows=data.candidates.filter(c=>c.outstanding_amount>0 &&
    (!ids || ids.has(c.installment_id)) && (!scope.denomination || allowed.has(c.chit_group_id)) &&
    (!scope.overdue || c.is_overdue) && (!scope.partial || c.amount_paid>0) &&
    (!scope.period || c.payment_deadline>=scope.period.from && c.payment_deadline<=scope.period.to));
  if (scope.exclude) {
    const excluded=new Set(rows.filter(c=>normalize(c.member_name)===normalize(scope.exclude!)).map(c=>c.member_id));
    if (excluded.size!==1 || [...excluded].some(id=>!id))
      throw new Error('I could not identify one member to leave out. Check the exact name and review the list manually.');
    rows=rows.filter(c=>!excluded.has(c.member_id));
  }
  const sum=rows.reduce((total,c)=>{
    const amount=rupeesToPaise(c.outstanding_amount);
    if (amount===null || !Number.isSafeInteger(total+amount)) throw new Error('Cannot verify outstanding amount.');
    return total+amount;
  },0);
  return {...data,candidates:rows,summary:{
    total_unpaid_partial:rows.length, total_outstanding:paiseToRupees(sum),
    eligible_wa_sms_count:rows.filter(c=>c.eligible_wa_sms).length,
    eligible_email_count:rows.filter(c=>c.eligible_email).length,
    callable_count:rows.filter(c=>c.can_direct_call).length,
    excluded_opted_out_wa:rows.filter(c=>c.whatsapp_opted_out).length,
    excluded_opted_out_email:rows.filter(c=>c.email_opted_out).length,
    excluded_no_email:rows.filter(c=>!c.member_email).length,
    excluded_no_phone:rows.filter(c=>!c.normalized_phone).length,
  }};
}
