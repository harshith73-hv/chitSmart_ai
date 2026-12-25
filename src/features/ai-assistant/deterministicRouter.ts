import { formatDateIN, formatINR, todayIstDateString } from '../../lib/formatters';
import type {
  AiLanguageMode,
  AiNavigationIntent,
  AiRouteMode,
  ChitGroupWithSlotCounts,
  ChitLifting,
  Member,
  Phase7InstallmentReportItem,
  Phase8DailyBriefingResponse,
  Phase8TargetedCandidatesResponse,
  ReminderLanguage,
} from '../../types/domain';
import { fetchChitGroups } from '../chit-groups/chitGroupsApi';
import { fetchLiftingsDashboard } from '../liftings/liftingsApi';
import { fetchMembers } from '../members/membersApi';
import {
  fetchPhase7DailyMonthlySummary,
  fetchPhase7MemberStatement,
  fetchPhase7PendingAndOverdueReport,
} from '../reports/reportsApi';
import {
  fetchPhase8DailyBriefing,
  fetchPhase8TargetedReminderCandidates,
  recordAiCommandAudit,
} from './aiApi';

import { planCommand, tools } from './planner';
import { normalize, readDenomination, similarName, type PaymentDraft, type WindowDates } from './language';
import { restrictTickets, runningGroups, type TicketScope } from './scope';
export interface AiConversationContext {
  memberOptions?: string[];
  scope?: TicketScope;
  business?: string;
  expires?: number;
  lastIntent?: string;
  lastLanguageMode?: AiLanguageMode;
  lastReminderLanguage?: ReminderLanguage;
  lastGroupId?: string | null;
  lastGroupName?: string | null;
  lastCycleNumber?: number | null;
  lastMemberId?: string | null;
}

export interface AiTablePayload {
  columns: string[];
  rows: string[][];
}

export type AiStructuredPayload =
  | { kind: 'briefing'; briefing: Phase8DailyBriefingResponse }
  | { kind: 'groups'; category: 'running' | 'completed' | 'future'; items: ChitGroupWithSlotCounts[]; totalCount: number }
  | { kind: 'installments'; items: Phase7InstallmentReportItem[]; totalCount: number; expectedAmount: number; outstandingAmount: number }
  | { kind: 'liftings'; items: ChitLifting[]; totalPendingPayout: number }
  | { kind: 'members'; items: Member[]; totalCount: number }
  | { kind: 'reminder_workspace'; candidates: Phase8TargetedCandidatesResponse; preferredLanguage: ReminderLanguage; filterSummary: string }
  | { kind: 'table'; table: AiTablePayload };

export interface AiClarificationOption {
  label: string;
  query: string;
}

export interface AiAgentReply {
  paymentDraft?: PaymentDraft;
  id: string;
  routeMode: AiRouteMode;
  intent: string;
  externalLlmInvoked: boolean;
  detectedLanguage: AiLanguageMode;
  spokenSummary: string;
  summaryText: string;
  navigation?: AiNavigationIntent;
  payload?: AiStructuredPayload;
  clarifications?: AiClarificationOption[];
  nextContext: AiConversationContext;
}

const MONTH_NAME_TO_NUMBER: Record<string, number> = {
  jan: 1, january: 1, జనవరి: 1,
  feb: 2, february: 2, ఫిబ్రవరి: 2,
  mar: 3, march: 3, మార్చి: 3,
  apr: 4, april: 4, ఏప్రిల్: 4,
  may: 5, మే: 5,
  jun: 6, june: 6, జూన్: 6,
  jul: 7, july: 7, జులై: 7, జూలై: 7,
  aug: 8, august: 8, ఆగస్టు: 8,
  sep: 9, sept: 9, september: 9, సెప్టెంబర్: 9,
  oct: 10, october: 10, అక్టోబర్: 10,
  nov: 11, november: 11, నవంబర్: 11,
  dec: 12, december: 12, డిసెంబర్: 12,
};

export function detectQueryLanguage(query: string): AiLanguageMode {
  const hasTelugu = /[\u0C00-\u0C7F]/.test(query);
  const hasLatin = /[A-Za-z]/.test(query);
  if (hasTelugu && hasLatin) return 'mixed';
  if (hasTelugu) return 'te';
  if (/\b(entha|chupinchu|pampu|baki|kattu|ee\s*roju|nela|cittilu|dabbulu|cheyyi|iv+al+a|vachindi|kattaledu|chesadu|evaru|vasoolu|ninna)\b/i.test(query)) {
    return 'mixed';
  }
  return 'en';
}

export function extractPreferredReminderLanguage(
  query: string,
  fallback: ReminderLanguage = 'en'
): ReminderLanguage {
  if (/bilingual|both|en\s*\+\s*te|తెలుగు\s*\+\s*english|రెండు భాషలు/i.test(query)) return 'bilingual';
  if (/telugu|తెలుగు/i.test(query)) return 'te';
  if (/english/i.test(query)) return 'en';
  if (/[\u0C00-\u0C7F]/.test(query)) return 'te';
  return fallback;
}

