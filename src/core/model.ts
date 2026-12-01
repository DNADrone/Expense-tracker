// Read-only view over every loaded year: entries per month (transactions plus recurring payments),
// totals, categories and budgets. Screens and calculations use this; they never touch the raw files.

import { addMonths, compareMonth, dayInMonth, daysInMonth, monthOf, monthsOfYear, yearOf } from './dates.js';
import { convertMinor } from './money.js';
import type { Category, CategoryType, Original, Recurring, Transaction, YearFile } from './schema.js';

export interface Entry {
  key: string;
  source: 'txn' | 'rec';
  id: string;
  recurringId?: string;
  /** Month the entry counts towards. */
  month: string;
  /** Real day it was (or will be) paid. */
  date: string;
  description: string;
  categoryId: string;
  categoryName: string;
  type: CategoryType;
  amount: number | null;
  fixed: boolean;
  paymentMethod: string;
  original?: Original | null;
  needsRate: boolean;
  countsIn?: string | null;
  /** A recurring payment whose day hasn't come yet this month. */
  scheduled: boolean;
  fileYear: number;
}

/** Look up a cached exchange rate; returns null when it hasn't been fetched. */
export type RateLookup = (from: string, to: string, date: string) => { rate: number; date: string } | null;

export const noRates: RateLookup = () => null;

export function effectiveMonth(t: Pick<Transaction, 'date' | 'countsIn'>): string {
  return t.countsIn || monthOf(t.date);
}

export function recurringActiveIn(r: Recurring, month: string): boolean {
  if (r.deleted) return false;
  if (compareMonth(month, r.startMonth) < 0) return false;
  if (r.endMonth && compareMonth(month, r.endMonth) > 0) return false;
  const o = r.overrides?.[month];
  if (o?.skip) return false;
  return true;
}

export function recurringAmountIn(r: Recurring, month: string): number {
  const o = r.overrides?.[month];
  return o && typeof o.amount === 'number' ? o.amount : r.amount;
}

/** First working day (Mon–Fri) of a month, used for converting recurring foreign payments. */
export function firstWorkingDay(month: string): string {
  for (let d = 1; d <= 7; d++) {
    const iso = dayInMonth(month, d);
    const dow = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, d).getDay();
    if (dow !== 0 && dow !== 6) return iso;
  }
  return dayInMonth(month, 1);
}

export interface MonthTotals {
  month: string;
  /** Spending counted so far (recurring payments only once their day has come). */
  spent: number;
  income: number;
  /** Known spending so far: recurring payments + entries marked fixed. */
  knownSpent: number;
  variableSpent: number;
  /** Everything scheduled for the month, including recurring payments still to come. */
  scheduledKnown: number;
  scheduledIncome: number;
  needsRate: number;
  /** Spending that counts against the budget: one-off entries in budgeted categories. Recurring payments never do. */
  budgetSpent: number;
  /** The part of budgetSpent marked as one-off or fixed bills (not used to predict the rest of the month). */
  budgetKnown: number;
  budgetVariable: number;
  /** All recurring payments for the month, including ones still to come. */
  recurringTotal: number;
  entries: Entry[];
}

export class Ledger {
  readonly docs: Map<number, YearFile>;
  private catIndex = new Map<string, Category>();
  private totalsCache = new Map<string, MonthTotals>();
  private entriesCache = new Map<string, Entry[]>();

  constructor(docs: Map<number, YearFile> | YearFile[], readonly today: string, readonly rates: RateLookup = noRates) {
    this.docs = docs instanceof Map ? docs : new Map(docs.map((d) => [d.year, d]));
    const years = [...this.docs.keys()].sort();
    for (const y of years) for (const c of this.docs.get(y)!.categories) if (!c.deleted) this.catIndex.set(c.id, c);
  }

  get years(): number[] { return [...this.docs.keys()].sort((a, b) => a - b); }

  doc(year: number): YearFile | undefined { return this.docs.get(year); }

  currencyFor(year: number): string {
    return this.docs.get(year)?.currency ?? this.docs.get(this.years[this.years.length - 1])?.currency ?? 'GBP';
  }

  category(id: string): Category | undefined { return this.catIndex.get(id); }

