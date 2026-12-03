// Day-by-day view of a month: spending per day (for the calendar), the "today's pace" line for the budget
// gauge, and the under-pace streak.
//
// Pace: by day d you'd be "on pace" if you had spent the recurring payments already due plus an even share of the
// rest of the budget: expected(d) = recurring due by d + (budget − all recurring) × d / D. So rent on the 1st
// never makes the month look ahead of pace.

import { addDays, addMonths, compareMonth, daysInMonth, dayOfMonth, INCEPTION_MONTH, monthOf } from './dates.js';
import type { Ledger } from './model.js';

export interface DayInfo {
  day: number;
  /** Spending recorded on this day (recurring payments once paid). */
  spent: number;
  /** A recurring payment falls on this day (paid or still to come). */
  recurring: boolean;
  /** Income arrives on this day (received or expected). */
  payday: boolean;
  future: boolean;
  /** Biggest entries that day, for the tap-a-day detail. */
  top: { description: string; amount: number }[];
}

export interface MonthDays {
  month: string;
  D: number;
  /** Last day with real data: today in the current month, the last day in a past month, 0 for a future month. */
  upTo: number;
  days: DayInfo[];
  /** cumulative[d] = spent on days 1..d (cumulative[0] = 0). */
  cumulative: number[];
  budget: number;
  /** expected[d] = the on-pace amount by the end of day d. */
  expected: number[];
}

const cache = new WeakMap<Ledger, Map<string, MonthDays>>();

export function monthDays(ledger: Ledger, month: string): MonthDays {
  let per = cache.get(ledger);
  if (!per) { per = new Map(); cache.set(ledger, per); }
  const hit = per.get(month);
  if (hit) return hit;

  const D = daysInMonth(month);
  const upTo = ledger.isCurrent(month) ? dayOfMonth(ledger.today) : ledger.isPast(month) ? D : 0;
  const days: DayInfo[] = Array.from({ length: D }, (_, i) => ({ day: i + 1, spent: 0, recurring: false, payday: false, future: i + 1 > upTo, top: [] }));
  const recurringDue = new Array(D + 1).fill(0);
  let recurringTotal = 0;
  const byDay: { description: string; amount: number }[][] = Array.from({ length: D }, () => []);

  for (const e of ledger.entriesForMonth(month)) {
    // Entries paid in the month before but counted in this one sit on the 1st.
    const day = monthOf(e.date) === month ? Math.min(D, dayOfMonth(e.date)) : 1;
    const slot = days[day - 1];
    if (e.type === 'income') { slot.payday = true; continue; }
    if (e.source === 'rec') {
      slot.recurring = true;
      if (e.amount !== null) { recurringTotal += e.amount; recurringDue[day] += e.amount; }
    }
    if (e.scheduled || e.amount === null || e.needsRate) continue;
    slot.spent += e.amount;
    byDay[day - 1].push({ description: e.description || e.categoryName, amount: e.amount });
  }
  days.forEach((d, i) => { d.top = byDay[i].sort((a, b) => b.amount - a.amount).slice(0, 2); });

  const cumulative = [0];
  for (let d = 1; d <= D; d++) cumulative.push(cumulative[d - 1] + days[d - 1].spent);
  const budget = ledger.monthBudget(month);
  const flex = Math.max(0, budget - recurringTotal);
  const expected = [0];
  let due = 0;
  for (let d = 1; d <= D; d++) { due += recurringDue[d]; expected.push(Math.round(due + (flex * d) / D)); }

  const out = { month, D, upTo, days, cumulative, budget, expected };
  per.set(month, out);
  return out;
}

export interface Pace {
  budget: number;
  spent: number;
  /** On-pace amount by today. */
  expected: number;
  /** spent − expected: positive means ahead of pace (spending faster). */
  ahead: number;
  /** expected ÷ budget, for the tick on the gauge (0–1). */
  fraction: number;
  day: number;
  D: number;
}

export function paceFor(ledger: Ledger, month: string): Pace {
  const md = monthDays(ledger, month);
  const day = md.upTo;
  const spent = md.cumulative[day] ?? 0;
  const expected = md.expected[day] ?? 0;
  return { budget: md.budget, spent, expected, ahead: spent - expected, fraction: md.budget ? Math.min(1, expected / md.budget) : 0, day, D: md.D };
}

const dayOk = (md: MonthDays, d: number) => md.budget > 0 && md.cumulative[d] <= md.expected[d];
const monthHasData = (ledger: Ledger, month: string) => ledger.entriesForMonth(month).some((e) => e.source === 'txn');

export interface Streak {
  /** Days in a row, ending today, spent at or under pace. */
  days: number;
  /** The day the streak last broke, if that was within the last 60 days. */
  brokeOn: string | null;
}

export function underPaceStreak(ledger: Ledger, today: string = ledger.today): Streak {
  let date = today, days = 0;
  for (let i = 0; i < 400; i++) {
    const month = monthOf(date);
    if (compareMonth(month, INCEPTION_MONTH) < 0 || !ledger.doc(Number(month.slice(0, 4))) || !monthHasData(ledger, month)) return { days, brokeOn: null };
    const md = monthDays(ledger, month);
    if (!dayOk(md, dayOfMonth(date))) return { days, brokeOn: i < 60 ? date : null };
    days++;
    date = addDays(date, -1);
  }
  return { days, brokeOn: null };
}

/** The longest under-pace run ever, from January 2027 to today. */
export function bestStreak(ledger: Ledger, today: string = ledger.today): { days: number; endedOn: string | null } {
  let best = 0, run = 0, endedOn: string | null = null;
  let month = INCEPTION_MONTH;
  const last = monthOf(today);
  while (compareMonth(month, last) <= 0) {
    if (ledger.doc(Number(month.slice(0, 4))) && monthHasData(ledger, month)) {
      const md = monthDays(ledger, month);
      for (let d = 1; d <= md.upTo; d++) {
        if (dayOk(md, d)) { run++; if (run > best) { best = run; endedOn = `${month}-${String(d).padStart(2, '0')}`; } }
        else run = 0;
      }
    } else run = 0;
    month = addMonths(month, 1);
  }
  return { days: best, endedOn };
}
