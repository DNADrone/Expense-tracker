// Phase 2 gate: totals and projections match a hand-worked example month (March 2027, today = 18 March).
//
// Hand calculation (pounds):
//   Known spending K = rent 800 (recurring) + insurance 120 (marked fixed)        = 920
//   Variable so far V = groceries 150 + eating out 60                            = 210
//   History V̄3 = average of February 330 and January 260 (no data before 2027)  = 295
//   r = (18/31)(210/18) + (13/31)(295/30.4) = 6.774194 + 4.069398                = 10.843592 a day
//   Month-end = 920 + 210 + 13 × 10.843592                                      = 1,270.97
//   Year-end = Jan 1,060 + Feb 1,130 + Mar 1,270.97 + 9 × (800 + 295)           = 13,315.97
//
// Budget for March = what's set (groceries 300 + eating out 100) + recurring rent 800 (added automatically) = 1,200
//   Spent so far 1,130 = 94% (close) · month-end 1,270.97 → over · year 13,315.97 against 12 × 1,200 = 14,400 → under
import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger } from '../dist/js/core/model.js';
import { projectMonth, projectYear, statusFor } from '../dist/js/core/projections.js';
import { monthWarnings, crossingMessage } from '../dist/js/core/warnings.js';
import { savingsAtStart, savingsEffect } from '../dist/js/core/savings.js';
import { weeklyPeriods, monthlyPeriods, monthLine } from '../dist/js/core/chartdata.js';
import { exampleYear, txn } from './helpers.mjs';

const ledger = (doc = exampleYear(), today = '2027-03-18') => new Ledger([doc], today);

test('GATE: March totals match the hand-worked figures', () => {
  const t = ledger().monthTotals('2027-03');
  assert.equal(t.spent, 113000, 'spent so far £1,130.00');
  assert.equal(t.knownSpent, 92000);
  assert.equal(t.variableSpent, 21000);
  assert.equal(t.income, 0, 'salary on the 28th has not arrived yet');
  assert.equal(t.scheduledIncome, 200000);
  const jan = ledger().monthTotals('2027-01');
  assert.equal(jan.spent, 106000); assert.equal(jan.income, 200000);
});

test('GATE: month-end projection matches the hand calculation', () => {
  const p = projectMonth(ledger(), '2027-03');
  assert.equal(p.available, true);
  assert.equal(p.known, 92000);
  assert.equal(p.history.avg, 29500);
  assert.ok(Math.abs(p.rate - 1084.3592) < 0.01, `rate ${p.rate}`);
  assert.equal(p.monthEnd, 127097);
  assert.equal(p.budget, 120000, '£400 set + £800 rent added automatically');
  assert.equal(p.status, 'over', '£1,270.97 is over the £1,200 budget');
});

test('GATE: year-end projection matches the hand calculation', () => {
  const y = projectYear(ledger(), 2027);
  assert.equal(y.yearEnd, 1331597);
  assert.equal(y.budget, 1440000);
  assert.equal(y.status, 'under');
  assert.ok(y.low <= y.yearEnd && y.yearEnd <= y.high);
});

test('projections stay hidden for the first 7 days', () => {
  const doc = exampleYear(); doc.recurring = []; doc.transactions = [txn('n', '2027-01-02', 'cat_groceries', 100)];
  assert.equal(projectMonth(new Ledger([doc], '2027-01-05'), '2027-01').available, false);
  assert.equal(projectMonth(new Ledger([doc], '2027-01-09'), '2027-01').available, true);
});

test('status thresholds: under, within 5%, over', () => {
  assert.equal(statusFor(9400, 10000), 'under');
  assert.equal(statusFor(9600, 10000), 'within5');
  assert.equal(statusFor(10001, 10000), 'over');
});

test('warnings: close to monthly budget and an early warning from the projection', () => {
  const w = monthWarnings(ledger(), '2027-03', { warnAt: 80, warnEarly: true });
  const kinds = w.map((x) => x.kind);
  assert.ok(kinds.includes('closeBudget'), 'spent 94% of £1,200');
  assert.ok(kinds.includes('earlyBudget'), 'projected £1,270.97 > £1,200');
  assert.ok(!kinds.includes('overIncome'));
});

