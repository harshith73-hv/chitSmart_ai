import { formatDateIN, formatINR, rupeesToPaise } from '../../lib/formatters';
import type { ReminderLanguage } from '../../types/domain';

export interface WhatsAppReminderInput {
  memberName: string;
  phone: string | null | undefined;
  groupName: string;
  chitValue?: number | null;
  ticketNumber: number;
  cycleNumber: number;
  outstandingAmount: number;
  paymentDeadline: string;
  businessName: string;
  language?: ReminderLanguage;
  optedOut?: boolean;
}

/**
 * Sanitizes Indian mobile inputs to wa.me international digits (91XXXXXXXXXX).
 * Returns null if fewer than 10 usable digits are present.
 */
export function normalizeIndianWhatsAppPhone(
  rawPhone: string | null | undefined
): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D+/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits;
  }
  if (digits.length >= 10 && digits.length <= 15 && !digits.startsWith('0')) {
    return digits;
  }
  return null;
}

export function buildPaymentReminderMessage(input: WhatsAppReminderInput): string {
  const lang = input.language ?? 'en';
  const chitValueLabel =
    input.chitValue !== undefined && input.chitValue !== null
      ? ` (Chit Value: ${formatINR(input.chitValue)})`
      : '';
  const chitValueTelugu =
    input.chitValue !== undefined && input.chitValue !== null
      ? ` (చిట్ విలువ: ${formatINR(input.chitValue)})`
      : '';

  const enMsg = [
    `Namaskaram ${input.memberName},`,
    `Gentle reminder from ${input.businessName} regarding ${input.groupName}${chitValueLabel} (Ticket #${input.ticketNumber}, Month ${input.cycleNumber}).`,
    `Actual Outstanding Balance: ${formatINR(input.outstandingAmount)}`,
    `Payment Deadline: ${formatDateIN(input.paymentDeadline)}`,
    `Please ignore if already paid. Thank you.`,
  ].join('\n');

  const teMsg = [
    `నమస్కారం ${input.memberName} గారు,`,
    `${input.businessName} నుండి చిట్ చెల్లింపు జ్ఞాపిక: ${input.groupName}${chitValueTelugu} (టికెట్ #${input.ticketNumber}, నెల ${input.cycleNumber}).`,
    `చెల్లించవలసిన బాకీ మొత్తం: ${formatINR(input.outstandingAmount)}`,
    `గడువు తేదీ: ${formatDateIN(input.paymentDeadline)}`,
    `ఇప్పటికే చెల్లించి ఉంటే దయచేసి విస్మరించండి. ధన్యవాదాలు.`,
  ].join('\n');

  if (lang === 'te') {
    return teMsg;
  }
  if (lang === 'bilingual') {
    return `${enMsg}\n\n---\n\n${teMsg}`;
  }
  return enMsg;
}

/**
 * Zero-cost manual wa.me reminder link generator.
 * Strictly returns null when outstanding_amount <= 0, member opted out, or phone is invalid.
 */
export function buildManualWhatsAppReminderUrl(
  input: WhatsAppReminderInput
): string | null {
  if (input.optedOut) {
    return null;
  }
  const outstandingPaise = rupeesToPaise(input.outstandingAmount);
  if (outstandingPaise === null || outstandingPaise <= 0) {
    return null;
  }
  const normalizedPhone = normalizeIndianWhatsAppPhone(input.phone);
  if (!normalizedPhone) {
    return null;
  }
  const text = encodeURIComponent(buildPaymentReminderMessage(input));
  return `https://wa.me/${normalizedPhone}?text=${text}`;
}
