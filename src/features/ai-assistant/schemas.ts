import { z } from 'zod';

export const aiQuerySchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'Enter a command or question for ChitSmart AI.')
    .max(400, 'Keep AI commands within 400 characters.'),
  language: z.enum(['en', 'te', 'mixed']).default('mixed'),
});

export const aiTargetedReminderFilterSchema = z.object({
  chitGroupId: z.string().uuid().optional().nullable(),
  cycleNumber: z.coerce.number().int().min(1).max(120).optional().nullable(),
  deadlineOnOrBefore: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD deadline format.')
    .optional()
    .nullable(),
  overdueOnly: z.boolean().default(false),
  search: z.string().trim().max(100).optional().nullable(),
});

export const aiBulkEmailApprovalSchema = z.object({
  businessId: z.string().uuid('Valid business ID required.'),
  installmentIds: z
    .array(z.string().uuid())
    .min(1, 'Select at least one eligible unpaid member before approving bulk email.'),
  templateLanguage: z.enum(['en', 'te', 'bilingual']),
  confirmOwnerApproval: z.literal(true, {
    error: 'Explicit single Owner approval confirmation is required before sending bulk emails.',
  }),
});
