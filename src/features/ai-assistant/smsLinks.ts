import { normalizeIndianWhatsAppPhone } from '../payments/whatsappLinks';

/**
 * Generates a pre-filled native mobile SMS URI (`sms:+91...?body=...`) using
 * the Owner's default messaging app and SIM SMS allowance (`₹0` gateway fee).
 * Never sends SMS silently in the background; Owner confirms inside messaging app.
 */
export function buildMobileSimSmsUrl(params: {
  phone?: string | null;
  messageText: string;
}): string | null {
  const normalized = normalizeIndianWhatsAppPhone(params.phone);
  if (!normalized) return null;
  const cleanBody = params.messageText.trim();
  if (cleanBody.length < 5) return null;
  return `sms:+${normalized}?body=${encodeURIComponent(cleanBody)}`;
}

/**
 * Generates a direct dial URI (`tel:`) for unpaid/partial members.
 */
export function buildDirectCallUrl(phone?: string | null): string | null {
  const normalized = normalizeIndianWhatsAppPhone(phone);
  if (normalized) return `tel:+${normalized}`;
  const digits = (phone ?? '').replace(/\D+/g, '');
  if (digits.length >= 7) return `tel:${digits}`;
  return null;
}