  categoriesFor(year: number, opts: { includeArchived?: boolean; type?: CategoryType } = {}): Category[] {
    const doc = this.docs.get(year) ?? this.docs.get(this.years[this.years.length - 1]);
    if (!doc) return [];
    return doc.categories.filter((c) => !c.deleted && (opts.includeArchived || !c.archived) && (!opts.type || c.type === opts.type));
  }

  private toEntryFromTxn(t: Transaction, fileYear: number): Entry {
    const c = this.category(t.categoryId);
    return {
      key: 't:' + t.id, source: 'txn', id: t.id, month: effectiveMonth(t), date: t.date,
      description: t.description || c?.name || 'Uncategorised', categoryId: t.categoryId, categoryName: c?.name ?? 'Uncategorised',
      type: c?.type ?? 'expense', amount: t.amount, fixed: !!t.fixed, paymentMethod: t.paymentMethod, original: t.original,
      needsRate: t.amount === null, countsIn: t.countsIn, scheduled: false, fileYear,
    };
  }

  private recurringInstance(r: Recurring, payMonth: string, fileYear: number): Entry {
    const c = this.category(r.categoryId);
    const date = dayInMonth(payMonth, r.dayOfMonth || 1);
    const primary = this.currencyFor(fileYear);
    let amount: number | null = recurringAmountIn(r, payMonth);
    let original: Original | null = null;
    if (r.currency && r.currency !== primary) {
      const rateDay = firstWorkingDay(payMonth);
      const rate = this.rates(r.currency, primary, rateDay);
      original = { amount: amount, currency: r.currency, rate: rate?.rate ?? null, rateDate: rate?.date ?? null, source: rate ? 'Frankfurter' : null };
      amount = rate ? convertMinor(amount, r.currency, primary, rate.rate) : null;
    }
    const month = r.countsNextMonth ? addMonths(payMonth, 1) : payMonth;
    return {
      key: `r:${r.id}:${payMonth}`, source: 'rec', id: `${r.id}:${payMonth}`, recurringId: r.id, month, date,
      description: r.description || c?.name || 'Recurring payment', categoryId: r.categoryId, categoryName: c?.name ?? 'Uncategorised',
      type: c?.type ?? 'expense', amount, fixed: true, paymentMethod: r.paymentMethod, original, needsRate: amount === null,
      countsIn: r.countsNextMonth ? month : null, scheduled: date > this.today, fileYear,
    };
  }

