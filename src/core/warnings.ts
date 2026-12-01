// Budget warnings: close to budget (amber), over budget (red), spending more than earned (red),
// and early warnings from the month-end projection (amber).

import { formatMoney } from './money.js';
import type { Ledger } from './model.js';
import { projectMonth } from './projections.js';
import { daysInMonth, yearOf } from './dates.js';

export type Severity = 'red' | 'amber';
export type WarningKind = 'overIncome' | 'overBudget' | 'closeBudget' | 'categoryOver' | 'categoryClose' | 'earlyIncome' | 'earlyBudget';

export interface Warning {
  key: string;
  kind: WarningKind;
  severity: Severity;
  /** Higher is more serious; used to choose the one shown in full. */
  rank: number;
  title: string;
  detail: string;
  short: string;
  categoryId?: string;
}

export type CategoryState = 'none' | 'ok' | 'close' | 'over' | 'paid';

export function categoryState(spent: number, budget: number | null, warnAt: number, fixedOnly = false): CategoryState {
  if (!budget) return 'none';
  if (fixedOnly && spent === budget) return 'paid';
  if (spent > budget) return 'over';
  if (spent >= (budget * warnAt) / 100) return 'close';
  return 'ok';
}

export interface WarningOptions { warnAt: number; warnEarly: boolean; }

export function monthWarnings(ledger: Ledger, month: string, opts: WarningOptions): Warning[] {
  const year = yearOf(month);
  const cur = ledger.currencyFor(year);
  const money = (v: number) => formatMoney(v, cur, { whole: Math.abs(v) >= 100000 });
  const totals = ledger.monthTotals(month);
  const out: Warning[] = [];
  const budget = ledger.monthBudget(month);
  const recurringNote = totals.recurringTotal ? `, including ${money(totals.recurringTotal)} of recurring payments` : '';
  const incomeBasis = Math.max(totals.scheduledIncome, totals.income);
  const past = ledger.isPast(month);
  const { d, D } = ledger.dayFraction(month);
  const daysLeft = Math.max(0, D - d);

  if (totals.spent > incomeBasis && (incomeBasis > 0 || past)) {
    const taken = totals.spent - incomeBasis;
    const expecting = !past && totals.scheduledIncome > totals.income;
    out.push({
      key: 'overIncome', kind: 'overIncome', severity: 'red', rank: 100,
      title: expecting ? "You've spent more than you'll earn this month" : "You've spent more than you earned",
      detail: expecting
        ? `${money(totals.spent)} spent against ${money(incomeBasis)} income expected (${money(totals.income)} received so far). ${money(taken)} will come out of your savings.`
        : `${money(totals.spent)} spent and ${money(incomeBasis)} earned${past ? '' : ' so far'}. ${money(taken)} has come out of your savings.`,
      short: 'Spending above income',
    });
  }
  const bs = totals.spent;
  if (budget > 0) {
    if (bs > budget) {
      out.push({
        key: 'overBudget', kind: 'overBudget', severity: 'red', rank: 90,
        title: `${money(bs - budget)} over your monthly budget`,
        detail: `${money(bs)} of ${money(budget)} (${Math.round((bs / budget) * 100)}%)${recurringNote}.`,
        short: 'over budget',
      });
    } else if (bs >= (budget * opts.warnAt) / 100) {
      out.push({
        key: 'closeBudget', kind: 'closeBudget', severity: 'amber', rank: 60,
        title: 'Close to your monthly budget',
        detail: `${money(bs)} of ${money(budget)} (${Math.round((bs / budget) * 100)}%)${past ? '' : ` with ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}.`,
        short: 'close to budget',
      });
    }
  }
  const spentByCat = new Map<string, { amount: number; allFixed: boolean }>();
  for (const e of totals.entries) {
    if (e.type !== 'expense' || e.amount === null || e.scheduled || e.source === 'rec') continue;
    const cur2 = spentByCat.get(e.categoryId) ?? { amount: 0, allFixed: true };
    cur2.amount += e.amount; cur2.allFixed = cur2.allFixed && e.fixed; spentByCat.set(e.categoryId, cur2);
  }
  for (const c of ledger.categoriesFor(year, { type: 'expense', includeArchived: true })) {
    const s = spentByCat.get(c.id);
    if (!s || !c.monthlyBudget) continue;
    const state = categoryState(s.amount, c.monthlyBudget, opts.warnAt, s.allFixed);
    if (state === 'over') {
      out.push({
        key: 'cat-over:' + c.id, kind: 'categoryOver', severity: 'red', rank: 80 + Math.min(9, (s.amount - c.monthlyBudget) / c.monthlyBudget),
        title: `${c.name} is over budget`, detail: `${money(s.amount)} of ${money(c.monthlyBudget)} (+${money(s.amount - c.monthlyBudget)}).`,
        short: `${c.name} over`, categoryId: c.id,
      });
    } else if (state === 'close') {
      out.push({
        key: 'cat-close:' + c.id, kind: 'categoryClose', severity: 'amber', rank: 50 + s.amount / c.monthlyBudget,
        title: `${c.name} is close to its budget`,
        detail: `${money(s.amount)} of ${money(c.monthlyBudget)} (${Math.round((s.amount / c.monthlyBudget) * 100)}%)${past ? '' : ` with ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}`,
        short: `${c.name} close`, categoryId: c.id,
      });
    }
  }
  if (opts.warnEarly && ledger.isCurrent(month)) {
    const p = projectMonth(ledger, month);
    if (p.available) {
      if (!out.some((w) => w.kind === 'overIncome') && incomeBasis > 0 && p.monthEnd > incomeBasis) {
        out.push({
          key: 'earlyIncome', kind: 'earlyIncome', severity: 'amber', rank: 70,
          title: 'On track to spend more than you earn',
          detail: `Projected ${money(p.monthEnd)} by ${daysInMonth(month)} ${monthShortName(month)}, against ${money(incomeBasis)} income.`,
          short: 'on track to pass income',
        });
      }
      if (budget > 0 && !out.some((w) => w.kind === 'overBudget') && p.monthEnd > budget) {
        out.push({
          key: 'earlyBudget', kind: 'earlyBudget', severity: 'amber', rank: 55,
          title: 'On track to go over budget',
          detail: `Projected ${money(p.monthEnd)} against a ${money(budget)} budget${recurringNote}.`,
          short: 'on track to go over',
        });
      }
    }
  }
  return out.sort((a, b) => b.rank - a.rank);
}

function monthShortName(month: string): string {
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month.slice(5, 7)) - 1];
}

/** The message shown straight after saving an entry that crosses a level for its category. */
export function crossingMessage(before: Ledger, after: Ledger, month: string, categoryId: string, warnAt: number): string | null {
  const year = yearOf(month);
  const c = after.categoriesFor(year, { includeArchived: true }).find((x) => x.id === categoryId);
  if (!c || c.type !== 'expense' || !c.monthlyBudget) return null;
  const spentIn = (l: Ledger) => l.budgetSpentByCategory(month).get(categoryId) ?? 0;
  const b = spentIn(before), a = spentIn(after);
  const sb = categoryState(b, c.monthlyBudget, warnAt), sa = categoryState(a, c.monthlyBudget, warnAt);
  const cur = after.currencyFor(year);
  if (sa === 'over' && sb !== 'over') return `This takes ${c.name} ${formatMoney(a - c.monthlyBudget, cur)} over budget`;
  if (sa === 'close' && sb === 'ok') return `${c.name} is now at ${Math.round((a / c.monthlyBudget) * 100)}% of its budget`;
  return null;
}
