// Month-end and year-end projections (see "Projections" in the plan).
//   Month-end = K_m + V_so_far + r × (D − d)
//   r = (d/D)·(V_so_far/d) + (1 − d/D)·(V̄₃/30.4)
// K_m: known spending scheduled for the month (recurring + fixed); V: variable spending; V̄₃: average
// variable spending over the previous 3 full months (or the month's variable budget when there is no history).

import { addMonths, compareMonth, daysBetween, INCEPTION_MONTH, monthOf, monthsOfYear, yearOf } from './dates.js';
import type { Ledger } from './model.js';

export type ProjectionStatus = 'under' | 'within5' | 'over';

export function statusFor(value: number, budget: number): ProjectionStatus {
  if (!budget) return 'under';
  if (value > budget) return 'over';
  if (value >= budget * 0.95) return 'within5';
  return 'under';
}

export interface History { avg: number; min: number; max: number; months: string[]; fromBudget: boolean; }

/** First month with any data, never before the app's inception month. */
export function firstDataMonth(ledger: Ledger): string {
  let first: string | null = null;
  for (const y of ledger.years) {
    const doc = ledger.doc(y)!;
    for (const t of doc.transactions) if (!t.deleted) { const m = t.countsIn || monthOf(t.date); if (!first || m < first) first = m; }
    for (const r of doc.recurring) if (!r.deleted && (!first || r.startMonth < first)) first = r.startMonth;
  }
  if (!first || first < INCEPTION_MONTH) return INCEPTION_MONTH;
  return first;
}

/** V̄₃: average variable spending over the previous 3 full months that have data. */
export function variableHistory(ledger: Ledger, month: string, scope: 'all' | 'budget' = 'all'): History {
  const first = firstDataMonth(ledger);
  const months: string[] = [];
  for (let i = 1; i <= 3; i++) {
    const m = addMonths(month, -i);
    if (compareMonth(m, first) < 0) break;
    months.push(m);
  }
  if (!months.length) {
    const year = yearOf(month);
    const t = ledger.monthTotals(month);
    const variableBudget = scope === 'budget'
      ? Math.max(0, ledger.totalBudget(year) - t.budgetKnown)
      : Math.max(0, ledger.totalBudget(year) - (t.scheduledKnown - t.recurringTotal));
    return { avg: variableBudget, min: variableBudget, max: variableBudget, months: [], fromBudget: true };
  }
  const values = months.map((m) => (scope === 'budget' ? ledger.monthTotals(m).budgetVariable : ledger.monthTotals(m).variableSpent));
  return { avg: values.reduce((s, v) => s + v, 0) / values.length, min: Math.min(...values), max: Math.max(...values), months, fromBudget: false };
}

export interface MonthProjection {
  month: string;
  available: boolean;
  /** Projected total spending at month-end (actual total for past months). */
  monthEnd: number;
  known: number;
  variableSoFar: number;
  /** Projected variable spending per remaining day. */
  rate: number;
  d: number;
  D: number;
  budget: number;
  /** Projected month-end spending that counts against the budget (no recurring payments, budgeted categories only). */
  budgetEnd: number;
  /** Budget status: budgetEnd against the budget. */
  status: ProjectionStatus;
  history: History;
}

/** Projections stay hidden until there are 7 days of data in the current year. */
export function projectionsAvailable(ledger: Ledger, year: number): boolean {
  const start = `${year}-01-01`;
  const first = firstDataMonth(ledger);
  const startDay = first > `${year}-01` ? `${first}-01` : start;
  return daysBetween(startDay, ledger.today) >= 7;
}

export function projectMonth(ledger: Ledger, month: string): MonthProjection {
  const year = yearOf(month);
  const budget = ledger.totalBudget(year);
  const t = ledger.monthTotals(month);
  const history = variableHistory(ledger, month);
  const { d, D } = ledger.dayFraction(month);
  if (ledger.isPast(month)) {
    return { month, available: true, monthEnd: t.spent, known: t.knownSpent, variableSoFar: t.variableSpent, rate: 0, d, D, budget, budgetEnd: t.budgetSpent, status: statusFor(t.budgetSpent, budget), history };
  }
  const known = Math.max(t.scheduledKnown, t.knownSpent);
  const dailyHistory = history.avg / 30.4;
  const rate = d > 0 ? (d / D) * (t.variableSpent / d) + (1 - d / D) * dailyHistory : dailyHistory;
  const monthEnd = Math.round(known + t.variableSpent + rate * (D - d));
  const budgetEnd = projectBudgetEnd(ledger, month);
  return {
    month, available: projectionsAvailable(ledger, year), monthEnd, known, variableSoFar: t.variableSpent, rate, d, D, budget, budgetEnd,
    status: statusFor(budgetEnd, budget), history,
  };
}

