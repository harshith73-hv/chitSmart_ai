import { z } from 'zod';

const optionalPhoneSchema = z
  .string()
  .trim()
  .regex(/^$|^[0-9+\-\s]{7,16}$/, 'Phone number must be 7-16 valid characters or left blank.')
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalShortTextSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen, `Must be ${maxLen} characters or fewer.`)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

const optionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(160, 'Email must be 160 characters or fewer.')
  .refine(
    (val) => val === '' || /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(val),
    'Enter a valid email address or leave blank.'
  )
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const memberDraftSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Member name must be at least 2 characters.')
    .max(120, 'Member name must be 120 characters or fewer.'),
  phone: optionalPhoneSchema,
  alternate_phone: optionalPhoneSchema,
  email: optionalEmailSchema,
  address: optionalShortTextSchema(300),
  nominee_name: optionalShortTextSchema(120),
  kyc_reference: optionalShortTextSchema(80),
  notes: optionalShortTextSchema(500),
});

export const bulkMembersSchema = z
  .array(memberDraftSchema)
  .min(1, 'Add at least one member row.')
  .max(200, 'Bulk registration supports up to 200 members per batch.');

export type MemberDraftInput = z.input<typeof memberDraftSchema>;
export type ValidatedMemberInput = z.output<typeof memberDraftSchema>;

/**
 * Parses lines like "Ramesh Kumar, 9000000001, Main Road" or tab/pipe-separated rows
 * into draft member objects without inventing missing phones or details.
 */
export function parseQuickMemberLines(rawText: string): MemberDraftInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines.map((line) => {
    const delimiter = line.includes('\t') ? '\t' : line.includes('|') ? '|' : ',';
    const parts = line.split(delimiter).map((part) => part.trim());
    return {
      full_name: parts[0] ?? '',
      phone: parts[1] ?? '',
      notes: parts.slice(2).join(', '),
    };
  });
}
