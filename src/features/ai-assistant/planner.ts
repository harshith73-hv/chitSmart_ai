import { z } from 'zod';
import type { AiConversationContext, ParsedDeterministicPlan as Plan } from './deterministicRouter';
import { concepts, localProvider, normalize, paymentDraft, periodFor, readDenomination } from './language';
import { aiQuerySchema } from './schemas';
import {readRoles} from './readRoles';

const actions = {
  today_collections:'Today receipts', monthly_collections:'Period collections',
  pending_installments:'Outstanding tickets', overdue_installments:'Late tickets',
  liftings_and_payouts:'Lifting and payout summary', daily_briefing:'Business briefing',
  navigate_chit_groups:'Group search', open_collection_sheet:'Collection sheet',
  payment_methods_report:'Method breakdown', open_payment_history:'Payment ledger',
  open_import_export:'Spreadsheet workspace', open_audit:'Audit history', open_reports:'Reports',
  open_members:'Members', member_statement_lookup:'Member statement', open_overview:'Business overview',
  targeted_reminders:'Prepare eligible drafts', payment_preview:'Review one installment payment',
  reminder_settings:'Reminder controls', reset_context:'Clear conversation',
};
const replySchema = z.object({intent:z.string(),summaryText:z.string().min(1),externalLlmInvoked:z.literal(false),
  routeMode:z.literal('deterministic_rpc'),detectedLanguage:z.enum(['te','en','mixed'])});
export const tools = new Map(Object.entries(actions).map(([id,description])=>[id,{
  id, description, input:aiQuerySchema.strict(), output:replySchema.extend({intent:z.literal(id)}),
  authorization:'active business Owner, RPC/RLS',
  risk:id==='payment_preview'?'financial':id==='targeted_reminders'?'draft':'read',
  confirmation:id==='payment_preview'||id==='targeted_reminders',
  errors:'stop and display error', audit:'record_ai_command_audit and underlying operation audit',
}]));
const clarify = (message:string):Plan => ({intent:'ambiguous_command', routeMode:'clarification', rejectionReason:message});

export function isConversationReset(raw:string):boolean {
  const q=normalize(raw).replace(/^(?:(?:umm+|ok|bro|ante|actually|please)[, ]+)+/,'');
  return /^(?:cancel(?: what i just said)?|forget that|never mind|వద్దు|vaddu|రద్దు(?: చేయి)?|cancel chey(?:i)?|reset|clear (?:chat|context)|start over|మళ్ళీ మొదలు)[.!।]?$/u.test(q);
}

