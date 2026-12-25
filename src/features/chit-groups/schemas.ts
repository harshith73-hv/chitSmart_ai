import { z } from 'zod';

const toPaise = (amount: number): number => Math.round(amount * 100);

const optionalMoneySchema = (label: string, minVal: number, maxVal: number) =>
  z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
    z
      .number({ error: `${label} must be a valid number.` })
      .min(minVal, `${label} must be at least ₹${minVal}.`)
      .max(maxVal, `${label} cannot exceed ₹${maxVal}.`)
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
        message: `${label} supports at most 2 decimal places.`,
      })
      .nullable()
  );

const optionalStepNumberSchema = (label: string) =>
  z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
    z
      .number({ error: `${label} must be a valid number.` })
      .finite(`${label} must be a finite number.`)
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
        message: `${label} supports at most 2 decimal places.`,
      })
      .nullable()
  );

const optionalRuleTextSchema = (label: string, maxLen = 500) =>
  z.preprocess(
    (val) => (typeof val === 'string' ? val.trim() : val ?? ''),
    z
      .string()
      .max(maxLen, `${label} must be ${maxLen} characters or fewer.`)
      .transform((val) => (val.length > 0 ? val : null))
  );

function normalizeRawGroupInputByType(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') {
    return raw;
  }
  const input = { ...(raw as Record<string, unknown>) };
  const groupType = input.groupType;

  // Strip irrelevant / stale fields before validation so hidden inputs
  // can never trigger validation errors or leak into the API payload.
  if (groupType === 'auction') {
    input.beforeLiftingInstallment = null;
    input.afterLiftingInstallment = null;
    input.afterLiftingStartTiming = null;
    input.initialLiftingAmount = null;
    input.liftingStepAmount = null;
    input.customInstallmentRules = null;
    input.customLiftingRules = null;
  } else if (groupType === 'scheduled_lifting') {
    input.auctionRules = null;
    input.customInstallmentRules = null;
    input.customLiftingRules = null;
  } else if (groupType === 'custom') {
    input.beforeLiftingInstallment = null;
    input.afterLiftingInstallment = null;
    input.afterLiftingStartTiming = null;
    input.initialLiftingAmount = null;
    input.liftingStepAmount = null;
    input.auctionRules = null;
  }

  return input;
}

const rawCreateChitGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Group name must be at least 2 characters.')
      .max(100, 'Group name must be 100 characters or fewer.'),
    groupCode: z
      .string()
      .trim()
      .min(2, 'Group code must be at least 2 characters.')
      .max(50, 'Group code must be 50 characters or fewer.')
      .regex(
        /^[A-Za-z0-9_-]+$/,
        'Group code may contain only letters, numbers, hyphens, and underscores.'
      ),
    groupType: z.enum(['auction', 'scheduled_lifting', 'custom']),
    chitDenomination: z.coerce
      .number({ error: 'Enter a valid nominal denomination.' })
      .min(1, 'Nominal monthly denomination must be at least ₹1.')
      .max(10000000, 'Nominal monthly denomination cannot exceed ₹1,00,00,000.')
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
        message: 'Denomination supports at most 2 decimal places.',
      }),
    chitValue: z.coerce
      .number({ error: 'Enter a valid total chit value.' })
      .min(1, 'Total chit value must be at least ₹1.')
      .max(1000000000, 'Total chit value cannot exceed ₹1,00,00,00,000.')
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
        message: 'Total chit value supports at most 2 decimal places.',
      }),
    totalMonths: z.coerce
      .number({ error: 'Enter duration in months.' })
      .int('Duration must be a whole number of months.')
      .min(1, 'Duration must be at least 1 month.')
      .max(120, 'Duration cannot exceed 120 months.'),
    totalSlots: z.coerce
      .number({ error: 'Enter total member/ticket capacity.' })
      .int('Capacity must be a whole number.')
      .min(2, 'Capacity must be at least 2 ticket slots.')
      .max(1000, 'Capacity cannot exceed 1,000 ticket slots.'),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid starting month and year.'),
    expectedEndMonth: z
      .string()
      .trim()
      .regex(/^$|^\d{4}-\d{2}$/, 'Expected ending month must be YYYY-MM.')
      .optional()
      .transform((val) => (val && val.length > 0 ? `${val}-01` : null)),
    defaultCommissionPct: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
      z
        .number({ error: 'Commission must be a valid number or blank.' })
        .min(0, 'Commission cannot be negative.')
        .max(7, 'Commission cannot exceed 7%.')
        .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
          message: 'Commission supports at most 2 decimal places.',
        })
        .nullable()
    ),
    status: z.enum(['future', 'running']),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes must be 500 characters or fewer.')
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    beforeLiftingInstallment: optionalMoneySchema(
      'Before-lifting installment',
      1,
      100000000
    ),
    afterLiftingInstallment: optionalMoneySchema(
      'After-lifting installment',
      1,
      100000000
    ),
    afterLiftingStartTiming: z
      .enum(['lifting_month', 'following_month'])
      .nullable()
      .optional()
      .transform((val) => val ?? null),
    initialLiftingAmount: optionalMoneySchema(
      'Initial lifting amount',
      1,
      1000000000
    ),
    liftingStepAmount: optionalStepNumberSchema('Monthly lifting increment'),
    maxLiftersPerMonth: z.coerce
      .number({ error: 'Max lifters per month must be a number.' })
      .int('Max lifters per month must be a whole number.')
      .min(1, 'Max lifters per month must be at least 1.')
      .max(1000, 'Max lifters per month cannot exceed 1,000.')
      .default(1),
    auctionRules: optionalRuleTextSchema('Auction rules', 500),
    customInstallmentRules: optionalRuleTextSchema('Custom installment rules', 500),
    customLiftingRules: optionalRuleTextSchema('Custom lifting rules', 500),
  })
  .superRefine((data, ctx) => {
    if (data.maxLiftersPerMonth > data.totalSlots) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxLiftersPerMonth'],
        message: 'Max lifters per month cannot exceed total ticket capacity.',
      });
    }

    if (data.groupType === 'scheduled_lifting') {
      if (data.beforeLiftingInstallment === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['beforeLiftingInstallment'],
          message: 'Enter the before-lifting monthly installment for scheduled lifting.',
        });
      }
      if (data.afterLiftingInstallment === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['afterLiftingInstallment'],
          message: 'Enter the after-lifting monthly installment for scheduled lifting.',
        });
      }
      if (!data.afterLiftingStartTiming) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['afterLiftingStartTiming'],
          message:
            'Select whether the higher after-lifting installment starts in the lifting month or the following month.',
        });
      }
      if (data.initialLiftingAmount === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['initialLiftingAmount'],
          message: 'Enter the initial (Month 1) lifting amount for scheduled lifting.',
        });
      }
      if (data.liftingStepAmount === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['liftingStepAmount'],
          message: 'Enter the monthly lifting increment (use 0 for a flat schedule).',
        });
      }

      if (data.initialLiftingAmount !== null) {
        const initialPaise = toPaise(data.initialLiftingAmount);
        const stepPaise = toPaise(data.liftingStepAmount ?? 0);
        const finalMonthPaise = initialPaise + stepPaise * (data.totalMonths - 1);
        if (finalMonthPaise <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['liftingStepAmount'],
            message:
              'Generated lifting amounts must stay above ₹0 through the final month.',
          });
        }
      }
    }

    if (data.expectedEndMonth) {
      const [sy, sm] = data.startDate.split('-').map(Number);
      const [ey, em] = data.expectedEndMonth.split('-').map(Number);
      const diffMonths = (ey - sy) * 12 + (em - sm);
      if (diffMonths !== data.totalMonths - 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expectedEndMonth'],
          message:
            'Final installment month must equal starting month + total_months - 1 (e.g., Nov 2026 + 20 months = June 2028).',
        });
      }
    }
  });

