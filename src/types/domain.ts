export type BusinessRole = 'owner';
export type MembershipStatus = 'active' | 'suspended';

export type ChitGroupType = 'auction' | 'scheduled_lifting' | 'custom';
export type ChitGroupStatus = 'future' | 'running' | 'completed' | 'cancelled';
export type AfterLiftingTiming = 'lifting_month' | 'following_month';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  name: string;
  legal_name: string | null;
  phone: string | null;
  address: string | null;
  gst_or_reg_no: string | null;
  default_commission_pct: number | null;
  currency: 'INR';
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface BusinessMembership {
  id: string;
  business_id: string;
  profile_id: string;
  role: BusinessRole;
  status: MembershipStatus;
  created_at: string;
  updated_at: string;
  business?: Business;
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'>;
}

export interface Member {
  id: string;
  business_id: string;
  full_name: string;
  phone: string | null;
  alternate_phone: string | null;
  address: string | null;
  nominee_name: string | null;
  kyc_reference: string | null;
  notes: string | null;
  is_active: boolean;
  whatsapp_opted_out?: boolean;
  whatsapp_opt_out_reason?: string | null;
  whatsapp_opt_out_updated_at?: string | null;
  email?: string | null;
  email_opted_out?: boolean;
  email_opt_out_reason?: string | null;
  email_opt_out_updated_at?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  active_ticket_count?: number;
}

