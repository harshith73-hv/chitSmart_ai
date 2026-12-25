/**
 * Formats a number or numeric string in Indian Rupees (en-IN).
 * Example: 100000 -> "₹1,00,000.00"
 */
export function formatINR(amount: number | string): string {
  const numeric = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) {
    return '₹0.00';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

/**
 * Formats an ISO timestamp into a concise Indian local date/time string.
 */
export function formatDateTimeIN(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Formats an ISO YYYY-MM-DD date string concisely in Indian locale.
 */
export function formatDateIN(isoDate: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!parts) {
    return isoDate;
  }
  const d = new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])));
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

/**
 * Returns today's YYYY-MM-DD calendar date in Asia/Kolkata (IST).
 */
export function todayIstDateString(now: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(now);
}

/**
 * Parses a decimal Rupee amount into exact integer paise (rejects > 2 decimal places).
 */
export function rupeesToPaise(value: number | string): number | null {
  const raw = typeof value === 'number' ? String(value) : value.trim();
  if (!raw) return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) {
    return null;
  }
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholeStr, fracStr = ''] = unsigned.split('.');
  const paise = Number(wholeStr) * 100 + Number(fracStr.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise)) return null;
  return negative ? -paise : paise;
}

/**
 * Converts integer paise back to exact Rupees (2 decimals) for transport/display.
 */
export function paiseToRupees(paise: number): number {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Paise amount must be a safe integer.');
  }
  return paise / 100;
}

/**
 * Adds two exact Rupee values via integer-paise math.
 */
export function addMoneyExact(a: number, b: number): number {
  const pa = Math.round(a * 100);
  const pb = Math.round(b * 100);
  return (pa + pb) / 100;
}

/**
 * Subtracts b from a via integer-paise math.
 */
export function subtractMoneyExact(a: number, b: number): number {
  const pa = Math.round(a * 100);
  const pb = Math.round(b * 100);
  return (pa - pb) / 100;
}