export const createChitGroupSchema = z
  .preprocess(normalizeRawGroupInputByType, rawCreateChitGroupSchema)
  .transform((data) => {
    const allowMultipleLifters = data.maxLiftersPerMonth > 1;
    let groupRules: Record<string, unknown> = {
      allow_multiple_lifters: allowMultipleLifters,
    };

    if (data.groupType === 'auction' && data.auctionRules) {
      groupRules = {
        ...groupRules,
        auction_rules: data.auctionRules,
      };
    }

    if (data.groupType === 'custom') {
      groupRules = {
        ...groupRules,
        rules_mode: 'owner_defined_reference',
        ...(data.customInstallmentRules
          ? { custom_installment_rules: data.customInstallmentRules }
          : {}),
        ...(data.customLiftingRules
          ? { custom_lifting_rules: data.customLiftingRules }
          : {}),
      };
    }

    return {
      name: data.name,
      groupCode: data.groupCode,
      groupType: data.groupType,
      chitDenomination: data.chitDenomination,
      chitValue: data.chitValue,
      totalMonths: data.totalMonths,
      totalSlots: data.totalSlots,
      startDate: data.startDate,
      expectedEndMonth: data.expectedEndMonth,
      defaultCommissionPct: data.defaultCommissionPct,
      status: data.status,
      notes: data.notes,
      beforeLiftingInstallment:
        data.groupType === 'scheduled_lifting' ? data.beforeLiftingInstallment : null,
      afterLiftingInstallment:
        data.groupType === 'scheduled_lifting' ? data.afterLiftingInstallment : null,
      afterLiftingStartTiming:
        data.groupType === 'scheduled_lifting' ? data.afterLiftingStartTiming : null,
      initialLiftingAmount:
        data.groupType === 'scheduled_lifting' ? data.initialLiftingAmount : null,
      liftingStepAmount:
        data.groupType === 'scheduled_lifting' ? data.liftingStepAmount : null,
      maxLiftersPerMonth: data.maxLiftersPerMonth,
      groupRules,
    };
  });

export type CreateChitGroupInput = z.infer<typeof createChitGroupSchema>;

export function computeExpectedFinalMonth(
  startDate: string,
  totalMonths: number
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !Number.isInteger(totalMonths) || totalMonths < 1) {
    return null;
  }
  const [sy, sm] = startDate.split('-').map(Number);
  const zeroBasedMonth = sy * 12 + (sm - 1) + (totalMonths - 1);
  const endYear = Math.floor(zeroBasedMonth / 12);
  const endMonth = (zeroBasedMonth % 12) + 1;
  return formatMonthYear(endYear, endMonth);
}

export function computeExpectedFinalMonthValue(
  startYear: number,
  startMonth: number,
  totalMonths: number
): string | null {
  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(startMonth) ||
    startMonth < 1 ||
    startMonth > 12 ||
    !Number.isInteger(totalMonths) ||
    totalMonths < 1
  ) {
    return null;
  }
  const zeroBasedMonth = startYear * 12 + (startMonth - 1) + (totalMonths - 1);
  const endYear = Math.floor(zeroBasedMonth / 12);
  const endMonth = (zeroBasedMonth % 12) + 1;
  return `${String(endYear).padStart(4, '0')}-${String(endMonth).padStart(2, '0')}`;
}

export interface ScheduledLiftingPreviewRow {
  monthIndex: number;
  amount: number;
}

export function generateScheduledLiftingSchedule(
  initialAmount: number,
  stepAmount: number,
  totalMonths: number
): ScheduledLiftingPreviewRow[] {
  if (
    !Number.isFinite(initialAmount) ||
    initialAmount <= 0 ||
    !Number.isFinite(stepAmount) ||
    !Number.isInteger(totalMonths) ||
    totalMonths < 1 ||
    totalMonths > 120
  ) {
    return [];
  }
  const initialPaise = toPaise(initialAmount);
  const stepPaise = toPaise(stepAmount);
  const rows: ScheduledLiftingPreviewRow[] = [];
  for (let i = 0; i < totalMonths; i += 1) {
    rows.push({
      monthIndex: i + 1,
      amount: (initialPaise + stepPaise * i) / 100,
    });
  }
  return rows;
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function formatMonthYear(year: number, month: number): string {
  const name = MONTH_NAMES[month - 1] ?? `Month ${month}`;
  return `${name} ${year}`;
}

export function formatGroupTypeLabel(
  groupType: 'auction' | 'scheduled_lifting' | 'custom'
): string {
  switch (groupType) {
    case 'auction':
      return 'Normal — Auction Based';
    case 'scheduled_lifting':
      return 'Special — Scheduled Lifting';
    case 'custom':
      return 'Custom Chit';
  }
}

export function computeSlotStats(totalSlots: number, occupiedSlots: number) {
  const safeTotal = Math.max(0, totalSlots);
  const safeOccupied = Math.max(0, occupiedSlots);
  return {
    totalSlots: safeTotal,
    enrolledSlots: safeOccupied,
    availableSlots: Math.max(0, safeTotal - safeOccupied),
    isFull: safeOccupied >= safeTotal,
  };
}