test('spending above income triggers the red warning and the savings effect', () => {
  const doc = exampleYear();
  doc.transactions.push(txn('big', '2027-03-15', 'cat_eating_out', 140000));
  const l = ledger(doc);
  const w = monthWarnings(l, '2027-03', { warnAt: 80, warnEarly: true });
  assert.equal(w[0].kind, 'overIncome');
  const s = savingsEffect(l, '2027-03');
  // Savings at 1 March: 5,000 + (2,000 − 1,060) + (2,000 − 1,130) = 6,810
  assert.equal(s.start, 681000);
  assert.equal(s.taken, 253000 - 200000);
  assert.equal(s.now, 681000 - 53000);
  assert.equal(savingsAtStart(l, '2027-03'), 681000);
});

test('recurring payments are added to the budget automatically, with no budget of their own', () => {
  const l = ledger();
  assert.equal(l.totalBudget(2027), 40000, 'what you set: groceries + eating out');
  assert.equal(l.monthTotals('2027-03').recurringTotal, 80000);
  assert.equal(l.monthBudget('2027-03'), 120000, 'set + rent');
  assert.equal(l.monthTotals('2027-03').spent, 113000, 'all spending counts, rent included');
  // Rent never gets a category warning: it has no budget, and a recurring payment isn't one-off spending.
  const w = monthWarnings(l, '2027-03', { warnAt: 80, warnEarly: false });
  assert.ok(!w.some((x) => x.categoryId === 'cat_rent'));
  // With no budgets switched on there is no budget at all (recurring payments alone don't make one).
  const doc = exampleYear();
  doc.categories = doc.categories.map((c) => ({ ...c, monthlyBudget: null }));
  assert.equal(new Ledger([doc], '2027-03-18').monthBudget('2027-03'), 0);
});

test('a save that crosses a level gives a short message', () => {
  const before = ledger();
  const doc = exampleYear(); doc.transactions.push(txn('x', '2027-03-17', 'cat_eating_out', 5200));
  const msg = crossingMessage(before, ledger(doc), '2027-03', 'cat_eating_out', 80);
  assert.equal(msg, 'This takes Eating out £12.00 over budget');
});

test('pay counted in the next month moves income, not the date', () => {
  const doc = exampleYear();
  doc.recurring = doc.recurring.filter((r) => r.id !== 'rec_salary');
  doc.transactions.push(txn('pay', '2027-02-27', 'cat_salary', 245000, { countsIn: '2027-03' }));
  const l = ledger(doc);
  assert.equal(l.monthTotals('2027-03').income, 245000);
  assert.equal(l.monthTotals('2027-02').income, 0);
  assert.ok(l.entriesPaidIn('2027-02').some((e) => e.id === 'pay'), 'listed under its real date');
});

test('weekly view spreads income and fixed costs over the month; totals match the monthly view for past months', () => {
  const l = ledger();
  const weeks = weeklyPeriods(l, 2027);
  assert.equal(weeks.length, 53);
  const months0 = monthlyPeriods(l, 2027);
  const sum = (xs, k) => xs.reduce((s, x) => s + x[k], 0);
  assert.ok(Math.abs(sum(weeks, 'spent') - sum(months0, 'spent')) <= 60, 'weekly and monthly spending add up to the same year');
  assert.ok(Math.abs(sum(weeks, 'income') - sum(months0, 'income')) <= 60, 'weekly and monthly income add up to the same year');
  const jan4 = weeks.find((w) => w.label === '2027-01-04');
  assert.equal(jan4.income, Math.round(200000 * 7 / 31), 'salary spread evenly over January');
  const months = monthlyPeriods(l, 2027);
  assert.equal(months[0].spent, 106000); assert.equal(months[0].kind, 'actual');
  assert.equal(months[2].kind, 'partial');
  const line = monthLine(l, '2027-03');
  assert.equal(line.cumulative.length, 18);
  assert.equal(line.cumulative[17], 113000);
  assert.equal(line.projectedEnd, 127097);
});