/** Same formula as the month-end projection, using only spending that counts against the budget. */
export function projectBudgetEnd(ledger: Ledger, month: string): number {
  const t = ledger.monthTotals(month);
  if (ledger.isPast(month)) return t.budgetSpent;
  const { d, D } = ledger.dayFraction(month);
  const daily = variableHistory(ledger, month, 'budget').avg / 30.4;
  const rate = d > 0 ? (d / D) * (t.budgetVariable / d) + (1 - d / D) * daily : daily;
  return Math.round(t.budgetSpent + rate * (D - d));
}

export interface YearProjection {
  year: number;
  available: boolean;
  yearEnd: number;
  low: number;
  high: number;
  actualSoFar: number;
  budget: number;
  /** Projected spending for the year that counts against the budget. */
  budgetYearEnd: number;
  status: ProjectionStatus;
  months: { month: string; kind: 'actual' | 'current' | 'projected'; spent: number }[];
}

export function projectYear(ledger: Ledger, year: number): YearProjection {
  const budget = ledger.totalBudget(year) * 12;
  const todayMonth = monthOf(ledger.today);
  const months: YearProjection['months'] = [];
  let total = 0, low = 0, high = 0, actualSoFar = 0, budgetTotal = 0;
  const histMonth = compareMonth(todayMonth, `${year}-12`) > 0 ? `${year}-12` : todayMonth;
  const currentHistory = variableHistory(ledger, histMonth);
  const budgetHistory = variableHistory(ledger, histMonth, 'budget');
  for (const m of monthsOfYear(year)) {
    const cmp = compareMonth(m, todayMonth);
    if (cmp < 0) {
      const s = ledger.monthTotals(m).spent;
      months.push({ month: m, kind: 'actual', spent: s }); total += s; low += s; high += s; actualSoFar += s;
      budgetTotal += ledger.monthTotals(m).budgetSpent;
    } else if (cmp === 0) {
      const p = projectMonth(ledger, m);
      const t = ledger.monthTotals(m);
      actualSoFar += t.spent;
      months.push({ month: m, kind: 'current', spent: p.monthEnd }); total += p.monthEnd; budgetTotal += p.budgetEnd;
      const remaining = p.D - p.d;
      low += Math.round(p.known + p.variableSoFar + (Math.min(p.history.min, p.rate * 30.4) / 30.4) * remaining);
      high += Math.round(p.known + p.variableSoFar + (Math.max(p.history.max, p.rate * 30.4) / 30.4) * remaining);
    } else {
      const k = ledger.monthTotals(m).scheduledKnown;
      const s = Math.round(k + currentHistory.avg);
      budgetTotal += Math.round(ledger.monthTotals(m).budgetKnown + budgetHistory.avg);
      months.push({ month: m, kind: 'projected', spent: s }); total += s;
      low += Math.round(k + currentHistory.min); high += Math.round(k + currentHistory.max);
    }
  }
  return { year, available: projectionsAvailable(ledger, year), yearEnd: total, low, high, actualSoFar, budget, budgetYearEnd: budgetTotal, status: statusFor(budgetTotal, budget), months };
}

/** Income expected for a month: what's recorded plus recurring income still to come; for future months with no
 *  recurring income, the average of the last 3 months with income. */
export function expectedIncome(ledger: Ledger, month: string): number {
  const t = ledger.monthTotals(month);
  if (ledger.isPast(month)) return t.income;
  const scheduled = Math.max(t.scheduledIncome, t.income);
  if (scheduled > 0 || ledger.isCurrent(month)) return scheduled;
  const first = firstDataMonth(ledger);
  const prev: number[] = [];
  for (let i = 1; i <= 12 && prev.length < 3; i++) {
    const m = addMonths(monthOf(ledger.today), -i);
    if (compareMonth(m, first) < 0) break;
    const inc = ledger.monthTotals(m).income;
    if (inc > 0) prev.push(inc);
  }
  return prev.length ? Math.round(prev.reduce((s, v) => s + v, 0) / prev.length) : 0;
}
