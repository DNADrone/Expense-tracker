// All Time: every yearly file combined into one view, from the inception date (1 January 2027).

import { compareMonth, INCEPTION_MONTH, monthOf, monthsOfYear } from './dates.js';
import type { Ledger } from './model.js';
import { runningSavings } from './savings.js';

export interface YearSummary {
  year: number;
  income: number;
  spent: number;
  saved: number;
  months: number;
  avgMonthlySpend: number;
  /** Change in spending from the year before, as a fraction (0.06 = +6%). */
  spendChange: number | null;
  currency: string;
  complete: boolean;
}

export interface CategoryAcross { key: string; name: string; perYear: Record<number, number>; total: number; }

export interface AllTimeSummary {
  years: YearSummary[];
  total: { income: number; spent: number; saved: number; months: number; avgMonthlySpend: number };
  categories: CategoryAcross[];
  savings: { month: string; balance: number; change: number }[];
}

export function allTimeSummary(ledger: Ledger): AllTimeSummary {
  const todayMonth = monthOf(ledger.today);
  const years: YearSummary[] = [];
  const cats = new Map<string, CategoryAcross>();
  for (const y of ledger.years) {
    let income = 0, spent = 0, months = 0;
    for (const m of monthsOfYear(y)) {
      if (compareMonth(m, INCEPTION_MONTH) < 0 || compareMonth(m, todayMonth) > 0) continue;
      const t = ledger.monthTotals(m);
      income += t.income; spent += t.spent; months++;
      for (const c of ledger.byCategory(m)) {
        if (c.type !== 'expense') continue;
        // Match categories across years by id, then by name.
        const key = cats.has(c.categoryId) ? c.categoryId : ([...cats.values()].find((x) => x.name.toLowerCase() === c.name.toLowerCase())?.key ?? c.categoryId);
        const entry = cats.get(key) ?? { key, name: c.name, perYear: {}, total: 0 };
        entry.perYear[y] = (entry.perYear[y] ?? 0) + c.amount; entry.total += c.amount; entry.name = c.name;
        cats.set(key, entry);
      }
    }
    if (!months) continue;
    const prev = years[years.length - 1];
    years.push({
      year: y, income, spent, saved: income - spent, months, avgMonthlySpend: Math.round(spent / months),
      spendChange: prev && prev.spent ? (spent / months - prev.spent / prev.months) / (prev.spent / prev.months) : null,
      currency: ledger.currencyFor(y), complete: months === 12,
    });
  }
  const income = years.reduce((s, y) => s + y.income, 0);
  const spent = years.reduce((s, y) => s + y.spent, 0);
  const months = years.reduce((s, y) => s + y.months, 0);
  return {
    years,
    total: { income, spent, saved: income - spent, months, avgMonthlySpend: months ? Math.round(spent / months) : 0 },
    categories: [...cats.values()].sort((a, b) => b.total - a.total),
    savings: compareMonth(todayMonth, INCEPTION_MONTH) >= 0 ? runningSavings(ledger, todayMonth) : [],
  };
}