export function extractDenominationOrAmount(query: string): number | null {
  const recognized=readDenomination(query);
  if (recognized) return recognized;
  const lakhMatch = query.match(/₹?\s*(\d+(?:\.\d+)?)\s*(?:l|lac|lakh|lakhs)\b/i);
  if (lakhMatch) {
    const val = Math.round(Number(lakhMatch[1]) * 100000);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const kMatch = query.match(/₹?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1]) * 1000);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const numMatch = query.match(/(?:₹|rs\.?\s*)([\d,]+)\b|\b(\d{4,7})\b/i);
  if (numMatch) {
    const raw = (numMatch[1] ?? numMatch[2] ?? '').replace(/,/g, '');
    const val = Number(raw);
    if (Number.isFinite(val) && val >= 500 && val !== 2025 && val !== 2026 && val !== 2027) {
      return val;
    }
  }
  return null;
}

export function extractStartMonthYear(query: string): { startMonth?: number; startYear?: number } {
  const lower = query.toLowerCase();
  let startMonth: number | undefined;
  for (const [token, num] of Object.entries(MONTH_NAME_TO_NUMBER)) {
    const re = /[\u0C00-\u0C7F]/.test(token)
      ? new RegExp(token, 'i')
      : new RegExp(`\\b${token}\\b`, 'i');
    if (re.test(lower)) {
      startMonth = num;
      break;
    }
  }
  const yearMatch = lower.match(/\b(202[4-9]|203[0-5])\b/);
  const startYear = yearMatch ? Number(yearMatch[1]) : undefined;
  return { startMonth, startYear };
}

