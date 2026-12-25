import { z } from 'zod';

export const createBusinessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters.')
    .max(120, 'Business name must be 120 characters or fewer.'),
  legalName: z.string().trim().max(160).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^$|^[0-9+\-\s]{7,16}$/, 'Enter a valid phone number.')
    .optional(),
  address: z.string().trim().max(300).optional(),
  gstOrRegNo: z.string().trim().max(40).optional(),
  defaultCommissionPct: z
    .number()
    .min(0, 'Commission cannot be negative.')
    .max(7, 'Commission cannot exceed 7%.')
    .nullable(),
});

export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;
