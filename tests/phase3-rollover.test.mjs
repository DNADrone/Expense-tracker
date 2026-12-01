// Phase 3 gate: rollover run twice on test data creates exactly one new file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNextYear, purgeOldDeletes } from '../dist/js/core/rollover.js';
import { Ledger } from '../dist/js/core/model.js';
import { MemoryKV } from '../dist/js/data/kv.js';
import { Repo } from '../dist/js/data/repo.js';
import { addRecurring, ensureYear, overrideRecurringMonth, splitRecurringFrom, updateRecurring } from '../dist/js/data/actions.js';
import { MemoryDrive } from '../dist/js/sync/drive.js';
import { SyncEngine } from '../dist/js/sync/engine.js';
import { parseYearFileText } from '../dist/js/core/schema.js';
import { exampleYear, rec } from './helpers.mjs';

test('next year carries categories, budgets and active recurring payments, not ended ones', () => {
  const doc = exampleYear();
  doc.recurring.push(rec('rec_gym', 'cat_rent', 6000, '2027-01', { endMonth: '2027-08' }));
  doc.recurring.push(rec('rec_loan', 'cat_rent', 41000, '2028-03'));
  doc.categories.push({ ...doc.categories[0], id: 'cat_old', name: 'Old', archived: true });
  const next = buildNextYear(doc, '2027-12-01T00:00:00Z');
  assert.equal(next.year, 2028);
  assert.deepEqual(next.recurring.map((r) => r.id).sort(), ['rec_loan', 'rec_rent', 'rec_salary']);
  assert.ok(!next.categories.some((c) => c.id === 'cat_old'));
  assert.equal(next.categories.find((c) => c.id === 'cat_groceries').monthlyBudget, 30000);
  assert.equal(next.categories.find((c) => c.id === 'cat_rent').monthlyBudget, null);
  assert.equal(next.transactions.length, 0);
});

test('the home loan from March 2028 adds nothing to 2027 and 10 months to 2028', () => {
  const doc = exampleYear(); doc.recurring.push(rec('rec_loan', 'cat_rent', 41000, '2028-03'));
  const next = buildNextYear(doc, '2027-12-01T00:00:00Z');
  const l = new Ledger([doc, next], '2027-12-02');
  const loan = (m) => l.entriesForMonth(m).filter((e) => e.recurringId === 'rec_loan').length;
  assert.equal(l.yearMonths(2027).reduce((s, m) => s + loan(m), 0), 0);
  assert.equal(l.yearMonths(2028).reduce((s, m) => s + loan(m), 0), 10);
});

test('old tombstones are purged', () => {
  const doc = exampleYear();
  doc.transactions.push({ ...doc.transactions[0], id: 'gone', deleted: true, updatedAt: '2026-01-01T00:00:00Z' });
  assert.ok(!purgeOldDeletes(doc, '2027-12-01T00:00:00Z').transactions.some((t) => t.id === 'gone'));
});

test('GATE: rollover run twice, and on two devices, creates exactly one new file', async () => {
  const drive = new MemoryDrive();
  const mk = async () => { const repo = new Repo(new MemoryKV()); await repo.load(); return { repo, engine: new SyncEngine(repo, drive, { delayMs: 0, today: () => '2027-12-03' }) }; };
  const a = await mk();
  await a.repo.putYear(exampleYear(), { dirty: true });
  await a.engine.syncNow();
  const b = await mk();
  await b.engine.syncNow();
  await a.engine.syncNow();
  await b.engine.syncNow();
  const files = [...drive.files.keys()].filter((k) => /^expenses-\d{4}\.json$/.test(k)).sort();
  assert.deepEqual(files, ['expenses-2027.json', 'expenses-2028.json']);
  const y2028 = parseYearFileText(drive.files.get('expenses-2028.json').text).doc;
  assert.deepEqual(y2028.recurring.map((r) => r.id).sort(), ['rec_rent', 'rec_salary']);
  assert.ok(a.repo.docs.has(2028) && b.repo.docs.has(2028));
  // Running it again changes nothing.
  const writes = drive.writes;
  assert.equal(await a.engine.rollover(), null);
  assert.equal(drive.writes, writes);
});

test('ending a recurring payment, "just this month" and "this and later months"', async () => {
  const repo = new Repo(new MemoryKV()); await repo.load();
  await repo.putYear(exampleYear(), {});
  await updateRecurring(repo, 'rec_rent', 2027, { endMonth: '2027-08' });
  let l = new Ledger(repo.docs, '2027-03-18');
  assert.equal(l.entriesForMonth('2027-08').filter((e) => e.recurringId === 'rec_rent').length, 1);
  assert.equal(l.entriesForMonth('2027-09').filter((e) => e.recurringId === 'rec_rent').length, 0);
  await overrideRecurringMonth(repo, 'rec_rent', '2027-04', { amount: 85000 });
  l = new Ledger(repo.docs, '2027-03-18');
  assert.equal(l.entriesForMonth('2027-04').find((e) => e.recurringId === 'rec_rent').amount, 85000);
  assert.equal(l.entriesForMonth('2027-05').find((e) => e.recurringId === 'rec_rent').amount, 80000);
  await splitRecurringFrom(repo, 'rec_salary', '2027-06', { amount: 210000 });
  l = new Ledger(repo.docs, '2027-03-18');
  const sal = (m) => l.entriesForMonth(m).filter((e) => e.type === 'income').map((e) => e.amount);
  assert.deepEqual(sal('2027-05'), [200000]);
  assert.deepEqual(sal('2027-06'), [210000]);
});

test('a recurring payment added in 2027 is kept in later years already open', async () => {
  const repo = new Repo(new MemoryKV()); await repo.load();
  await repo.putYear(exampleYear(), {});
  await ensureYear(repo, 2028);
  await addRecurring(repo, { description: 'Phone', categoryId: 'cat_rent', amount: 1000, currency: null, startMonth: '2027-05', endMonth: null, dayOfMonth: 3, paymentMethod: 'Card', countsNextMonth: false }, 2027);
  assert.ok(repo.docs.get(2028).recurring.some((r) => r.description === 'Phone'));
});
