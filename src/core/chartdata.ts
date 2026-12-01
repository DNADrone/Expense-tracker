// Data for the Transactions > Charts tab and the Dashboard line chart.

import { addDays, compareMonth, dayInMonth, daysInMonth, monthOf, monthsOfYear, weeksOfYear, yearOf, dayShort, monthLong } from './dates.js';
import type { Ledger } from './model.js';
import { expectedIncome, projectMonth, variableHistory } from './projections.js';

export interface MonthLine {
  month: string;
  D: number;
  /** Cumulative spending at the end of each day that has happened (index 0 = day 1). */
  cumulative: number[];
  total: number;
  projectedEnd: number | null;
  budget: number;
  budgetLine: number;
  budgetSpent: number;
  budgetEnd: number;
  isCurrent: boolean;
  topCategories: { name: string; amount: number }[];
}

export function monthLine(ledger: Ledger, month: string): MonthLine {
  const D = daysInMonth(month);
  const totals = ledger.monthTotals(month);
  const { d } = ledger.dayFraction(month);
  const perDay = new Array(D).fill(0);
  for (const e of totals.entries) {
    if (e.type !== 'expense' || e.amount === null || e.scheduled) continue;
    // Entries counted in this month but paid in another (e.g. counted forward) are placed on day 1.
    const day = monthOf(e.date) === month ? Number(e.date.slice(8, 10)) : 1;
    perDay[day - 1] += e.amount;
  }
  const cumulative: number[] = [];
  let run = 0;
  for (let i = 0; i < Math.max(0, d); i++) { run += perDay[i]; cumulative.push(run); }
  const isCurrent = ledger.isCurrent(month);
  const p = isCurrent ? projectMonth(ledger, month) : null;
  return {
    month, D, cumulative, total: totals.spent, projectedEnd: p && p.available ? p.monthEnd : null,
    budget: ledger.totalBudget(yearOf(month)),
    /** Where the budget line sits on a chart of all spending: the budget plus the month's recurring payments. */
    budgetLine: ledger.totalBudget(yearOf(month)) > 0 ? ledger.totalBudget(yearOf(month)) + totals.recurringTotal : 0,
    budgetSpent: totals.budgetSpent, budgetEnd: p ? p.budgetEnd : totals.budgetSpent, isCurrent,
    topCategories: ledger.byCategory(month).filter((c) => c.type === 'expense').map((c) => ({ name: c.name, amount: c.amount })),
  };
}

export type PeriodKind = 'actual' | 'partial' | 'projected';
export interface Period {
  label: string; title: string;
  /** Actual plus projected spending for the period. */
  spent: number;
  /** The part of `spent` that has already happened (the rest is projected). */
  actual: number;
  income: number; kind: PeriodKind;
}

/** Spending against income per month for a year. */
export function monthlyPeriods(ledger: Ledger, year: number): Period[] {
  return monthsOfYear(year).map((m) => {
    const t = ledger.monthTotals(m);
    if (ledger.isPast(m)) return { label: m, title: `${monthLong(m)} ${year}`, spent: t.spent, actual: t.spent, income: t.income, kind: 'actual' as const };
    if (ledger.isCurrent(m)) {
      const p = projectMonth(ledger, m);
      return { label: m, title: `${monthLong(m)} ${year}`, spent: Math.max(p.monthEnd, t.spent), actual: t.spent, income: expectedIncome(ledger, m), kind: 'partial' as const };
    }
    const hist = variableHistory(ledger, monthOf(ledger.today) > m ? m : monthOf(ledger.today));
    return { label: m, title: `${monthLong(m)} ${year}`, spent: Math.round(t.scheduledKnown + hist.avg), actual: 0, income: expectedIncome(ledger, m), kind: 'projected' as const };
  });
}

/** Weekly view: income and fixed costs are spread evenly over the days of their month; variable spending counts on its day. */
export function weeklyPeriods(ledger: Ledger, year: number): Period[] {
  const spendDay = new Map<string, number>();
  const incomeDay = new Map<string, number>();
  const add = (map: Map<string, number>, day: string, v: number) => map.set(day, (map.get(day) ?? 0) + v);
  const today = ledger.today;
  const todayMonth = monthOf(today);
  const hist = variableHistory(ledger, compareMonth(todayMonth, `${year}-12`) > 0 ? `${year}-12` : todayMonth);
  for (const m of monthsOfYear(year)) {
    const D = daysInMonth(m);
    const t = ledger.monthTotals(m);
    const cmp = compareMonth(m, todayMonth);
    const fixedTotal = t.scheduledKnown;
    const incomeTotal = cmp < 0 ? t.income : expectedIncome(ledger, m);
    for (let i = 1; i <= D; i++) {
      const day = dayInMonth(m, i);
      add(spendDay, day, fixedTotal / D);
      add(incomeDay, day, incomeTotal / D);
    }
    if (cmp < 0 || cmp === 0) {
      for (const e of t.entries) {
        if (e.type !== 'expense' || e.amount === null || e.fixed || e.scheduled) continue;
        add(spendDay, monthOf(e.date) === m ? e.date : dayInMonth(m, 1), e.amount);
      }
    }
    if (cmp === 0) {
      const p = projectMonth(ledger, m);
      for (let i = p.d + 1; i <= D; i++) add(spendDay, dayInMonth(m, i), p.rate);
    } else if (cmp > 0) {
      for (let i = 1; i <= D; i++) add(spendDay, dayInMonth(m, i), hist.avg / D);
    }
  }
  return weeksOfYear(year).map((w, i) => {
    let spent = 0, income = 0, actual = 0;
    for (const day of w.days) {
      const v = spendDay.get(day) ?? 0;
      spent += v; income += incomeDay.get(day) ?? 0;
      if (day <= today) actual += v; // days still to come are projection
    }
    const kind: PeriodKind = w.end <= today ? 'actual' : w.start <= today ? 'partial' : 'projected';
    return { label: w.start, title: `Week ${i + 1} · ${dayShort(w.start)} – ${dayShort(w.end)}`, spent: Math.round(spent), actual: Math.round(actual), income: Math.round(income), kind };
  });
}

export interface YearSplit { spent: number; income: number; projectedSpent: number; projectedIncome: number; }

export function yearSplit(ledger: Ledger, year: number): YearSplit {
  let spent = 0, income = 0;
  for (const m of monthsOfYear(year)) {
    if (compareMonth(m, monthOf(ledger.today)) > 0) break;
    const t = ledger.monthTotals(m); spent += t.spent; income += t.income;
  }
  const periods = monthlyPeriods(ledger, year);
  return {
    spent, income,
    projectedSpent: periods.reduce((s, p) => s + p.spent, 0),
    projectedIncome: periods.reduce((s, p) => s + p.income, 0),
  };
}

export { addDays };
