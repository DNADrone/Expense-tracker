// Exchange rates from Frankfurter (free, no key): GET https://api.frankfurter.dev/v2/rate/{from}/{to}?date=YYYY-MM-DD
// Response: { "date": "2027-01-08", "base": "INR", "quote": "GBP", "rate": 0.009178 }
// Rates are cached, so the same pair and date is never fetched twice.

import { convertMinor } from './money.js';
import type { YearFile } from './schema.js';

export const RATE_SOURCE = 'Frankfurter';
const API = 'https://api.frankfurter.dev/v2/rate';

export interface RateRecord { rate: number; date: string; fetchedAt: string; }
export type RateMap = Record<string, RateRecord>;

export const rateKey = (from: string, to: string, date: string) => `${from.toUpperCase()}>${to.toUpperCase()}@${date}`;

export class RateError extends Error {}

export async function fetchRate(from: string, to: string, date: string, fetchFn: typeof fetch = fetch): Promise<RateRecord> {
  if (from.toUpperCase() === to.toUpperCase()) return { rate: 1, date, fetchedAt: new Date().toISOString() };
  let res: Response;
  try {
    res = await fetchFn(`${API}/${from.toLowerCase()}/${to.toLowerCase()}?date=${date}`);
  } catch {
    throw new RateError('No connection. The entry will wait for its rate.');
  }
  if (!res.ok) {
    let msg = `The exchange-rate service answered ${res.status}.`;
    try { const body = await res.json(); if (body?.message) msg = `Exchange rate: ${body.message}`; } catch { /* ignore */ }
    throw new RateError(msg);
  }
  const body = await res.json();
  if (typeof body?.rate !== 'number' || !(body.rate > 0) || typeof body?.date !== 'string') throw new RateError('The exchange-rate service sent an unexpected answer.');
  return { rate: body.rate, date: body.date, fetchedAt: new Date().toISOString() };
}

/** Cached lookup, fetching on a miss. */
export class RateBook {
  constructor(public map: RateMap, private persist: (map: RateMap) => Promise<void>, private fetchFn: typeof fetch = (...a) => fetch(...a)) {}

  lookup = (from: string, to: string, date: string): { rate: number; date: string } | null => {
    if (from === to) return { rate: 1, date };
    const r = this.map[rateKey(from, to, date)];
    return r ? { rate: r.rate, date: r.date } : null;
  };

  async get(from: string, to: string, date: string): Promise<RateRecord> {
    const key = rateKey(from, to, date);
    if (this.map[key]) return this.map[key];
    const rec = await fetchRate(from, to, date, this.fetchFn);
    this.map[key] = rec;
    await this.persist(this.map);
    return rec;
  }
}

/** Fill in amounts for entries that were saved offline with a "needs rate" badge. Returns how many were converted. */
export async function resolvePendingRates(doc: YearFile, book: RateBook, at: string): Promise<{ doc: YearFile; converted: number }> {
  let converted = 0;
  const transactions = [];
  for (const t of doc.transactions) {
    if (t.deleted || t.amount !== null || !t.original) { transactions.push(t); continue; }
    try {
      const r = await book.get(t.original.currency, doc.currency, t.date);
      transactions.push({
        ...t, amount: convertMinor(t.original.amount, t.original.currency, doc.currency, r.rate),
        original: { ...t.original, rate: r.rate, rateDate: r.date, source: RATE_SOURCE }, updatedAt: at,
      });
      converted++;
    } catch { transactions.push(t); }
  }
  return { doc: converted ? { ...doc, transactions } : doc, converted };
}

/** Re-convert a year into a new primary currency, each entry at its own date's rate.
 *  Entries originally typed in the new currency simply use their original amounts. */
export async function reconvertYear(doc: YearFile, newCurrency: string, book: RateBook, at: string): Promise<YearFile> {
  const from = doc.currency;
  const transactions = [];
  for (const t of doc.transactions) {
    if (t.deleted) { transactions.push(t); continue; }
    const base = t.original ?? (t.amount !== null ? { amount: t.amount, currency: from, rate: null, rateDate: null, source: null } : null);
    if (!base) { transactions.push(t); continue; }
    if (base.currency === newCurrency) { transactions.push({ ...t, amount: base.amount, original: null, updatedAt: at }); continue; }
    const r = await book.get(base.currency, newCurrency, t.date);
    transactions.push({
      ...t, amount: convertMinor(base.amount, base.currency, newCurrency, r.rate),
      original: { ...base, rate: r.rate, rateDate: r.date, source: RATE_SOURCE }, updatedAt: at,
    });
  }
  const budgetRate = from === newCurrency ? 1 : (await book.get(from, newCurrency, `${doc.year}-07-01`)).rate;
  const scale = (v: number | null | undefined): number | null => (v === null || v === undefined ? null : convertMinor(v, from, newCurrency, budgetRate));
  return {
    ...doc,
    currency: newCurrency,
    savingsGoal: scale(doc.savingsGoal),
    openingSavings: scale(doc.openingSavings),
    settingsUpdatedAt: at,
    categories: doc.categories.map((c) => ({ ...c, monthlyBudget: scale(c.monthlyBudget), updatedAt: at })),
    // Recurring payments keep their own currency and are converted month by month.
    recurring: doc.recurring.map((r) => (r.currency ? r : { ...r, currency: from, updatedAt: at })),
    transactions,
  };
}