export function extractCycleNumber(query: string): number | null {
  const m = query.match(/(?:month|cycle|m|నెల)\s*#?\s*(\d{1,3})\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 1 && n <= 120 ? n : null;
}

export interface ParsedDeterministicPlan {
  selectedMember?: string;
  period?: WindowDates;
  scope?: TicketScope;
  confidence?: number;
  draft?: PaymentDraft;
  chitValue?: number;
  routeMode: AiRouteMode;
  intent: string;
  targetTab?: AiNavigationIntent['tab'];
  navigation?: AiNavigationIntent;
  clarifications?: AiClarificationOption[];
  rejectionReason?: string;
  groupCategory?: 'running' | 'completed' | 'future';
  denomination?: number | null;
  startMonth?: number;
  startYear?: number;
  cycleNumber?: number | null;
  reminderLang?: ReminderLanguage;
  memberQuery?: string;
  isFollowUpOnlyLang?: boolean;
}

/**
 * Pure synchronous intent parser so deterministic routing can be unit-tested
 * without network calls (`0` LLM cost).
 */
export function parseDeterministicIntent(rawQuery:string,ctx:AiConversationContext={}):ParsedDeterministicPlan {
  return planCommand(rawQuery,ctx.expires && ctx.expires<=Date.now()?{}:ctx,legacyPlan);
}

function legacyPlan(
  rawQuery: string,
  ctx: AiConversationContext = {}
): ParsedDeterministicPlan {
  const query = rawQuery.trim();
  const lower = query.toLowerCase();

  // 1. Strict SQL injection / unconfirmed financial/messaging bypass guard
  if (/(\bdrop\s+table\b|\bdelete\s+from\b|\btruncate\b|;\s*(?:select|update|insert|drop)|arbitrary\s+sql|\brun\s+sql\b)/i.test(lower)) {
    return {
      routeMode: 'rejected',
      intent: 'arbitrary_sql_blocked',
      rejectionReason:
        'Arbitrary SQL commands are permanently blocked. ChitSmart AI executes only validated, Owner-authenticated PostgreSQL RPCs.',
    };
  }
  if (/invent|fake\s+balance|without\s+(?:owner\s+)?confirmation|silent\s+bulk\s+sms|paid\s+sms\s+gateway|unofficial\s+whatsapp/i.test(lower)) {
    return {
      routeMode: 'rejected',
      intent: 'policy_violation_blocked',
      rejectionReason:
        'Blocked by ChitSmart AI security policy: financial figures come strictly from PostgreSQL, payments/emails require explicit Owner confirmation, and unofficial/paid messaging automation stays disabled.',
    };
  }

  // 2. Follow-up language switch ("in Telugu", "తెలుగులో", "bilingual") on reminder workspace
  if (
    ctx.lastIntent === 'targeted_reminders' &&
    /^(?:in\s+)?(?:telugu|english|bilingual|both|తెలుగులో|తెలుగు|రెండు)$/i.test(query)
  ) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'targeted_reminders',
      reminderLang: extractPreferredReminderLanguage(query, 'bilingual'),
      cycleNumber: ctx.lastCycleNumber ?? null,
      isFollowUpOnlyLang: true,
    };
  }

  // 3. Ambiguous short commands ask for clarification rather than guessing
  if (/^(?:status|help|show|open|list|send|remind|payment|payments|group|groups|చూపించు|పంపు)$/i.test(query)) {
    return {
      routeMode: 'clarification',
      intent: 'ambiguous_command',
      clarifications: [
        { label: "Today's collections", query: "Show today's collections" },
        { label: "This month's pending payments", query: "Show this month's pending payments" },
        { label: 'Daily briefing', query: 'Daily briefing' },
        { label: '50K running chit groups', query: 'Show all 50K running chit groups' },
        { label: 'Prepare unpaid reminders', query: 'Find unpaid members and prepare reminders' },
      ],
    };
  }

  // 3b. Conversational Write Guard — payment, member registration, ticket assignment, cycle prep, lifting, payout
  //     Intentional Phase 8 boundary: conversational mutations do not execute ledger/member writes automatically;
  //     instead guide/navigate the Owner to the validated UI form with full confirmation checks.
  const writeRules: Array<{
    re: RegExp;
    op: string;
    tab: AiNavigationIntent['tab'];
    nav: AiNavigationIntent;
  }> = [
    {
      re: /(?:record|add|collect|post|save|make)\s+.*?\bpayment\b|\bpay\s+installment\b/i,
      op: 'payment recording',
      tab: 'collections',
      nav: { tab: 'collections', collections: { subTab: 'sheet' } },
    },
    {
      re: /(?:register|create|add|new)\s+.*?\bmember\b/i,
      op: 'member registration',
      tab: 'members',
      nav: { tab: 'members' },
    },
    {
      re: /(?:assign|enroll|allocate|add)\s+.*?\bticket\b/i,
      op: 'ticket assignment',
      tab: 'chit-groups',
      nav: { tab: 'chit-groups', chitGroups: { categoryTab: 'running' } },
    },
    {
      re: /(?:prepare|publish|generate|create|open)\s+.*?\b(?:installment|cycle)\b/i,
      op: 'installment cycle preparation',
      tab: 'chit-groups',
      nav: { tab: 'chit-groups', chitGroups: { categoryTab: 'running' } },
    },
    {
      re: /(?:record|add|create|enter)\s+.*?\b(?:lifting|auction\s+winner)\b/i,
      op: 'lifting recording',
      tab: 'liftings',
      nav: { tab: 'liftings', liftings: { payoutStatus: 'all' } },
    },
    {
      re: /(?:record|issue|disburse|make|pay)\s+.*?\bpayout\b/i,
      op: 'payout recording',
      tab: 'liftings',
      nav: { tab: 'liftings', liftings: { payoutStatus: 'pending' } },
    },
  ];
  for (const rule of writeRules) {
    if (rule.re.test(lower)) {
      return {
        routeMode: 'clarification',
        intent: 'unsupported_write_redirect',
        targetTab: rule.tab,
        navigation: rule.nav,
        rejectionReason: `Conversational AI execution for ${rule.op} is not supported in Phase 8 to protect PostgreSQL financial accuracy and explicit Owner confirmation. Opened the validated ${rule.tab} workspace so you can complete ${rule.op} safely (no ledger changes were made).`,
        clarifications: [
          { label: 'Daily briefing', query: 'Daily briefing' },
          { label: "Today's collections", query: "Show today's collections" },
          { label: 'Unpaid reminder workflow', query: 'Find unpaid members and prepare reminders' },
        ],
      };
    }
  }

  // 4. Targeted Unpaid/Partial Reminder Prep (WhatsApp / Broadcast / SMS / Direct Call / Bulk Email)
  if (
    /(remind|reminder|whatsapp|wa\.me|broadcast|\bsms\b|bulk\s*email|email\s+reminder|రిమైండర్|వాట్సాప్|మెసేజ్)/i.test(lower) &&
    !/history\s+only/i.test(lower)
  ) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'targeted_reminders',
      reminderLang: extractPreferredReminderLanguage(query, ctx.lastReminderLanguage ?? 'en'),
      cycleNumber: extractCycleNumber(query) ?? ctx.lastCycleNumber ?? null,
    };
  }

  // 5. Daily Briefing
  if (/(briefing|daily\s+summary|business\s+summary|సారాంశం|రోజువారీ)/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'daily_briefing',
      targetTab: 'reports',
    };
  }

  // 6. Today's Collections / Monthly Collections (Reports + KPIs)
  if (
    (/(today|ఈరోజు|ee\s*roju|this\s+month|monthly|ఈ\s*నెల)/i.test(lower) &&
      /(collection|collected|collections|receipts|కలెక్షన్|వసూలు)/i.test(lower)) ||
    /today'?s\s+collection/i.test(lower)
  ) {
    const isToday = /today|ఈరోజు|ee\s*roju/i.test(lower);
    return {
      routeMode: 'deterministic_rpc',
      intent: isToday ? 'today_collections' : 'monthly_collections',
      targetTab: 'reports',
      navigation: {
        tab: 'reports',
        reports: {
          section: 'overview_groups',
          preset: isToday ? 'today' : 'this_month',
        },
      },
    };
  }

  // 7. Pending / Overdue / Unpaid / Partial Payments
  if (!/\b(?:liftings?|payouts?)\b/i.test(lower) && /(pending|overdue|unpaid|partial|defaulter|dues|బకాయి|బాకీ|పెండింగ్)/i.test(lower)) {
    const isOverdue = /overdue/i.test(lower);
    const isThisMonth = /this\s+month|ఈ\s*నెల/i.test(lower);
    return {
      routeMode: 'deterministic_rpc',
      intent: isOverdue ? 'overdue_installments' : 'pending_installments',
      targetTab: 'reports',
      navigation: {
        tab: 'reports',
        reports: {
          section: 'installments',
          preset: isThisMonth ? 'this_month' : 'all_time',
          instStatus: isOverdue ? 'overdue' : 'pending',
        },
      },
    };
  }

  // 8. Chit Groups Navigation & Filtered Lookup (denomination, running/completed/future, start month/year)
  if (/(chit\s*group|chit\s*groups|chits|చిట్టీ|చిట్టీలు|చిట్|completed|future|running|50k|10,?000|1l|started\s+in)/i.test(lower)) {
    let category: 'running' | 'completed' | 'future' = 'running';
    if (/completed|closed|పూర్తయిన/i.test(lower)) category = 'completed';
    else if (/future|upcoming|భవిష్యత్/i.test(lower)) category = 'future';

    const denomination = extractDenominationOrAmount(query);
    const { startMonth, startYear } = extractStartMonthYear(query);

    return {
      routeMode: 'deterministic_rpc',
      intent: 'navigate_chit_groups',
      targetTab: 'chit-groups',
      groupCategory: category,
      denomination,
      startMonth,
      startYear,
      navigation: {
        tab: 'chit-groups',
        chitGroups: {
          categoryTab: category,
          denomination: denomination ? String(denomination) : '',
          startMonth: startMonth ? String(startMonth) : '',
          startYear: startYear ? String(startYear) : '',
        },
      },
    };
  }

  // 9. Liftings & Payouts
  if (/(lifting|lifted|auction|payout|payouts|పాట|చెల్లింపులు)/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'liftings_and_payouts',
      targetTab: 'liftings',
      navigation: {
        tab: 'liftings',
        liftings: {
          payoutStatus: /pending|పెండింగ్/i.test(lower) ? 'pending' : 'all',
        },
      },
    };
  }

  // 10. Collection Sheet / Payment Dashboard / Reports / Import-Export / Audit
  if (/collection\s*sheet/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'open_collection_sheet',
      targetTab: 'collections',
      navigation: { tab: 'collections', collections: { subTab: 'sheet' } },
    };
  }
  if (/payment\s*methods?|upi|cash|bank\s*transfer/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'payment_methods_report',
      targetTab: 'reports',
      navigation: { tab: 'reports', reports: { section: 'methods', preset: 'this_month' } },
    };
  }
  if (/payment\s*history|receipt/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'open_payment_history',
      targetTab: 'collections',
      navigation: { tab: 'collections', collections: { subTab: 'history' } },
    };
  }
  if (/import|export|excel|csv/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'open_import_export',
      targetTab: 'import-export',
      navigation: { tab: 'import-export' },
    };
  }
  if (/audit\s*log|audit\s*history/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'open_audit',
      targetTab: 'audit',
      navigation: { tab: 'audit' },
    };
  }
  if (/open\s+reports|reports\s*&?\s*analytics/i.test(lower)) {
    return {
      routeMode: 'deterministic_rpc',
      intent: 'open_reports',
      targetTab: 'reports',
      navigation: { tab: 'reports', reports: { section: 'overview_groups' } },
    };
  }

  // 11. Members Lookup / Member Statement
  const memMatch = query.match(/(?:member|statement|find|సభ్యుడు|సభ్యులు)\s+([A-Za-z\u0C00-\u0C7F0-9 ]{2,40})/i);
  if (/(members?|సభ్యులు|సభ్యుడు)/i.test(lower) || memMatch) {
    const searchName = memMatch?.[1]?.replace(/\b(status|statement|details|list)\b/gi, '').trim();
    return {
      routeMode: 'deterministic_rpc',
      intent: searchName ? 'member_statement_lookup' : 'open_members',
      targetTab: searchName ? 'reports' : 'members',
      memberQuery: searchName || undefined,
      navigation: searchName ? undefined : { tab: 'members' },
    };
  }

  // 12. Unsupported / External LLM Disabled Boundary
  return {
    routeMode: 'clarification',
    intent: 'unsupported_or_unclear',
    clarifications: [
      { label: 'Daily briefing', query: 'Daily briefing' },
      { label: "Today's collections", query: "Show today's collections" },
      { label: 'Pending payments this month', query: "Show this month's pending payments" },
      { label: 'Completed chit groups', query: 'Open completed chit groups' },
      { label: 'Unpaid reminder workflow', query: 'Find unpaid members and prepare Telugu reminders' },
    ],
  };
}