  /** Every entry that counts towards `month`: transactions and recurring payments. */
  entriesForMonth(month: string): Entry[] {
    const cached = this.entriesCache.get(month);
    if (cached) return cached;
    const out: Entry[] = [];
    const y = yearOf(month);
    for (const fy of [y - 1, y, y + 1]) {
      const doc = this.docs.get(fy);
      if (!doc) continue;
      for (const t of doc.transactions) if (!t.deleted && effectiveMonth(t) === month) out.push(this.toEntryFromTxn(t, fy));
    }
    // Recurring payments paid this month (and last month's, when they count towards the next month).
    for (const payMonth of [month, addMonths(month, -1)]) {
      const doc = this.docs.get(yearOf(payMonth));
      if (!doc) continue;
      for (const r of doc.recurring) {
        if (!recurringActiveIn(r, payMonth)) continue;
        const counts = r.countsNextMonth ? addMonths(payMonth, 1) : payMonth;
        if (counts !== month) continue;
        out.push(this.recurringInstance(r, payMonth, yearOf(payMonth)));
      }
    }
    out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.key < b.key ? -1 : 1));
    this.entriesCache.set(month, out);
    return out;
  }

  /** Entries shown in the Transactions list for a calendar month (by real date). */
  entriesPaidIn(month: string): Entry[] {
    const out: Entry[] = [];
    const y = yearOf(month);
    for (const fy of [y, y + 1]) {
      const doc = this.docs.get(fy);
      if (!doc) continue;
      for (const t of doc.transactions) if (!t.deleted && monthOf(t.date) === month) out.push(this.toEntryFromTxn(t, fy));
    }
    const doc = this.docs.get(y);
    if (doc) for (const r of doc.recurring) if (recurringActiveIn(r, month)) out.push(this.recurringInstance(r, month, y));
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.key < b.key ? -1 : 1));
  }

  monthTotals(month: string): MonthTotals {
    const cached = this.totalsCache.get(month);
    if (cached) return cached;
    const entries = this.entriesForMonth(month);
    let spent = 0, income = 0, knownSpent = 0, variableSpent = 0, scheduledKnown = 0, scheduledIncome = 0, needsRate = 0;
    let budgetKnown = 0, budgetVariable = 0, recurringTotal = 0;
    const budgeted = this.budgetedIds(yearOf(month));
    for (const e of entries) {
      if (e.needsRate || e.amount === null) { needsRate++; continue; }
      if (e.type === 'income') {
        scheduledIncome += e.amount;
        if (!e.scheduled) income += e.amount;
        continue;
      }
      if (e.fixed) scheduledKnown += e.amount;
      if (e.source === 'rec') recurringTotal += e.amount;
      if (e.scheduled) continue;
      spent += e.amount;
      if (e.fixed) knownSpent += e.amount; else variableSpent += e.amount;
      if (e.source === 'txn' && budgeted.has(e.categoryId)) { if (e.fixed) budgetKnown += e.amount; else budgetVariable += e.amount; }
    }
    const result = { month, spent, income, knownSpent, variableSpent, scheduledKnown, scheduledIncome, needsRate,
      budgetSpent: budgetKnown + budgetVariable, budgetKnown, budgetVariable, recurringTotal, entries };
    this.totalsCache.set(month, result);
    return result;
  }

  /** Spending per category for a month (actual, not scheduled). */
  byCategory(month: string): { categoryId: string; name: string; type: CategoryType; amount: number }[] {
    const map = new Map<string, { categoryId: string; name: string; type: CategoryType; amount: number }>();
    for (const e of this.entriesForMonth(month)) {
      if (e.amount === null || e.scheduled) continue;
      const cur = map.get(e.categoryId) ?? { categoryId: e.categoryId, name: e.categoryName, type: e.type, amount: 0 };
      cur.amount += e.amount; map.set(e.categoryId, cur);
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount);
  }

  /** One-off spending per category for a month (recurring payments left out), as counted against budgets. */
  budgetSpentByCategory(month: string): Map<string, number> {
    const map = new Map<string, number>();
    for (const e of this.entriesForMonth(month)) {
      if (e.type !== 'expense' || e.amount === null || e.scheduled || e.source === 'rec') continue;
      map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amount);
    }
    return map;
  }

  private budgetedCache = new Map<number, Set<string>>();
  /** Categories with a budget switched on (a budget of 0 still counts as switched on). */
  budgetedIds(year: number): Set<string> {
    let set = this.budgetedCache.get(year);
    if (!set) {
      set = new Set(this.categoriesFor(year, { type: 'expense', includeArchived: true }).filter((c) => c.monthlyBudget !== null && c.monthlyBudget !== undefined).map((c) => c.id));
      this.budgetedCache.set(year, set);
    }
    return set;
  }

  totalBudget(year: number): number {
    return this.categoriesFor(year, { type: 'expense' }).reduce((s, c) => s + (c.monthlyBudget ?? 0), 0);
  }

  yearMonths(year: number): string[] { return monthsOfYear(year); }

  /** True when the month is fully in the past relative to today. */
  isPast(month: string): boolean { return compareMonth(month, monthOf(this.today)) < 0; }
  isCurrent(month: string): boolean { return month === monthOf(this.today); }

  dayFraction(month: string): { d: number; D: number } {
    const D = daysInMonth(month);
    if (this.isPast(month)) return { d: D, D };
    if (!this.isCurrent(month)) return { d: 0, D };
    return { d: Number(this.today.slice(8, 10)), D };
  }

  /** Every non-deleted transaction across years (for search and All Time). */
  allTransactions(): { t: Transaction; year: number }[] {
    const out: { t: Transaction; year: number }[] = [];
    for (const y of this.years) for (const t of this.docs.get(y)!.transactions) if (!t.deleted) out.push({ t, year: y });
    return out;
  }
}
