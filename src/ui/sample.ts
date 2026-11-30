// Sample data so the app can be explored before real entries exist. Clearly named, and removable from Settings.

import { addMonths, compareMonth, dayInMonth, daysInMonth, monthOf, yearOf } from '../core/dates.js';
import { newYearFile, type Category, type Recurring, type Transaction } from '../core/schema.js';
import type { Repo } from '../data/repo.js';

export const SAMPLE_TAG = 'sample';

/** Loads the sample year. Returns the date to show the app as of (18 Mar 2027 when today is before 2027). */
export async function loadSampleData(repo: Repo, today: string): Promise<string> {
  const year = Math.max(2027, yearOf(today));
  const endMonth = compareMonth(monthOf(today), `${year}-01`) >= 0 ? monthOf(today) : `${year}-03`;
  const pretendToday = compareMonth(monthOf(today), `${year}-01`) >= 0 ? today : `${year}-03-18`;
  const at = new Date().toISOString();
  const doc = repo.docs.get(year) ?? newYearFile(year, 'GBP', at);
  const budgets: Record<string, number> = { Rent: 78500, Groceries: 25000, 'Eating out': 12000, Transport: 15000, 'Gym & fitness': 6000, Shopping: 10000, 'Phone & internet': 1000, Subscriptions: 1500, 'Family support': 25000, Other: 9000 };
  const categories: Category[] = doc.categories.map((c) => (budgets[c.name] !== undefined && !c.monthlyBudget ? { ...c, monthlyBudget: budgets[c.name], updatedAt: at } : c));
  const id = (name: string) => categories.find((c) => c.name === name)?.id ?? categories[0].id;
  const rec = (description: string, cat: string, amount: number, day: number, start = `${year}-01`, extra: Partial<Recurring> = {}): Recurring => ({
    id: `rec_sample_${description.toLowerCase().replace(/\W+/g, '_')}`, description, categoryId: id(cat), amount, currency: null, startMonth: start, endMonth: null, dayOfMonth: day,
    paymentMethod: 'Direct debit', countsNextMonth: false, overrides: {}, updatedAt: at, deleted: false, [SAMPLE_TAG]: true, ...extra,
  });
  const recurring = [
    rec('Rent', 'Rent', 78500, 1), rec('To Partho', 'Family support', 25000, 1), rec('Gym', 'Gym & fitness', 6000, 2),
    rec('Phone', 'Phone & internet', 1000, 15), rec('Streaming', 'Subscriptions', 999, 20),
    rec('Salary', 'Salary', 245000, 28, `${year}-01`, { paymentMethod: 'Bank transfer' }),
    rec('Home loan', 'Home loan', 41000, 1, `${year + 1}-03`),
  ];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const shops: [string, string, number, number][] = [['Tesco', 'Groceries', 1200, 5200], ['Lidl', 'Groceries', 900, 3800], ['Pret', 'Eating out', 450, 1400], ['Dishoom', 'Eating out', 2800, 6200],
    ['TfL', 'Transport', 280, 1800], ['Uber', 'Transport', 900, 2400], ['Boots', 'Health', 400, 2200], ['Amazon', 'Shopping', 900, 4800], ['Cinema', 'Entertainment & games', 1100, 2600]];
  const transactions: Transaction[] = [];
  let n = 0;
  for (let m = `${year}-01`; compareMonth(m, endMonth) <= 0; m = addMonths(m, 1)) {
    const lastDay = m === monthOf(pretendToday) ? Number(pretendToday.slice(8, 10)) : daysInMonth(m);
    for (let day = 1; day <= lastDay; day++) {
      if (rnd() < 0.45) continue;
      const [shop, cat, lo, hi] = shops[Math.floor(rnd() * shops.length)];
      transactions.push({ id: `txn_sample_${++n}`, date: dayInMonth(m, day), countsIn: null, description: shop, categoryId: id(cat), amount: Math.round(lo + rnd() * (hi - lo)),
        paymentMethod: rnd() < 0.85 ? 'Card' : 'Cash', fixed: false, notes: '', original: null, updatedAt: at, deleted: false, [SAMPLE_TAG]: true });
    }
  }
  transactions.push({ id: 'txn_sample_insurance', date: dayInMonth(`${year}-02`, 12), countsIn: null, description: 'Car insurance', categoryId: id('Other'), amount: 32000, paymentMethod: 'Card', fixed: true, notes: '', original: null, updatedAt: at, deleted: false, [SAMPLE_TAG]: true });
  transactions.push({ id: 'txn_sample_pune', date: dayInMonth(`${year}-01`, 9), countsIn: null, description: 'Dinner in Pune', categoryId: id('Eating out'), amount: 1652, paymentMethod: 'Card', fixed: false, notes: '',
    original: { amount: 180000, currency: 'INR', rate: 0.009178, rateDate: `${year}-01-08`, source: 'Frankfurter' }, updatedAt: at, deleted: false, [SAMPLE_TAG]: true });
  await repo.putYear({ ...doc, openingSavings: doc.openingSavings ?? 500000, savingsGoal: doc.savingsGoal ?? 50000, settingsUpdatedAt: at, categories,
    recurring: [...doc.recurring.filter((r) => !r[SAMPLE_TAG]), ...recurring], transactions: [...doc.transactions.filter((t) => !t[SAMPLE_TAG]), ...transactions] }, { dirty: true, changedSinceBackup: true });
  return pretendToday;
}

export function hasSampleData(repo: Repo): boolean {
  for (const d of repo.docs.values()) if (d.transactions.some((t) => t[SAMPLE_TAG] && !t.deleted) || d.recurring.some((r) => r[SAMPLE_TAG] && !r.deleted)) return true;
  return false;
}

export async function removeSampleData(repo: Repo): Promise<void> {
  const at = new Date().toISOString();
  for (const [y, d] of repo.docs) {
    if (!d.transactions.some((t) => t[SAMPLE_TAG]) && !d.recurring.some((r) => r[SAMPLE_TAG])) continue;
    await repo.change(y, (doc) => ({
      ...doc,
      transactions: doc.transactions.map((t) => (t[SAMPLE_TAG] && !t.deleted ? { ...t, deleted: true, updatedAt: at } : t)),
      recurring: doc.recurring.map((r) => (r[SAMPLE_TAG] && !r.deleted ? { ...r, deleted: true, updatedAt: at } : r)),
    }));
  }
}