export interface ChitGroup {
  id: string;
  business_id: string;
  name: string;
  group_code: string;
  group_type: ChitGroupType;
  chit_denomination: number;
  chit_value: number;
  total_months: number;
  total_slots: number;
  start_date: string;
  start_year: number;
  start_month: number;
  expected_end_month: string | null;
  default_commission_pct: number | null;
  status: ChitGroupStatus;
  notes: string | null;
  before_lifting_installment: number | null;
  after_lifting_installment: number | null;
  after_lifting_start_timing: AfterLiftingTiming | null;
  initial_lifting_amount: number | null;
  lifting_step_amount: number | null;
  max_lifters_per_month: number;
  group_rules: Record<string, unknown> | null;
  completed_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ChitGroupWithSlotCounts extends ChitGroup {
  enrolled_slots: number;
  available_slots: number;
}

export interface ChitSubscription {
  id: string;
  business_id: string;
  chit_group_id: string;
  member_id: string;
  ticket_number: number;
  status: 'active' | 'defaulted' | 'replaced' | 'removed';
  has_lifted: boolean;
  lifted_cycle_number: number | null;
  notes: string | null;
  joined_at: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  member?: Pick<Member, 'id' | 'full_name' | 'phone' | 'is_active'>;
}

export interface ChitGroupPeriodOption {
  start_year: number;
  start_month: number;
}

export interface ChitGroupFilterOptions {
  denominations: number[];
  chit_values: number[];
  periods: ChitGroupPeriodOption[];
}

export interface ChitGroupFilters {
  denomination: string;
  chitValue: string;
  startYear: string;
  startMonth: string;
  searchName: string;
}

export interface AuditLogEntry {
  id: string;
  business_id: string;
  actor_id: string | null;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  created_at: string;
}

export type SpreadsheetImportKind = 'members' | 'chit_groups' | 'ticket_allocations';
export type SpreadsheetSourceFormat = 'xlsx' | 'csv';
export type SpreadsheetBatchStatus =
  | 'processing'
  | 'partial_failure'
  | 'completed'
  | 'failed';

export interface SpreadsheetImportChunk {
  id: string;
  batch_id: string;
  business_id: string;
  chunk_index: number;
  idempotency_key: string;
  expected_request_hash: string;
  request_hash: string | null;
  row_start: number;
  row_end: number;
  row_count: number;
  target_chit_group_id: string | null;
  confirm_multiple_tickets: boolean;
  status: 'pending' | 'committed' | 'failed';
  committed_entity_ids: string[];
  committed_record_count: number;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  committed_at: string | null;
}

export interface SpreadsheetImportBatch {
  id: string;
  business_id: string;
  actor_id: string;
  import_kind: SpreadsheetImportKind;
  source_format: SpreadsheetSourceFormat;
  file_name: string;
  sheet_name: string | null;
  header_row_number: number;
  batch_key: string;
  payload_fingerprint: string;
  mapping_config: Record<string, string>;
  deferred_columns: string[];
  deferred_acknowledged: boolean;
  total_rows: number;
  valid_row_count: number;
  rejected_row_count: number;
  planned_chunk_count: number;
  committed_chunk_count: number;
  committed_record_count: number;
  failed_chunk_count: number;
  status: SpreadsheetBatchStatus;
  summary_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  chunks?: SpreadsheetImportChunk[];
}

export type PaymentMode = 'upi' | 'cash' | 'bank_transfer' | 'others';
export type InstallmentPaymentStatus = 'unpaid' | 'partial' | 'paid';
export type ChitCyclePublishState = 'draft' | 'published' | 'closed';
export type PaymentTransactionStatus = 'posted' | 'voided';
export type ReceiptStatus = 'issued' | 'voided';

export interface ChitCycle {
  id: string;
  business_id: string;
  chit_group_id: string;
  cycle_number: number;
  cycle_month: string;
  cycle_year: number;
  cycle_month_num: number;
  default_installment_amount: number | null;
  before_lifting_amount: number | null;
  after_lifting_amount: number | null;
  payment_deadline: string;
  schedule_version: number;
  publish_state: ChitCyclePublishState;
  published_at: string | null;
  published_by: string | null;
  expected_total_amount: number;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Installment {
  id: string;
  business_id: string;
  chit_group_id: string;
  chit_cycle_id: string;
  subscription_id: string;
  member_id: string;
  ticket_number: number;
  is_lifted_snapshot: boolean;
  actual_installment_amount: number;
  amount_paid: number;
  outstanding_amount: number;
  payment_deadline: string;
  status: InstallmentPaymentStatus;
  adjustment_version: number;
  last_adjustment_reason: string | null;
  last_payment_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentRecord {
  id: string;
  business_id: string;
  member_id: string;
  payment_group_key: string;
  amount: number;
  payment_mode: PaymentMode;
  reference_number: string | null;
  payment_date: string;
  paid_at: string;
  status: PaymentTransactionStatus;
  void_reason: string | null;
  voided_by: string | null;
  voided_at: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface ReceiptRecord {
  id: string;
  business_id: string;
  receipt_number: string;
  primary_payment_id: string;
  payment_group_key: string;
  member_id: string;
  installment_id: string;
  total_amount: number;
  status: ReceiptStatus;
  voided_at: string | null;
  voided_by: string | null;
  issued_at: string;
  issued_by: string;
}

export interface CollectionSheetRow extends Installment {
  member_name: string;
  member_phone: string | null;
  subscription_status: string;
  is_overdue: boolean;
  upi_paid: number;
  cash_paid: number;
  bank_transfer_paid: number;
  others_paid: number;
  gross_paid: number;
  voided_amount: number;
  posted_payment_count: number;
}

export interface CollectionSheetSummary {
  expected_total: number;
  gross_collected: number;
  voided_total: number;
  net_collected: number;
  outstanding_total: number;
  paid_count: number;
  partial_count: number;
  unpaid_count: number;
  overdue_count: number;
}

export interface CollectionSheetResponse {
  group: ChitGroup;
  cycle: ChitCycle | null;
  today_ist: string;
  summary: CollectionSheetSummary;
  rows: CollectionSheetRow[];
}

export interface CyclePreviewRow {
  subscription_id: string;
  member_id: string;
  member_name: string;
  member_phone: string | null;
  ticket_number: number;
  ticket_status: string;
  is_lifted_rate: boolean;
  is_overridden: boolean;
  installment_amount: number;
}

export interface CyclePreviewResponse {
  chit_group_id: string;
  business_id: string;
  group_name: string;
  group_code: string;
  group_type: ChitGroupType;
  cycle_number: number;
  cycle_month: string;
  payment_deadline: string;
  default_installment_amount: number;
  before_lifting_amount: number;
  after_lifting_amount: number;
  already_published: boolean;
  existing_cycle_id: string | null;
  ticket_count: number;
  total_expected_amount: number;
  preview_hash: string;
  rows: CyclePreviewRow[];
}

export interface UnbilledTicketCandidate {
  subscription_id: string;
  member_id: string;
  member_name: string;
  member_phone: string | null;
  ticket_number: number;
  ticket_status: string;
  joined_date_ist: string;
  is_lifted_rate: boolean;
  suggested_amount: number;
  eligible: boolean;
  ineligible_reason: string | null;
}

export interface UnbilledTicketsPreviewResponse {
  chit_cycle_id: string;
  chit_group_id: string;
  cycle_number: number;
  eligibility_cutoff_date: string;
  tickets: UnbilledTicketCandidate[];
}

export interface PaymentDashboardKpis {
  today_ist: string;
  total_expected: number;
  gross_collected: number;
  voided_total: number;
  net_collected: number;
  total_outstanding: number;
  todays_collections_ist: number;
  overdue_amount: number;
  paid_count: number;
  partial_count: number;
  unpaid_count: number;
  overdue_count: number;
  upi_total: number;
  cash_total: number;
  bank_transfer_total: number;
  others_total: number;
}

export interface PaymentDashboardRow {
  installment_id: string;
  chit_group_id: string;
  group_name: string;
  group_code: string;
  chit_cycle_id: string;
  cycle_number: number;
  cycle_month: string;
  subscription_id: string;
  member_id: string;
  member_name: string;
  member_phone: string | null;
  ticket_number: number;
  actual_installment_amount: number;
  amount_paid: number;
  outstanding_amount: number;
  payment_deadline: string;
  status: InstallmentPaymentStatus;
  is_overdue: boolean;
  upi_paid: number;
  cash_paid: number;
  bank_transfer_paid: number;
  others_paid: number;
}

export interface PaymentDashboardResponse {
  kpis: PaymentDashboardKpis;
  items: PaymentDashboardRow[];
  total_count: number;
  page: number;
  page_size: number;
}

export interface PaymentDashboardFilters {
  chit_group_id?: string;
  cycle_year?: string;
  cycle_month_num?: string;
  payment_status?: 'all' | 'paid' | 'partial' | 'unpaid' | 'overdue';
  payment_mode?: 'all' | PaymentMode;
  min_amount?: string;
  max_amount?: string;
  member_id?: string;
  subscription_id?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface MemberPaymentHistoryItem {
  payment_id: string;
  payment_group_key: string;
  amount: number;
  payment_mode: PaymentMode;
  reference_number: string | null;
  payment_date: string;
  paid_at: string;
  status: PaymentTransactionStatus;
  void_reason: string | null;
  voided_at: string | null;
  notes: string | null;
  member_id: string;
  member_name: string;
  member_phone: string | null;
  chit_group_id: string;
  group_name: string;
  group_code: string;
  group_status: ChitGroupStatus;
  cycle_number: number;
  cycle_month: string;
  installment_id: string;
  ticket_number: number;
  receipt_id: string | null;
  receipt_number: string | null;
  receipt_status: ReceiptStatus | null;
}

export interface MemberPaymentHistoryResponse {
  items: MemberPaymentHistoryItem[];
  total_count: number;
  limit: number;
  offset: number;
}

export type LiftingMethod = 'auction' | 'scheduled' | 'custom';
export type PayoutStatus = 'pending' | 'partial' | 'completed';
export type LiftingRecordStatus = 'active' | 'voided';
export type PayoutVoucherStatus = 'posted' | 'voided';

export interface RecordedFundsSummary {
  group_recorded_collections: number;
  group_recorded_payouts: number;
  group_recorded_available: number;
  business_recorded_collections: number;
  business_recorded_payouts: number;
  business_recorded_available: number;
  ledger_disclaimer: string;
}

export interface PayoutRecord {
  id: string;
  business_id: string;
  chit_group_id: string;
  chit_lifting_id: string;
  member_id: string;
  voucher_number: string;
  amount: number;
  payment_mode: PaymentMode;
  reference_number: string | null;
  payout_date: string;
  paid_out_at: string;
  confirm_low_funds_override: boolean;
  recorded_available_funds_snapshot: number;
  status: PayoutVoucherStatus;
  void_reason: string | null;
  voided_by: string | null;
  voided_at: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ChitLifting {
  id: string;
  business_id: string;
  chit_group_id: string;
  chit_cycle_id: string | null;
  subscription_id: string;
  member_id: string;
  ticket_number: number;
  cycle_number: number;
  lifting_method: LiftingMethod;
  lifting_date: string;
  gross_lifting_amount: number;
  auction_bid_discount: number | null;
  commission_amount: number;
  net_payable_amount: number;
  amount_paid_out: number;
  outstanding_payout_amount: number;
  payout_status: PayoutStatus;
  status: LiftingRecordStatus;
  adjustment_version: number;
  last_adjustment_reason: string | null;
  void_reason: string | null;
  voided_by: string | null;
  voided_at: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  member_name?: string;
  member_phone?: string | null;
  group_name?: string;
  group_code?: string;
  group_type?: ChitGroupType;
  group_status?: ChitGroupStatus;
  payouts?: PayoutRecord[];
}

export interface EligibleLiftingTicket {
  subscription_id: string;
  member_id: string;
  member_name: string;
  member_phone: string | null;
  ticket_number: number;
  ticket_status: 'active' | 'defaulted';
}

export interface LiftingPreviewResponse {
  chit_group: ChitGroup;
  cycle_number: number;
  max_lifters_per_month: number;
  active_lifters_in_cycle: number;
  remaining_lifter_slots: number;
  existing_cycle_published: boolean;
  suggested_method: LiftingMethod;
  suggested_gross_amount: number;
  suggested_optional_commission: number;
  eligible_tickets: EligibleLiftingTicket[];
  recorded_funds: RecordedFundsSummary;
  today_ist: string;
}

export interface RecordChitLiftingResult {
  replayed: boolean;
  lifting: ChitLifting;
  existing_cycle_preserved?: boolean;
}

export interface PayoutMutationResult {
  replayed: boolean;
  payout: PayoutRecord;
  lifting: ChitLifting;
}

export interface GroupLiftingsResponse {
  group: ChitGroup;
  recorded_funds: RecordedFundsSummary;
  liftings: ChitLifting[];
}

export interface LiftingsDashboardKpis {
  active_lifting_count: number;
  total_gross_lifted: number;
  total_commission_confirmed: number;
  total_net_payable: number;
  total_disbursed_payouts: number;
  total_pending_payout: number;
  pending_count: number;
  partial_count: number;
  completed_count: number;
  business_recorded_collections: number;
  business_recorded_payouts: number;
  business_recorded_available: number;
  ledger_disclaimer: string;
}

export interface LiftingDashboardFilters {
  chit_group_id?: string | null;
  member_id?: string | null;
  cycle_number?: number | null;
  lifting_method?: LiftingMethod | 'all';
  payout_status?: PayoutStatus | 'all';
  include_voided?: boolean;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface LiftingsDashboardResponse {
  kpis: LiftingsDashboardKpis;
  items: ChitLifting[];
  total_count: number;
  page: number;
  page_size: number;
}

export type ReminderLanguage = 'en' | 'te' | 'bilingual';
export type ReminderProviderMode = 'disabled' | 'mock_sandbox' | 'official_whatsapp_live';
export type ReminderChannel =
  | 'manual_wa_link'
  | 'scheduled_mock'
  | 'scheduled_official_api'
  | 'manual_wa_broadcast_prep'
  | 'manual_mobile_sms'
  | 'email_bulk_free_tier';
export type ReminderLogStatus =
  | 'link_opened'
  | 'sms_composer_opened'
  | 'broadcast_prepared'
  | 'queued'
  | 'simulated_sent'
  | 'sent'
  | 'failed'
  | 'skipped_paid'
  | 'skipped_opt_out'
  | 'skipped_disabled'
  | 'skipped_invalid_phone'
  | 'skipped_invalid_email'
  | 'skipped_ineligible_group';

export interface BusinessReminderSettings {
  business_id: string;
  auto_reminders_enabled: boolean;
  daily_send_hour_ist: number;
  daily_send_minute_ist: number;
  preferred_language: ReminderLanguage;
  provider_mode: ReminderProviderMode;
  max_retries: number;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OverdueReminderCandidate {
  installment_id: string;
  chit_group_id: string;
  chit_cycle_id: string;
  subscription_id: string;
  member_id: string;
  member_name: string;
  member_phone: string | null;
  normalized_phone: string | null;
  whatsapp_opted_out: boolean;
  whatsapp_opt_out_reason: string | null;
  group_name: string;
  group_code: string;
  chit_value: number;
  chit_denomination: number;
  ticket_number: number;
  cycle_number: number;
  actual_installment_amount: number;
  amount_paid: number;
  outstanding_amount: number;
  payment_deadline: string;
  days_overdue: number;
  installment_status: string;
  auto_reminded_today: boolean;
  manual_links_opened_today: number;
  eligible_for_auto_today: boolean;
  eligible_for_manual_wa: boolean;
  eligibility_reason:
    | 'eligible'
    | 'inactive_member'
    | 'opted_out'
    | 'invalid_or_missing_phone'
    | 'already_reminded_today';
  business_name: string;
}

export interface OverdueCandidatesResponse {
  settings: BusinessReminderSettings;
  today_ist: string;
  business_name: string;
  summary: {
    total_overdue_tickets: number;
    eligible_manual_count: number;
    eligible_auto_count: number;
    total_overdue_outstanding: number;
    excluded_opted_out: number;
    excluded_no_phone: number;
    excluded_already_reminded_today: number;
  };
  items: OverdueReminderCandidate[];
}

export interface ReminderLog {
  id: string;
  business_id: string;
  chit_group_id: string;
  chit_cycle_id: string;
  installment_id: string;
  member_id: string;
  ticket_number: number;
  cycle_number: number;
  reminder_date_ist: string;
  channel: ReminderChannel;
  status: ReminderLogStatus;
  template_language: ReminderLanguage;
  normalized_phone: string | null;
  recipient_email?: string | null;
  expected_installment_snapshot: number;
  outstanding_snapshot: number;
  payment_deadline_snapshot: string;
  message_preview: string;
  provider_name: string;
  provider_message_id: string | null;
  attempt_count: number;
  max_attempts: number;
  error_message: string | null;
  idempotency_key: string | null;
  triggered_by: string | null;
  created_at: string;
  updated_at: string;
  group_name?: string;
  group_code?: string;
  member_name?: string;
  member_phone?: string | null;
}

export interface ReminderHistoryKpis {
  total_logs: number;
  manual_links_opened: number;
  simulated_sent: number;
  confirmed_sent: number;
  failed_count: number;
  skipped_count: number;
  today_auto_count: number;
}

export interface ReminderHistoryFilters {
  chit_group_id?: string | null;
  channel?: ReminderChannel | 'all';
  status?: ReminderLogStatus | 'all';
  search?: string;
  page?: number;
  page_size?: number;
}

export interface ReminderHistoryResponse {
  kpis: ReminderHistoryKpis;
  items: ReminderLog[];
  total_count: number;
  page: number;
  page_size: number;
}

export interface MockSchedulerRunResult {
  today_ist: string;
  simulated_count: number;
  failed_count: number;
  skipped_count: number;
  results: ReminderLog[];
}

export type Phase7Granularity = 'daily' | 'monthly';
export type Phase7InstallmentStatusFilter =
  | 'all'
  | 'paid'
  | 'partial'
  | 'unpaid'
  | 'overdue'
  | 'pending';
export type Phase7LiftingStatusFilter =
  | 'all'
  | 'active'
  | 'voided'
  | 'pending'
  | 'partial'
  | 'completed';

export interface Phase7ReportFilters {
  date_from?: string | null;
  date_to?: string | null;
  chit_group_id?: string | null;
  member_id?: string | null;
  granularity?: Phase7Granularity;
  status?: Phase7InstallmentStatusFilter | Phase7LiftingStatusFilter;
  payment_mode?: PaymentMode | 'all';
  search?: string;
  page?: number;
  page_size?: number;
}

export interface Phase7OverviewKpis {
  today_ist_collected: number;
  month_ist_collected: number;
  all_time_expected: number;
  all_time_collected: number;
  all_time_outstanding: number;
  overdue_amount: number;
  overdue_tickets: number;
  paid_tickets: number;
  partial_tickets: number;
  unpaid_tickets: number;
  adjusted_installments_count: number;
  total_liftings_net_payable: number;
  total_payouts_disbursed: number;
  total_payouts_voided: number;
  pending_payouts_amount: number;
  pending_payout_count: number;
  active_groups_count: number;
  completed_groups_count: number;
  future_groups_count: number;
  active_members_count: number;
}

export interface Phase7PeriodKpis {
  date_from: string;
  date_to: string;
  gross_collected: number;
  reversed_collected: number;
  net_collected: number;
  posted_payments_count: number;
  voided_payments_count: number;
  expected_due_in_range: number;
  outstanding_due_in_range: number;
  net_payouts_in_range: number;
  voided_payouts_in_range: number;
}

export interface Phase7TimelineBucket {
  period_key: string;
  gross_collected: number;
  reversed_collected: number;
  net_collected: number;
  posted_count: number;
  voided_count: number;
  net_payouts: number;
  net_cash_flow: number;
}

export interface Phase7GroupBreakdownRow {
  chit_group_id: string;
  group_name: string;
  group_code: string;
  group_type: ChitGroupType;
  status: ChitGroupStatus;
  chit_value: number;
  chit_denomination: number;
  total_months: number;
  expected_amount: number;
  collected_amount: number;
  outstanding_amount: number;
  overdue_amount: number;
  total_installments: number;
  paid_count: number;
  partial_count: number;
  unpaid_count: number;
  overdue_count: number;
  active_lifters: number;
  net_lifting_payable: number;
  payouts_disbursed: number;
  pending_payouts: number;
}

export interface Phase7DailyMonthlySummaryResponse {
  business_id: string;
  business_name: string;
  today_ist: string;
  granularity: Phase7Granularity;
  overview: Phase7OverviewKpis;
  period: Phase7PeriodKpis;
  timeline: Phase7TimelineBucket[];
  group_breakdown: Phase7GroupBreakdownRow[];
  reminder_summary: {
    total_logs: number;
    manual_links_opened: number;
    simulated_sent: number;
    confirmed_sent: number;
    failed_count: number;
    skipped_count: number;
  };
  ledger_disclaimer: string;
}

export interface Phase7CollectionModeRow {
  payment_mode: PaymentMode;
  label: string;
  gross_amount: number;
  voided_amount: number;
  net_amount: number;
  posted_count: number;
  voided_count: number;
  share_pct: number;
}

export interface Phase7PayoutModeRow {
  payment_mode: PaymentMode;
  label: string;
  gross_payout: number;
  voided_payout: number;
  net_payout: number;
  posted_count: number;
  voided_count: number;
}

export interface Phase7MethodBreakdownResponse {
  collections_by_mode: Phase7CollectionModeRow[];
  payouts_by_mode: Phase7PayoutModeRow[];
  totals: {
    today_ist: string;
    net_collections: number;
    gross_collections: number;
    voided_collections: number;
    net_payouts: number;
    voided_payouts: number;
  };
  ledger_disclaimer: string;
}

export interface Phase7InstallmentReportItem {
  installment_id: string;
  chit_group_id: string;
  chit_cycle_id: string;
  subscription_id: string;
  member_id: string;
  ticket_number: number;
  cycle_number: number;
  is_lifted_snapshot: boolean;
  actual_installment_amount: number;
  amount_paid: number;
  outstanding_amount: number;
  payment_deadline: string;
  status: InstallmentPaymentStatus;
  adjustment_version: number;
  last_adjustment_reason: string | null;
  group_name: string;
  group_code: string;
  chit_value: number;
  group_status: ChitGroupStatus;
  member_name: string;
  member_phone: string | null;
  normalized_phone: string | null;
  whatsapp_opted_out: boolean;
  is_overdue: boolean;
  days_overdue: number;
}

export interface Phase7PendingOverdueResponse {
  today_ist: string;
  summary: {
    total_tickets: number;
    expected_amount: number;
    paid_amount: number;
    outstanding_amount: number;
    overdue_amount: number;
    paid_count: number;
    partial_count: number;
    unpaid_count: number;
    overdue_count: number;
    adjusted_count: number;
  };
  items: Phase7InstallmentReportItem[];
  total_count: number;
  page: number;
  page_size: number;
}

export interface Phase7LiftingsPayoutsReportResponse {
  summary: {
    active_liftings_count: number;
    voided_liftings_count: number;
    total_gross_lifting: number;
    total_commission: number;
    total_net_payable: number;
    total_paid_out: number;
    total_pending_payout: number;
    posted_payouts_in_range: number;
    voided_payouts_in_range: number;
    posted_payouts_count: number;
    voided_payouts_count: number;
  };
  liftings: (ChitLifting & {
    group_name?: string;
    group_code?: string;
    chit_value?: number;
    member_name?: string;
    member_phone?: string | null;
  })[];
  payout_transactions: (PayoutRecord & {
    group_name?: string;
    group_code?: string;
    member_name?: string;
    member_phone?: string | null;
    cycle_number?: number;
    ticket_number?: number;
  })[];
  total_count: number;
  page: number;
  page_size: number;
  ledger_disclaimer: string;
}

export interface Phase7MemberStatementResponse {
  member: Member;
  today_ist: string;
  summary: {
    active_tickets: number;
    total_expected: number;
    total_paid: number;
    total_outstanding: number;
    overdue_outstanding: number;
    posted_payments_total: number;
    voided_payments_total: number;
    liftings_net_payable: number;
    payouts_received: number;
    payouts_pending: number;
    reminders_logged: number;
  };
  subscriptions: {
    subscription_id: string;
    chit_group_id: string;
    group_name: string;
    group_code: string;
    chit_value: number;
    group_status: ChitGroupStatus;
    ticket_number: number;
    status: ChitSubscription['status'];
    joined_at: string;
    has_lifted: boolean;
  }[];
  installments: {
    installment_id: string;
    chit_group_id: string;
    group_name: string;
    group_code: string;
    ticket_number: number;
    cycle_number: number;
    actual_installment_amount: number;
    amount_paid: number;
    outstanding_amount: number;
    payment_deadline: string;
    status: InstallmentPaymentStatus;
    adjustment_version: number;
    last_adjustment_reason: string | null;
    is_overdue: boolean;
  }[];
  payments: {
    payment_id: string;
    payment_date: string;
    paid_at: string;
    amount: number;
    payment_mode: PaymentMode;
    reference_number: string | null;
    status: PaymentTransactionStatus;
    void_reason: string | null;
    group_name: string;
    group_code: string;
    ticket_number: number;
    cycle_number: number;
    receipt_number: string | null;
    receipt_status: string | null;
  }[];
  liftings_and_payouts: {
    lifting_id: string;
    group_name: string;
    group_code: string;
    ticket_number: number;
    cycle_number: number;
    lifting_method: LiftingMethod;
    lifting_date: string;
    gross_lifting_amount: number;
    commission_amount: number;
    net_payable_amount: number;
    amount_paid_out: number;
    outstanding_payout_amount: number;
    payout_status: PayoutStatus;
    status: LiftingRecordStatus;
  }[];
  recent_reminders: {
    id: string;
    reminder_date_ist: string;
    created_at: string;
    channel: ReminderChannel;
    status: ReminderLogStatus;
    template_language: ReminderLanguage;
    ticket_number: number;
    cycle_number: number;
    outstanding_snapshot: number;
    group_code: string;
  }[];
  ledger_disclaimer: string;
}

// ----------------------------------------------------------------------------
// Phase 8 Types: Hybrid EN/TE/Mixed AI Assistant, Navigation & Low-Cost Msg
// ----------------------------------------------------------------------------
export type AiLanguageMode = 'en' | 'te' | 'mixed';
export type AiRouteMode = 'deterministic_rpc' | 'capped_llm' | 'clarification' | 'rejected';

export type AiDashboardTab =
  | 'overview'
  | 'reports'
  | 'collections'
  | 'liftings'
  | 'reminders'
  | 'chit-groups'
  | 'members'
  | 'import-export'
  | 'audit'
  | 'new-business';

export interface AiChitGroupsNavState {
  key: number;
  categoryTab?: 'running' | 'completed' | 'future';
  denomination?: string;
  chitValue?: string;
  startYear?: string;
  startMonth?: string;
  searchName?: string;
}

export interface AiReportsNavState {
  key: number;
  dateRange?: { from: string; to: string };
  section?: 'overview_groups' | 'installments' | 'methods' | 'liftings_payouts' | 'member_statement';
  preset?: 'today' | 'this_month' | 'last_30_days' | 'all_time';
  instStatus?: Phase7InstallmentStatusFilter;
  chitGroupId?: string;
  memberId?: string;
}

export interface AiCollectionsNavState {
  key: number;
  subTab?: 'dashboard' | 'sheet' | 'history';
  focusedGroupId?: string | null;
  focusedCycleNumber?: number;
}

export interface AiLiftingsNavState {
  key: number;
  payoutStatus?: PayoutStatus | 'all';
  groupId?: string;
}

export interface AiRemindersNavState {
  key: number;
  groupId?: string;
  language?: ReminderLanguage;
}

export interface AiNavigationIntent {
  tab: AiDashboardTab;
  chitGroups?: Omit<AiChitGroupsNavState, 'key'>;
  reports?: Omit<AiReportsNavState, 'key'>;
  collections?: Omit<AiCollectionsNavState, 'key'>;
  liftings?: Omit<AiLiftingsNavState, 'key'>;
  reminders?: Omit<AiRemindersNavState, 'key'>;
}

export interface Phase8AiQuotas {
  business_id: string;
  today_ist: string;
  ai_llm_enabled: boolean;
  ai_llm_approved: boolean;
  ai_daily_llm_cap: number;
  llm_used_today: number;
  deterministic_calls_today: number;
  free_email_daily_cap: number;
  free_email_monthly_cap: number;
  free_email_used_today: number;
  free_email_used_month: number;
  free_email_remaining_today: number;
  free_email_remaining_month: number;
  free_email_live_enabled: boolean;
  voice_enabled: boolean;
}

export interface Phase8DailyBriefingResponse {
  business_id: string;
  business_name: string;
  today_ist: string;
  kpis: {
    today_ist_collected: number;
    month_ist_collected: number;
    overdue_tickets: number;
    overdue_amount: number;
    pending_this_month_count: number;
    pending_this_month_amount: number;
    running_groups: number;
    completed_groups: number;
    future_groups: number;
    pending_payout_count: number;
    pending_payout_amount: number;
    reminders_logged_today: number;
  };
  top_overdue: {
    installment_id: string;
    member_name: string;
    member_phone: string | null;
    group_name: string;
    group_code: string;
    ticket_number: number;
    cycle_number: number;
    outstanding_amount: number;
    payment_deadline: string;
    days_overdue: number;
  }[];
  quotas: Phase8AiQuotas;
  ledger_disclaimer: string;
}

export interface Phase8TargetedCandidate {
  installment_id: string;
  chit_group_id: string;
  chit_cycle_id: string;
  subscription_id: string;
  member_id: string;
  member_name: string;
  member_phone: string | null;
  normalized_phone: string | null;
  whatsapp_opted_out: boolean;
  member_email: string | null;
  email_opted_out: boolean;
  member_is_active: boolean;
  group_name: string;
  group_code: string;
  chit_value: number;
  ticket_number: number;
  cycle_number: number;
  actual_installment_amount: number;
  amount_paid: number;
  outstanding_amount: number;
  payment_deadline: string;
  is_overdue: boolean;
  days_overdue: number;
  installment_status: string;
  emailed_today: boolean;
  eligible_wa_sms: boolean;
  eligible_email: boolean;
  can_direct_call: boolean;
  draft_en: string;
  draft_te: string;
  draft_bilingual: string;
}

export interface Phase8TargetedCandidatesResponse {
  business_id: string;
  business_name: string;
  today_ist: string;
  summary: {
    total_unpaid_partial: number;
    total_outstanding: number;
    eligible_wa_sms_count: number;
    eligible_email_count: number;
    callable_count: number;
    excluded_opted_out_wa: number;
    excluded_opted_out_email: number;
    excluded_no_email: number;
    excluded_no_phone: number;
  };
  candidates: Phase8TargetedCandidate[];
  quotas: Phase8AiQuotas;
}

export interface Phase8BroadcastPreparedResponse {
  common_message: string;
  eligible_count: number;
  skipped_count: number;
  eligible_phones: string[];
  recipient_lines: string[];
}

export interface Phase8BulkEmailBatchResponse {
  idempotent_replay: boolean;
  batch: {
    id: string;
    business_id: string;
    template_language: ReminderLanguage;
    provider_mode: 'free_tier_sandbox' | 'free_tier_live';
    requested_count: number;
    dispatched_count: number;
    skipped_paid_count: number;
    skipped_opt_out_count: number;
    skipped_invalid_email_count: number;
    skipped_duplicate_count: number;
    created_at: string;
  };
  quotas: Phase8AiQuotas;
}