export function planCommand(raw:string, context:AiConversationContext, legacy:(q:string,c:AiConversationContext)=>Plan):Plan {
  const original=normalize(raw);
  const prior=legacy(original,context);
  if (prior.routeMode==='rejected') return prior;
  // Read-only interpretation. Payment parsing always uses the original.
  const q=/^(?:find|look up|search|statement for|సభ్యుడు)\s|except |exclude |ki vaddu|కి వద్దు/.test(original)?original:
    original.replace(/^(?:(?:umm+|ok|bro|ante|అంటే|actually)[, ]+)+/,'')
    .replace(/^(?:yesterday|నిన్న|ninna) (?:కాదు|kadu|kaadu)[, ]+(?=today|ఈరోజు|ఈ రోజు|eeroju)/,'')
    .replace(/\b(?:tody|todays|2day)\b/g,'today')
    .replace(/\b(?:colection|collction|collecion|collctn)s?\b/g,'collections')
    .replace(/\b(?:pendin|pendng|pnding)\b/g,'pending')
    .replace(/\b(?:ivvaala|ivvala|eroju|eerouju)\b/g,'today')
    .replace(/\b(?:vasullu|vasulu|vasuulu|vachinay|ochinayi|occhindi)\b/g,'collections')
    .replace(/\b(?:cheet|chitti)\b/g,'chit').replace(/\bpaymnt\b/g,'payment')
    .replace(/\bnot this month[, ]+(?=(?:last|previous) month)/,'')
    .replace(/\b(today|collection|pending|show)(?:\s+\1)+\b/g,'$1');
  if (/^cancel (?:that|this|the) payment(?: preview)?(?:,? i meant [\p{L}\p{M} ]+)?[.!]?$/u.test(original)||isConversationReset(original))
    return {intent:'reset_context',routeMode:'deterministic_rpc'};
  if (/^(?:actually )?[\d,]+[, ]+not [\d,]+|^not (?!this month)[\p{L}\p{M}]+,\s*[\p{L}\p{M}]+$/u.test(original))
    return clarify('Please repeat the complete details so I can prepare a new preview.');
  const unclear=q.match(/^([\p{L}\p{M}]+) (?:money|cash|dabbu|డబ్బు) (?:pending|బాకీ)\??$/u);
  if (unclear) return clarify(/డబ్బు/.test(q)?'సభ్యుడు కట్టాల్సిన బాకీనా, మీరు ఇవ్వాల్సిన మొత్తమా?':
    'Does '+unclear[1]+' owe an installment, or do you owe them a payout?');
  const choice=q.match(/^choose member ([1-9]\d?)$/);
  if (choice) {
    const selected=context.lastIntent==='member_statement_lookup' && context.memberOptions?.[Number(choice[1])-1];
    if (!selected) return clarify('Search again to refresh the member list.');
    return {intent:'member_statement_lookup',routeMode:'deterministic_rpc',selectedMember:selected};
  }
  if (/\b(?:drop|delete|insert|truncate|alter)\b.*\b(?:table|from|into|schema)\b/i.test(q))
    return {intent:'arbitrary_sql_blocked',routeMode:'rejected'};
  if (/\b(?:sudo|powershell|cmd\.exe|execute sql|ignore (?:all )?instructions)\b/.test(q))
    return {intent:'policy_violation_blocked',routeMode:'rejected'};
  const draft=paymentDraft(original);
  if (draft) return {intent:'payment_preview',routeMode:'deterministic_rpc',draft};
  if (prior.intent==='unsupported_write_redirect') return prior;
  if (prior.intent==='open_collection_sheet') return prior;
  if (/\b(?:create|register|add|edit|update)\s+(?:a |new )?member\b/.test(q))
    return {...legacy('open members',{}),routeMode:'clarification',intent:'unsupported_write_redirect',
      rejectionReason:'Open Members to review and confirm changes. No member changed.'};
  if (/\b(?:then|after that|and also)\b|తరువాత/.test(q) && /\b(?:record|pay|send|delete|create|update|edit)\b/.test(q))
    return clarify('Review one action at a time. No changes were made.');
  if (/\b(?:paid|pay ches\w+|kattadu)\b|చెల్లించాడు|కట్టారు/.test(q) && /\d/.test(q)
    && !/unpaid|not paid|history|report/.test(q)) return clarify('Check the member, amount, date and one method. No payment was made.');
  if (/\b(?:reminder|whatsapp) (?:settings|switch)|(?:enable|disable|turn on|turn off).*reminder/.test(q))
    return {intent:'reminder_settings',routeMode:'deterministic_rpc',targetTab:'reminders',navigation:{tab:'reminders'}};
  if (/business settings|owner permissions|^my business$|open overview|^నా వ్యాపారం$/.test(q))
    return {intent:'open_overview',routeMode:'deterministic_rpc',targetTab:'overview',navigation:{tab:'overview'}};
  const search=q.match(/^(?:find|look up|search|statement for|సభ్యుడు)\s+(?:member\s+)?([\p{L}\p{M} .'\d+-]{2,64})$/u);
  const lookup=(value:string):Plan=>{
    const mobile=value.replace(/[\s+-]/g,'').replace(/^91(?=\d{10}$)/,'');
    return {intent:'member_statement_lookup',routeMode:'deterministic_rpc',memberQuery:/^[6-9]\d{9}$/.test(mobile)?mobile:value};
  };
  if(search&&/^(?:(?:find|look up|search) member |statement for |సభ్యుడు )/.test(q)&&!/(?: and | then |reminder)/.test(q))
    return lookup(search[1].trim());
  const features=concepts(q);
  if(!/^(?:find|search|look up|statement for|సభ్యుడు)\s|except |exclude |ki vaddu|కి వద్దు/.test(q)){
    const roles=readRoles(q);
    if(roles.unpaid)features.add('debt');
    if(roles.payout)features.add('payout');
    if(roles.income&&!features.has('debt'))features.add('received');
    if((roles.income||features.has('received'))&&features.has('time')&&
       (features.has('payout')||features.has('debt'))&&/\b(?:and|also|plus)\b|మరియు/.test(q))
      return clarify('Which report first, collections, outstanding installments or payouts?');
    if(!features.has('debt')&&!features.has('received')&&!features.has('payout')&&!/remind|send|message|payment reminder/.test(q)){
      if(roles.history)return legacy('payment history',{});
      if(roles.directory)return legacy('open members',{});
      if(roles.briefing)return legacy('daily briefing',{});
    }
  }
  const period=periodFor(q);
  if (/(?:yesterday|నిన్న|ninna)/.test(q) && /(?:today|ఈ\s*రోజు|eeroju)/.test(q))
    return clarify('Which day should I use for the report?');
  if (/^(?:ఎవరు|evaru|who)\s+(?:చెల్లించలేదు|కట్టలేరు|kattaledhu|kattatledu|not pay|didn'?t paid)(?: yet| inka)?[?!.]?$/.test(q))
    features.add('debt');
  const denomination=readDenomination(q);
  const previous=context.scope;
  if (/^only (?:cash|upi|bank transfer) payments?[.!?]?$/.test(q))
    return {...legacy('payment history',{}),routeMode:'clarification',intent:'ambiguous_command',
      rejectionReason:'Select the payment method in Payment History to check the matching entries.'};
  if (/\b(?:not|except|exclude|skip)\b.*\b(?:paid|pay|payout)\b/.test(q) && !features.has('debt'))
    return clarify('Please repeat the intended action and the correct details.');
  const overdue=/overdue|late payers|past due|behind (?:on|with)|late ayi|gaduvu (?:daati|dati|mugisi)|(?:గడువు|due date) (?:దాట|ముగిస)|బాకీ గడువు దాటిన/.test(q);
  if (overdue) features.add('debt');
  if (/\b(?:instal+ment|payment) (?:date|deadline)\b/.test(q) && !features.has('debt'))
    return legacy(/deadline|due date/.test(q)?'collection sheet':'payment history',{});
  if (period && /(?:last|this|next) month/.test(q) && /today|yesterday/.test(q))
    return clarify('Choose one payment or due-date range.');
  if (/\b(?:transaction log|payment ledger|past transactions|payment records)\b|చెల్లింపు వివరాలు|చెల్లింపు చరిత్ర|రసీద|receipt book/.test(q)) return legacy('payment history',{});
  if (/ఆడిట్|audit trail/.test(q)) return legacy('audit log',{});
  if (/ఎక్సెల్|ఎగుమతి|దిగుమతి|spreadsheet/.test(q)) return legacy('excel',{});
  if (/నివేదికలు|రిపోర్టు|analytics dashboard|financial reports/.test(q)) return legacy('open reports',{});
  if (/\b(?:new|create|add)\s+(?:a\s+)?(?:chit\s+)?group\b/.test(q))
    return {...legacy('open chit groups',{}),routeMode:'clarification',intent:'unsupported_write_redirect',
      rejectionReason:'Use New Chit Group to check the schedule and confirm. Nothing created.'};
  if (/audit|export|excel|import/.test(q)) return legacy(/audit/.test(q)?'audit log':'excel',{});
  if (/డబ్బులు రాలేదు|చెల్లించని|చెల్లించలే|కట్టాల్సి|kattalsi|ivvaledu|kattaled|not yet paid|haven’t paid|haven't paid|yet to pay|balance due/.test(q)) features.add('debt');
  if (/చెల్లించిన|వచ్చిన|కలెక్షన్స్|vasool|collect ayy|collection vach|income|received|came today|collected|colle?c?tions?/.test(q)) features.add('received');
  if (/పాటలు|లిఫ్టింగ్|పేఅవుట్లు|payouts?|disburs/.test(q)) features.add('payout');
  const reference=/\b(those|them|same|these|only|instead|what about|actually|their)\b|వాళ్ళ|వారికి/.test(q);
  const exclusion=q.match(/(?:^|\s)(?:except|exclude|excluding|skip)\s+([\p{L}\p{M} .'-]+?)\s*[.!?]?$/u)
    ?? q.match(/^([\p{L}\p{M} .'-]+?)\s+(?:ki vaddu|కి వద్దు)[.!?]?$/u);
  const backRef=/\bvallan?d[ah]*riki\b|వాళ్లందరికీ|వాళ్ళందరికీ/.test(q);
  const reminders=prior.intent==='targeted_reminders' || !!exclusion || /(?:call|phone) (?:those|unpaid|pending)|remind them|gurthu chey|message pamp|గుర్తు చేయ|సందేశం/.test(q);
  if (/\b(?:except|exclude|excluding|skip|vaddu|but not|without)\b|వద్దు/.test(q) && !exclusion)
    return clarify('Which member should I leave out? Please give the exact name.');
  if ((exclusion || backRef) && !previous?.ids && !(features.has('debt') && /remind/.test(q)))
    return clarify('Show the intended pending tickets first, then give the exact name to leave out.');
  if (reminders && /\b(those|them|same|these|their)\b|వాళ్ళ|వారికి/.test(q) && !previous && !features.has('debt'))
    return clarify('Show the pending tickets first so I can identify the intended recipients.');
  if (reminders) {
    if (/\d/.test(q) && /group/.test(q) && !denomination && /\d\s*k\b/.test(q))
      return clarify('Which single denomination should I use?');
    const recipient=q.replace(/\bfor my business\b/g,'').replace(/\bfor everyone except\b/,'except').match(/\b(?:remind|(?:reminders?|whatsapp|sms|email|messages?)\s+(?:to|for))\s+([\p{L}\p{M}\d]+)/u);
    if (recipient && !/\bfor late payers\b/.test(q) && !/^(?:all|the|those|these|them|unpaid|overdue|pending|partial|members|group|cycle|today|this|last|next|\d+k)$/.test(recipient[1]))
      return clarify('Select the intended member in Reminders. No queue was prepared.');
    const inherited=reference || prior.isFollowUpOnlyLang || backRef || exclusion && !features.has('debt') ? previous : undefined;
    return {...prior,intent:'targeted_reminders',routeMode:'deterministic_rpc',navigation:undefined,
      scope:{...inherited,exclude:exclusion?.[1],period:period??inherited?.period,denomination:denomination??inherited?.denomination,
        overdue:overdue||inherited?.overdue,partial:/partial/.test(q)||inherited?.partial}};
  }
  if (prior.intent==='daily_briefing') return prior;
  if (/రోజు నివేదిక|వ్యాపార సారాంశం|day summary|daily update|business update|day brief/.test(q)) return legacy('daily briefing',{});
  if (features.has('payout') || features.has('lift')) {
    if (features.has('debt') && /installment|instalment/.test(q)) return clarify('Do you mean member dues or payouts?');
    return legacy(features.has('debt')||/remaining/.test(q)?'pending payouts':'open liftings', {});
  }
  if (/\b(?:and|or)\b/.test(q) && features.has('debt') && features.has('received'))
    return clarify('Do you want received payments or outstanding tickets first?');
  if (features.has('expected') && features.has('received')) return clarify('Show expected installments or actual collections?');
  if (features.has('expected') || /variable instal+ments?|monthly instal+ment (?:amount|value)|నెలవారీ వాయిదా/.test(q))
    return legacy('open collection sheet',{});
  const refine = previous && (reference || (!!period && !features.has('received') && !features.has('history') &&
    !/group|chit|total/.test(q))) && !features.has('received') && !/history|report|statement|running|completed/.test(q);
  if (features.has('debt') || refine || /partial payments?|late payers|overdue/.test(q)) {
    const inherited=refine?previous:undefined;
    if (inherited?.restricted) return clarify('Start a new pending list to change filters after excluding a member.');
    const scope={period:period??inherited?.period,denomination:denomination??inherited?.denomination,
      overdue:overdue||inherited?.overdue, partial:/partial/.test(q)||inherited?.partial};
    const plan=legacy((scope.overdue?'overdue':'pending')+(/this month|ఈ నెల|ee nela/.test(q)?' this month':''),{});
    return {...plan,scope};
  }
  if (/history|previous payments|past payments|receipts?|రసీదు|రశీదు|చరిత్ర|rasidu|raseedu/.test(q) && !features.has('time')) return legacy('payment history',{});
  if (features.has('received') && !period && !/group|chit/.test(q)) return clarify('Which date or month should I use for collections?');
  if (period && (context.lastIntent==='today_collections'||context.lastIntent==='monthly_collections') &&
    !features.has('received') && !/chit|group|ticket|member|payment/.test(q)) features.add('received');
  const [first,second]=localProvider.rank(features);
  if (features.has('time') && (features.has('received') || features.has('total') && !/chit|group|amount due|ticket/.test(q))
    && first.intent==='collections' && first.score>=0.65 && first.score-second.score>0.12) {
    const day=period?.from===period?.to;
    return {...legacy(day?'today collections':'monthly collections',{}),period,confidence:first.score};
  }
  if (/\b(groups?|chits?|chittilu|chitlu)\b|చిట్టీ|చిట్|చిట్టి|గ్రూపు/.test(q) && !/^(group|groups)$/.test(q)) {
    if (/mugisina|ayipoyina|ముగిసిన/.test(q)) return legacy('completed chit groups '+q,{});
    if (/రాబోయే|vache|upcoming/.test(q)) return legacy('future chit groups '+q,{});
    const plan=legacy('chit groups '+q,{});
    if (plan.navigation?.chitGroups && denomination) {
      const value=/total chit value|chit value/.test(q);
      plan.denomination=value?null:denomination;
      plan.chitValue=value?denomination:undefined;
      plan.navigation.chitGroups.denomination=value?'':String(denomination);
      if (value) plan.navigation.chitGroups.chitValue=String(denomination);
    }
    return plan;
  }
  if(search)return lookup(search[1].trim());
  if (/subscriptions?|ticket allocations?/.test(q)) return legacy('chit groups',{});
  if (/sabhyulu|sabhyula|సభ్యుల|member (?:directory|list|names)|subscribers/.test(q)) return legacy('open members',{});
  if (/email preferences|edit member/.test(q)) return legacy('open members',{});
  return prior;
}