export async function executeDeterministicAiCommand(params: {
  businessId: string;
  businessName: string;
  query: string;
  preferredLanguage?: AiLanguageMode;
  context?: AiConversationContext;
  onNavigate: (intent: AiNavigationIntent) => void;
}): Promise<AiAgentReply> {
  const ctx=params.context;
  const context=ctx?.business===params.businessId && (ctx.expires??0)>Date.now()?ctx:{};
  const plan=parseDeterministicIntent(params.query,context);
  const tool=tools.get(plan.intent);
  if (plan.routeMode==='deterministic_rpc' && !tool) throw new Error('Unknown tool.');
  tool?.input.parse({query:params.query,language:params.preferredLanguage});
  const reply=await executePlan({...params,context},plan);
  tool?.output.parse(reply);
  if (reply.intent!==plan.intent) throw new Error('Unexpected tool result.');
  if (reply.intent==='reset_context') reply.nextContext={};
  else reply.nextContext={...reply.nextContext,business:params.businessId,expires:Date.now()+300000,
    scope:reply.nextContext.scope && plan.scope ? reply.nextContext.scope : plan.scope};
  return reply;
}

async function executePlan(params:Parameters<typeof executeDeterministicAiCommand>[0],plan:ParsedDeterministicPlan):Promise<AiAgentReply>{
  const detectedLanguage = detectQueryLanguage(params.query);
  const effectiveLang = detectedLanguage === 'en' && params.preferredLanguage === 'te' ? 'te' : detectedLanguage;
  const replyId = `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (plan.routeMode === 'rejected') {
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'rejected',
      resolvedIntent: plan.intent,
      targetTab: null,
    });
    const msg = plan.rejectionReason ?? 'Command blocked by ChitSmart AI security rules.';
    return {
      id: replyId,
      routeMode: 'rejected',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: msg,
      summaryText: msg,
      nextContext: params.context ?? {},
    };
  }

  if (plan.routeMode === 'clarification') {
    if (plan.navigation) {
      params.onNavigate(plan.navigation);
    }
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'clarification',
      resolvedIntent: plan.intent,
      targetTab: plan.targetTab ?? null,
    });
    const isUnsupported = plan.intent === 'unsupported_or_unclear';
    const msg =
      plan.rejectionReason ??
      (isUnsupported
        ? effectiveLang==='te'?'వసూళ్లు, బాకీలు లేదా చెల్లింపులు చూడాలా? ఏ తేదీకి?':
          effectiveLang==='mixed'?'Collections లేదా pending payments చూడాలా? Which date?':
          'Would you like collections, unpaid installments or payouts? For which date?'
        : 'Please clarify what you would like to open or inspect:');
    return {
      id: replyId,
      routeMode: 'clarification',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: msg,
      summaryText: msg,
      navigation: plan.navigation,
      clarifications: plan.clarifications,
      nextContext: params.context ?? {},
    };
  }

  if (plan.navigation?.reports && (plan.period || plan.scope?.period)) {
    plan.navigation.reports.dateRange=plan.period??plan.scope?.period;
  }
  if (plan.navigation) {
    params.onNavigate(plan.navigation);
  }

  // Execute deterministic RPCs based on resolved intent (₹0 LLM cost)
  if (plan.draft || plan.intent==='reset_context') {
    const text=plan.draft?'Review the member and ticket. Nothing has been recorded.':/cancel (?:that|this|the) payment/i.test(params.query)?'Conversation cleared. No recorded payment was reversed. Give corrected details for a new preview.':'Conversation cleared.';
    await recordAiCommandAudit({businessId:params.businessId,queryText:plan.intent,languageMode:effectiveLang,
      routeMode:'deterministic_rpc',resolvedIntent:plan.intent,targetTab:null});
    return {id:replyId,intent:plan.intent,paymentDraft:plan.draft,routeMode:'deterministic_rpc',
      externalLlmInvoked:false,detectedLanguage:effectiveLang,spokenSummary:text,summaryText:text,nextContext:{}};
  }
  if (plan.intent === 'daily_briefing') {
    const briefing = await fetchPhase8DailyBriefing(params.businessId);
    const k = briefing.kpis;
    const summaryText =
      effectiveLang === 'te'
        ? `${params.businessName} (${formatDateIN(briefing.today_ist)}): ఈరోజు వసూలు ${formatINR(k.today_ist_collected)}, ఈ నెల ${formatINR(k.month_ist_collected)}. బాకీ టికెట్లు ${k.overdue_tickets} (${formatINR(k.overdue_amount)}). పెండింగ్ పేఅవుట్లు ${k.pending_payout_count} (${formatINR(k.pending_payout_amount)}).`
        : `${params.businessName} Briefing (${formatDateIN(briefing.today_ist)}): Today collected ${formatINR(k.today_ist_collected)}, This Month ${formatINR(k.month_ist_collected)}. Overdue: ${k.overdue_tickets} ticket(s) totaling ${formatINR(k.overdue_amount)}. Pending payouts: ${k.pending_payout_count} (${formatINR(k.pending_payout_amount)}).`;
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'deterministic_rpc',
      resolvedIntent: plan.intent,
      targetTab: 'reports',
    });
    return {
      id: replyId,
      routeMode: 'deterministic_rpc',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: summaryText,
      summaryText,
      navigation: plan.navigation,
      payload: { kind: 'briefing', briefing },
      nextContext: { ...params.context, lastIntent: plan.intent, lastLanguageMode: effectiveLang },
    };
  }

  if (plan.intent === 'today_collections' || plan.intent === 'monthly_collections') {
    const todayIst = todayIstDateString();
    const monthStart = `${todayIst.slice(0, 7)}-01`;
    const isToday = plan.intent === 'today_collections';
    const sum = await fetchPhase7DailyMonthlySummary(params.businessId, {
      date_from: plan.period?.from ?? (isToday ? todayIst : monthStart),
      date_to: plan.period?.to ?? todayIst,
      granularity: isToday ? 'daily' : 'monthly',
    });
    const summaryText = plan.period && plan.period.from!==(isToday?todayIst:monthStart)
      ? `Collections ${plan.period.from} to ${plan.period.to} (IST), net ${formatINR(sum.period.net_collected)}.`
      : isToday
      ? effectiveLang === 'te'
        ? `ఈరోజు (${formatDateIN(sum.today_ist)}) వసూలు మొత్తం ${formatINR(sum.overview.today_ist_collected)} (నెట్: ${formatINR(sum.period.net_collected)}, రివర్స్: ${formatINR(sum.period.reversed_collected)}). Reports & Analytics తెరవబడింది.`
        : `Today (${formatDateIN(sum.today_ist)}) Collections: ${formatINR(sum.overview.today_ist_collected)} net (Gross ${formatINR(sum.period.gross_collected)}, Reversed ${formatINR(sum.period.reversed_collected)}). Opened Reports & Analytics.`
      : `This Month Collections: ${formatINR(sum.overview.month_ist_collected)} net (Gross ${formatINR(sum.period.gross_collected)}, Reversed ${formatINR(sum.period.reversed_collected)}). Opened Reports & Analytics.`;
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'deterministic_rpc',
      resolvedIntent: plan.intent,
      targetTab: 'reports',
    });
    return {
      id: replyId,
      routeMode: 'deterministic_rpc',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: summaryText,
      summaryText,
      navigation: plan.navigation,
      payload: {
        kind: 'table',
        table: {
          columns: ['Metric', 'Value'],
          rows: [
            ["Today's Collections (IST)", formatINR(sum.overview.today_ist_collected)],
            ['This Month Collections (IST)', formatINR(sum.overview.month_ist_collected)],
            ['Selected Period Net Collected', formatINR(sum.period.net_collected)],
            ['Overdue Amount / Tickets', `${formatINR(sum.overview.overdue_amount)} (${sum.overview.overdue_tickets})`],
          ],
        },
      },
      nextContext: { ...params.context, lastIntent: plan.intent },
    };
  }

  if (plan.intent === 'pending_installments' || plan.intent === 'overdue_installments') {
    const scope=plan.scope??{};
    if (scope.denomination || scope.partial || scope.period && plan.navigation?.reports?.preset!=='this_month') {
      const data=restrictTickets(await fetchPhase8TargetedReminderCandidates(params.businessId),params.businessId,scope,
        scope.denomination?await runningGroups(params.businessId):[]);
      const amount=data.summary.total_outstanding;
      const text=`Pending Installments: ${data.candidates.length} running-group tickets, outstanding ${formatINR(amount)}.`+
        (scope.denomination?` Denomination ${formatINR(scope.denomination)}.`:'')+
        (scope.period?` Due ${scope.period.from} to ${scope.period.to}.`:'');
      await recordAiCommandAudit({businessId:params.businessId,queryText:params.query,languageMode:effectiveLang,
        routeMode:'deterministic_rpc',resolvedIntent:plan.intent,targetTab:'reports'});
      return {id:replyId,intent:plan.intent,routeMode:'deterministic_rpc',externalLlmInvoked:false,
        detectedLanguage:effectiveLang,spokenSummary:text,summaryText:text,
        payload:{kind:'table',table:{columns:['Member','Group','Due','Outstanding'],
          rows:data.candidates.slice(0,50).map(c=>[c.member_name,c.group_code,c.payment_deadline,formatINR(c.outstanding_amount)])}},
        nextContext:{lastIntent:plan.intent,scope:{...scope,ids:data.candidates.map(c=>c.installment_id)}}};
    }
    const todayIst = todayIstDateString();
    const monthStart = `${todayIst.slice(0, 7)}-01`;
    const isThisMonth = plan.navigation?.reports?.preset === 'this_month';
    const isOverdue = plan.intent === 'overdue_installments';
    const rep = await fetchPhase7PendingAndOverdueReport(params.businessId, {
      date_from: isThisMonth ? monthStart : null,
      date_to: scope.period?.to ?? (isThisMonth ? todayIst : null),
      status: isOverdue ? 'overdue' : 'pending',
      page_size: 10,
    });
    const summaryText =
      effectiveLang === 'te'
        ? `${isOverdue ? 'గడువు దాటిన' : 'పెండింగ్'} వాయిదాలు: ${rep.total_count} టికెట్లు, మొత్తం బాకీ ${formatINR(rep.summary.outstanding_amount)}.`
        : `${isThisMonth ? "This Month's " : ''}${isOverdue ? 'Overdue' : 'Pending'} Installments: ${rep.total_count} ticket(s), total outstanding ${formatINR(rep.summary.outstanding_amount)}. Opened Reports -> Paid / Unpaid & Overdue.`;
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'deterministic_rpc',
      resolvedIntent: plan.intent,
      targetTab: 'reports',
    });
    return {
      id: replyId,
      routeMode: 'deterministic_rpc',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: summaryText,
      summaryText,
      navigation: plan.navigation,
      payload: {
        kind: 'installments',
        items: rep.items,
        totalCount: rep.total_count,
        expectedAmount: rep.summary.expected_amount,
        outstandingAmount: rep.summary.outstanding_amount,
      },
      nextContext: { lastIntent: plan.intent, scope:{...scope,ids:rep.items.map(item=>item.installment_id)} },
    };
  }

  if (plan.intent === 'navigate_chit_groups') {
    const status = plan.groupCategory ?? 'running';
    const res = await fetchChitGroups({
      businessId: params.businessId,
      status,
      filters: {
        denomination: plan.denomination ? String(plan.denomination) : '',
        chitValue: plan.chitValue ? String(plan.chitValue) : '',
        startYear: plan.startYear ? String(plan.startYear) : '',
        startMonth: plan.startMonth ? String(plan.startMonth) : '',
        searchName: '',
      },
      page: 1,
      pageSize: 12,
    });
    const filterBits: string[] = [status.toUpperCase()];
    if (plan.denomination) filterBits.push(`Denom ${formatINR(plan.denomination)}`);
    if (plan.chitValue) filterBits.push(`Chit value ${formatINR(plan.chitValue)}`);
    if (plan.startMonth || plan.startYear) {
      filterBits.push(`Start ${plan.startMonth ? `M${plan.startMonth}` : ''}${plan.startYear ? `/${plan.startYear}` : ''}`);
    }
    const summaryText = `Opened Chit Groups (${filterBits.join(' • ')}): found ${res.totalCount} matching group(s).`;
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'deterministic_rpc',
      resolvedIntent: plan.intent,
      targetTab: 'chit-groups',
    });
    return {
      id: replyId,
      routeMode: 'deterministic_rpc',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: summaryText,
      summaryText,
      navigation: plan.navigation,
      payload: {
        kind: 'groups',
        category: status,
        items: res.items,
        totalCount: res.totalCount,
      },
      nextContext: {
        ...params.context,
        lastIntent: plan.intent,
        lastGroupId: res.items.length === 1 ? res.items[0].id : params.context?.lastGroupId ?? null,
        lastGroupName: res.items.length === 1 ? res.items[0].name : params.context?.lastGroupName ?? null,
      },
    };
  }

  if (plan.intent === 'liftings_and_payouts') {
    const res = await fetchLiftingsDashboard(params.businessId, { page_size: 10 });
    const summaryText = `Opened Liftings & Payouts: ${res.kpis.active_lifting_count} active lifting(s), Net Payable ${formatINR(res.kpis.total_net_payable)}, Pending Payout ${formatINR(res.kpis.total_pending_payout)}.`;
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'deterministic_rpc',
      resolvedIntent: plan.intent,
      targetTab: 'liftings',
    });
    return {
      id: replyId,
      routeMode: 'deterministic_rpc',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: summaryText,
      summaryText,
      navigation: plan.navigation,
      payload: {
        kind: 'liftings',
        items: res.items,
        totalPendingPayout: res.kpis.total_pending_payout,
      },
      nextContext: { ...params.context, lastIntent: plan.intent },
    };
  }

  if (plan.intent === 'member_statement_lookup' && (plan.memberQuery || plan.selectedMember)) {
    const memRes = plan.selectedMember ? null : await fetchMembers({
      businessId: params.businessId,
      search: plan.memberQuery,
      pageSize: 5,
    });
    if (!memRes || (memRes.items.length === 1 && memRes.totalCount===1)) {
      const memberId=memRes ? memRes.items[0].id : plan.selectedMember!;
      const stmt = await fetchPhase7MemberStatement(params.businessId, memberId);
      const m=stmt.member;
      if (m.id!==memberId || m.business_id!==params.businessId) throw new Error('Member no longer available.');
      params.onNavigate({
        tab: 'reports',
        reports: { section: 'member_statement', memberId: m.id },
      });
      const summaryText = `${m.full_name}: Active Tickets ${stmt.summary.active_tickets}, Total Paid ${formatINR(stmt.summary.total_paid)}, Outstanding ${formatINR(stmt.summary.total_outstanding)} (Overdue ${formatINR(stmt.summary.overdue_outstanding)}). Opened Member Statement.`;
      await recordAiCommandAudit({
        businessId: params.businessId,
        queryText: plan.intent,
        languageMode: effectiveLang,
        routeMode: 'deterministic_rpc',
        resolvedIntent: plan.intent,
        targetTab: 'reports',
      });
      return {
        id: replyId,
        routeMode: 'deterministic_rpc',
        intent: plan.intent,
        externalLlmInvoked: false,
        detectedLanguage: effectiveLang,
        spokenSummary: summaryText,
        summaryText,
        payload: {
          kind: 'table',
          table: {
            columns: ['Member', 'Phone', 'Paid', 'Outstanding', 'Overdue'],
            rows: [
              [
                m.full_name,
                m.phone ?? 'N/A',
                formatINR(stmt.summary.total_paid),
                formatINR(stmt.summary.total_outstanding),
                formatINR(stmt.summary.overdue_outstanding),
              ],
            ],
          },
        },
        nextContext: { ...params.context, lastIntent: plan.intent, lastMemberId: m.id },
      };
    }

    params.onNavigate({ tab: 'members' });
    const suggestions=memRes.items.length ? memRes.items :
      (await fetchMembers({businessId:params.businessId,pageSize:100})).items
        .filter(m=>similarName(plan.memberQuery!,m.full_name)).slice(0,5);
    const summaryText = suggestions.length ? 'Select the correct member for the statement. Refine the name or phone if necessary.'
      : 'No matching member found. Check the spelling or search by mobile number.';
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'deterministic_rpc',
      resolvedIntent: plan.intent,
      targetTab: 'members',
    });
    return {
      id: replyId,
      routeMode: 'deterministic_rpc',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: summaryText,
      summaryText,
      clarifications:suggestions.map((m,i)=>({query:'choose member '+(i+1),
        label:m.full_name+(m.phone?' ••••'+m.phone.slice(-4):' (no phone)')})),
      nextContext: { lastIntent: plan.intent, memberOptions:suggestions.map(m=>m.id) },
    };
  }

  if (plan.intent === 'targeted_reminders') {
    const groups=await runningGroups(params.businessId);
    const matches=groups.filter(g=>[g.name,g.group_code].some(token=>
      (' '+normalize(params.query).replace(/[?!]/g,'')+' ').includes(' '+normalize(token)+' ')));
    if (matches.length>1) throw new Error('Several groups match. Use a unique group code.');
    const matchedGroup=matches[0];
    if (!matchedGroup && /\bgroup\s+[\w-]+/i.test(params.query) && !plan.scope?.denomination)
      throw new Error('Unknown group. Use the exact running group code.');
    const groupId = matchedGroup?.id ?? (plan.isFollowUpOnlyLang ? params.context?.lastGroupId ?? null : null);
    const cycleNum = plan.cycleNumber ?? null;
    const overdueOnly = plan.scope?.overdue || /overdue|బాకీ\s+గడువు\s+దాటిన/i.test(params.query);
    const candidates = restrictTickets(await fetchPhase8TargetedReminderCandidates(params.businessId, {
      chitGroupId: groupId,
      cycleNumber: cycleNum,
      overdueOnly,
      includeExcluded: true,
    }),params.businessId,plan.scope??{},groups);
    const remLang = plan.reminderLang ?? 'en';
    const filterSummary = [
      plan.scope?.exclude ? 'Excluded '+plan.scope.exclude : '',
      matchedGroup ? `${matchedGroup.name} (${matchedGroup.group_code})` : plan.scope?.denomination ? formatINR(plan.scope.denomination) : 'Running Groups',
      plan.scope?.period ? `Due ${plan.scope.period.from} to ${plan.scope.period.to}` : '',
      cycleNum ? `Cycle M${cycleNum}` : 'All Cycles',
      overdueOnly ? 'Overdue Only' : 'All Unpaid & Partial',
    ].filter(Boolean).join(' • ');

    const summaryText =
      effectiveLang === 'te'
        ? `${filterSummary}: ${candidates.summary.total_unpaid_partial} బాకీ టికెట్లు (మొత్తం ${formatINR(candidates.summary.total_outstanding)}). క్రింద సభ్యులను ఎంచుకొని WhatsApp, Broadcast, మొబైల్ SIM SMS, Call, లేదా Bulk Email పంపవచ్చు.`
        : `Identified ${candidates.summary.total_unpaid_partial} unpaid/partial ticket(s) totaling ${formatINR(candidates.summary.total_outstanding)} (${filterSummary}). Select members below to launch sequential WhatsApp links, Broadcast Assist, Mobile SIM SMS, Direct Call, or Single-Approval Free-Tier Bulk Email.`;
    await recordAiCommandAudit({
      businessId: params.businessId,
      queryText: plan.intent,
      languageMode: effectiveLang,
      routeMode: 'deterministic_rpc',
      resolvedIntent: plan.intent,
      targetTab: 'reminders',
    });
    return {
      id: replyId,
      routeMode: 'deterministic_rpc',
      intent: plan.intent,
      externalLlmInvoked: false,
      detectedLanguage: effectiveLang,
      spokenSummary: summaryText,
      summaryText,
      payload: {
        kind: 'reminder_workspace',
        candidates,
        preferredLanguage: remLang,
        filterSummary,
      },
      nextContext: {
        ...params.context,
        lastIntent: 'targeted_reminders',
        scope:{...plan.scope,restricted:!!(plan.scope?.restricted||plan.scope?.exclude),exclude:undefined,ids:candidates.candidates.map(c=>c.installment_id)},
        lastReminderLanguage: remLang,
        lastGroupId: groupId,
        lastGroupName: matchedGroup?.name ?? null,
        lastCycleNumber: cycleNum,
      },
    };
  }

  // Simple tab navigation intents (open_collection_sheet, payment_methods_report, open_payment_history, open_import_export, open_audit, open_reports, open_members)
  const tabLabel = plan.targetTab ?? 'overview';
  const summaryText = `Navigated directly to ${tabLabel.replace('-', ' ')} via deterministic routing (₹0 LLM cost).`;
  await recordAiCommandAudit({
    businessId: params.businessId,
    queryText: plan.intent,
    languageMode: effectiveLang,
    routeMode: 'deterministic_rpc',
    resolvedIntent: plan.intent,
    targetTab: tabLabel,
  });
  return {
    id: replyId,
    routeMode: 'deterministic_rpc',
    intent: plan.intent,
    externalLlmInvoked: false,
    detectedLanguage: effectiveLang,
    spokenSummary: summaryText,
    summaryText,
    navigation: plan.navigation,
    nextContext: { ...params.context, lastIntent: plan.intent },
  };
}
