// Savings: what has been saved since 1 January 2027 (income minus spending, month by month),
// plus any savings from before 2027 entered in Settings.

import { addMonths, compareMonth, INCEPTION_MONTH, monthsBetween, yearOf } from './dates.js';
import type { Ledger } from './model.js';
import { projectMonth } from './projections.js';

export function openingSavings(ledger: Ledger): number {
  const first = ledger.years[0];
  return (first !== undefined ? ledger.doc(first)?.openingSavings : null) ?? 0;
}

/** Savings at the start of a month. */
export function savingsAtStart(ledger: Ledger, month: string): number {
  let total = openingSavings(ledger);
  if (compareMonth(month, INCEPTION_MONTH) <= 0) return total;
  for (const m of monthsBetween(INCEPTION_MONTH, addMonths(month, -1))) {
    const t = ledger.monthTotals(m);
    total += t.income - t.spent;
  }
  return total;
}

export interface SavingsEffect {
  start: number;
  taken: number;
  now: number;
  /** Share of all savings at the start of the month. */
  shareOfAll: number;
  /** What had been saved earlier this year (before this month). */
  savedThisYear: number;
  shareOfYear: number | null;
  /** Amount the month is on track to take by month-end (null when the projection isn't above income). */
  projectedTaken: number | null;
  projectedShare: number | null;
  includesOpening: boolean;
}

export function savingsEffect(ledger: Ledger, month: string): SavingsEffect | null {
  const t = ledger.monthTotals(month);
  const incomeBasis = Math.max(t.scheduledIncome, t.income);
  if (t.spent <= incomeBasis) return null;
  if (incomeBasis === 0 && !ledger.isPast(month)) return null;
  const start = savingsAtStart(ledger, month);
  const taken = t.spent - incomeBasis;
  let savedThisYear = 0;
  const yearStart = `${yearOf(month)}-01`;
  if (compareMonth(month, yearStart) > 0) {
    for (const m of monthsBetween(compareMonth(yearStart, INCEPTION_MONTH) < 0 ? INCEPTION_MONTH : yearStart, addMonths(month, -1))) {
      const x = ledger.monthTotals(m); savedThisYear += x.income - x.spent;
    }
  }
  let projectedTaken: number | null = null;
  if (ledger.isCurrent(month)) {
    const p = projectMonth(ledger, month);
    if (p.available && p.monthEnd > incomeBasis && p.monthEnd > t.spent) projectedTaken = p.monthEnd - incomeBasis;
  }
  return {
    start, taken, now: start - taken,
    shareOfAll: start > 0 ? taken / start : 1,
    savedThisYear,
    shareOfYear: savedThisYear > 0 ? taken / savedThisYear : null,
    projectedTaken,
    projectedShare: projectedTaken !== null && start > 0 ? projectedTaken / start : null,
    includesOpening: openingSavings(ledger) > 0,
  };
}

/** Running savings balance at the end of each month from inception to `until`. */
export function runningSavings(ledger: Ledger, until: string): { month: string; balance: number; change: number }[] {
  let balance = openingSavings(ledger);
  const out: { month: string; balance: number; change: number }[] = [];
  for (const m of monthsBetween(INCEPTION_MONTH, until)) {
    const t = ledger.monthTotals(m);
    const change = t.income - t.spent;
    balance += change;
    out.push({ month: m, balance, change });
  }
  return out;
}
