// Day-by-day figures behind the playful dashboard: calendar days, today's pace, streaks and stamps.
//
// Hand-worked on the example year (today 18 March 2027):
//   Budget = £400 set + £800 rent = £1,200; rent is recurring on the 1st, so the flexible part is £400.
//   On pace by day d = £800 + £400 × d / 31.  By the 18th: £800 + £232.26 = £1,032.26
//   Spent by the 18th: rent £800 + groceries £150 + eating out £60 + insurance £120 = £1,130
//   Ahead of pace by £97.74; the tick sits at 1,032.26 / 1,200 = 86%.
//   Streak today: 0 (the 18th is over pace).
//   Best streak: 21–31 Jan (11 days) + 1–6 Feb (6 days) = 17 days, ending 6 Feb.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger } from '../dist/js/core/model.js';
import { monthDays, paceFor, underPaceStreak, bestStreak } from '../dist/js/core/daily.js';
import { stamps } from '../dist/js/core/stamps.js';
import { exampleYear } from './helpers.mjs';

const ledger = () => new Ledger([exampleYear()], '2027-03-18');

test('calendar days: spending, rent and payday markers, future days', () => {
  const md = monthDays(ledger(), '2027-03');
  assert.equal(md.D, 31);
  assert.equal(md.upTo, 18);
  assert.equal(md.days[0].spent, 80000);
  assert.equal(md.days[0].recurring, true);
  assert.equal(md.days[4].spent, 15000);
  assert.equal(md.days[27].payday, true, 'salary on the 28th');
  assert.equal(md.days[27].spent, 0);
  assert.equal(md.days[18].future, true);
  assert.equal(md.cumulative[18], 113000);
  assert.deepEqual(md.days[11].top, [{ description: md.days[11].top[0].description, amount: 12000 }]);
});

test("GATE: today's pace matches the hand-worked figures", () => {
  const p = paceFor(ledger(), '2027-03');
  assert.equal(p.budget, 120000);
  assert.equal(p.spent, 113000);
  assert.equal(p.expected, 103226);
  assert.equal(p.ahead, 9774);
  assert.ok(Math.abs(p.fraction - 0.8602) < 0.001);
});

test('streaks: today and best ever', () => {
  const l = ledger();
  assert.deepEqual(underPaceStreak(l), { days: 0, brokeOn: '2027-03-18' });
  assert.deepEqual(bestStreak(l), { days: 17, endedOn: '2027-02-06' });
  // On 25 Jan the run 21–25 Jan is 5 days.
  assert.equal(underPaceStreak(new Ledger([exampleYear()], '2027-01-25')).days, 5);
});

test('stamps come from the real figures', () => {
  const money = (m) => '£' + Math.round(m / 100).toLocaleString('en-GB');
  const s = Object.fromEntries(stamps(ledger(), money).map((x) => [x.id, x]));
  assert.equal(s.under.earned, true);
  assert.equal(s.under.sub, 'Jan 2027');
  assert.equal(s.save1k.earned, false);
  assert.equal(s.save1k.sub, 'Best £940');
  assert.equal(s.streak.earned, true, 'best streak 17 days');
  assert.equal(s.streak.sub, 'Feb 2027');
  assert.equal(s.save10k.earned, false);
  assert.equal(s.save10k.sub, '£680 so far', 'Jan £940 + Feb £870 − March so far £1,130');
  assert.equal(s.year.earned, false);
});
