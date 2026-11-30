// Amounts are stored as whole numbers in the currency's smallest unit (pence, paise, cents).

const DECIMALS: Record<string, number> = { JPY: 0, KRW: 0, ISK: 0, HUF: 2, CLP: 0, VND: 0, IDR: 2 };

export function decimalsFor(currency: string): number {
  return DECIMALS[currency.toUpperCase()] ?? 2;
}

export const SYMBOLS: Record<string, string> = {
  GBP: '£', EUR: '€', USD: '$', INR: '₹', JPY: '¥', CNY: '¥', AUD: 'A$', CAD: 'C$', CHF: 'CHF ', SEK: 'kr ',
  NOK: 'kr ', DKK: 'kr ', PLN: 'zł ', AED: 'AED ', SGD: 'S$', HKD: 'HK$', NZD: 'NZ$', ZAR: 'R ', THB: '฿', TRY: '₺',
};

export const COMMON_CURRENCIES = ['GBP', 'EUR', 'USD', 'INR', 'AED', 'AUD', 'CAD', 'CHF', 'CNY', 'JPY', 'SGD', 'HKD', 'NZD', 'SEK', 'NOK', 'DKK', 'PLN', 'ZAR', 'THB', 'TRY'];

export function symbolFor(currency: string): string {
  return SYMBOLS[currency.toUpperCase()] ?? currency.toUpperCase() + ' ';
}

/** Parse what a person typed ("1,800.50", "18", "£12.3") into minor units. Returns null when it isn't a number. */
export function parseAmount(text: string, currency: string): number | null {
  const cleaned = String(text).replace(/[^0-9.\-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  if ((cleaned.match(/\./g) || []).length > 1) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  const d = decimalsFor(currency);
  return Math.round(value * Math.pow(10, d));
}

export function toMajor(minor: number, currency: string): number {
  return minor / Math.pow(10, decimalsFor(currency));
}

export function fromMajor(major: number, currency: string): number {
  return Math.round(major * Math.pow(10, decimalsFor(currency)));
}

export interface FormatOptions { whole?: boolean; sign?: boolean; }

/** £1,284.50 — or £1,285 with whole: true. Negative amounts get a real minus sign. */
export function formatMoney(minor: number, currency: string, opts: FormatOptions = {}): string {
  const d = decimalsFor(currency);
  const major = Math.abs(minor) / Math.pow(10, d);
  const digits = opts.whole ? 0 : d;
  const body = major.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const sign = minor < 0 ? '−' : (opts.sign && minor > 0 ? '+' : '');
  return sign + symbolFor(currency) + body;
}

/** Plain number for an input box: 1800.5 -> "1,800.50" */
export function formatPlain(minor: number, currency: string): string {
  const d = decimalsFor(currency);
  return (minor / Math.pow(10, d)).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function convertMinor(minor: number, fromCurrency: string, toCurrency: string, rate: number): number {
  const major = toMajor(minor, fromCurrency) * rate;
  return fromMajor(major, toCurrency);
}

export function percent(part: number, whole: number): number {
  if (!whole) return 0;
  return (part / whole) * 100;
}
