// Milestone stamps for All Time, worked out from the real figures.

import { addMonths, compareMonth, INCEPTION_MONTH, monthOf, monthShortYear, yearOf } from './dates.js';
import type { Ledger } from './model.js';
import { bestStreak } from './daily.js';

export type StampIcon = 'check' | 'coin' | 'flame' | 'goal' | 'piggy' | 'calendar';

export interface Stamp {
  id: string;
  title: string;
  /** When it was earned, or how close you are. */
  sub: string;
  big?: string;
  earned: boolean;
  icon: StampIcon;
}

/** money: formats minor units as a whole amount in the primary currency (e.g. £1,000). */
export function stamps(ledger: Ledger, money: (minor: number) => string): Stamp[] {
  const today = ledger.today;
  const last = monthOf(today);
  const past: string[] = [];
  for (let m = INCEPTION_MONTH; compareMonth(m, last) < 0; m = addMonths(m, 1)) if (ledger.doc(yearOf(m))) past.push(m);

  let firstUnder: string | null = null, first1k: string | null = null, bestMonth = 0, goalMet = 0, totalSaved = 0;
  for (const m of past) {
    const t = ledger.monthTotals(m);
    const budget = ledger.monthBudget(m);
    const saved = t.income - t.spent;
    totalSaved += saved;
    if (!firstUnder && budget > 0 && t.spent <= budget) firstUnder = m;
    if (!first1k && saved >= 100000) first1k = m;
    bestMonth = Math.max(bestMonth, saved);
    const goal = ledger.doc(yearOf(m))?.savingsGoal;
    if (goal && saved >= goal) goalMet++;
  }
  const cur = ledger.monthTotals(last);
  totalSaved += cur.income - cur.spent;
  const streak = bestStreak(ledger, today);
  const yearDone = compareMonth(last, '2028-01') >= 0;

  return [
    { id: 'under', icon: 'check', title: 'First month under budget', earned: !!firstUnder, sub: firstUnder ? monthShortYear(firstUnder) : 'Not yet' },
    { id: 'save1k', icon: 'coin', title: `${money(100000)} saved in one month`, earned: !!first1k, sub: first1k ? monthShortYear(first1k) : `Best ${money(Math.max(0, bestMonth))}` },
    { id: 'streak', icon: 'flame', title: '14-day streak', earned: streak.days >= 14, sub: streak.days >= 14 && streak.endedOn ? monthShortYear(monthOf(streak.endedOn)) : `Best ${streak.days} day${streak.days === 1 ? '' : 's'}` },
    { id: 'goal', icon: 'goal', title: 'savings goal met', big: `×${goalMet}`, earned: goalMet > 0, sub: goalMet > 0 ? 'so far' : 'Set a goal in Budget' },
    { id: 'save10k', icon: 'piggy', title: `${money(1000000)} saved`, earned: totalSaved >= 1000000, sub: totalSaved >= 1000000 ? 'All Time' : `${money(Math.max(0, totalSaved))} so far` },
    { id: 'year', icon: 'calendar', title: 'A whole year tracked', earned: yearDone, sub: yearDone ? '2027' : 'on 31 Dec' },
  ];
}
