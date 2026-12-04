// Phase 0 gate: edits made offline on two devices both survive the merge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeYearFiles, sameContent } from '../dist/js/core/merge.js';
import { newYearFile, parseYearFileText, serialiseYearFile, upgradeYearFile, validateYearFile, ValidationError } from '../dist/js/core/schema.js';
import { MemoryKV } from '../dist/js/data/kv.js';
import { Repo } from '../dist/js/data/repo.js';
import { addTransaction, deleteTransaction, updateTransaction, ensureYear } from '../dist/js/data/actions.js';
import { MemoryDrive } from '../dist/js/sync/drive.js';
import { SyncEngine } from '../dist/js/sync/engine.js';
import { T0, txn } from './helpers.mjs';

const base = () => { const d = newYearFile(2027, 'GBP', T0); d.transactions = [txn('a', '2027-03-01', 'cat_groceries', 1000)]; return d; };

test('merge keeps entries added on both sides', () => {
  const a = base(); a.transactions.push(txn('b', '2027-03-02', 'cat_groceries', 200, { updatedAt: '2027-03-02T10:00:00Z' }));
  const b = base(); b.transactions.push(txn('c', '2027-03-03', 'cat_transport', 300, { updatedAt: '2027-03-03T10:00:00Z' }));
  const m = mergeYearFiles(a, b);
  assert.deepEqual(m.transactions.map((t) => t.id).sort(), ['a', 'b', 'c']);
});

test('the later edit wins, and a delete is a change like any other', () => {
  const a = base(); a.transactions[0] = { ...a.transactions[0], amount: 1500, updatedAt: '2027-03-05T09:00:00Z' };
  const b = base(); b.transactions[0] = { ...b.transactions[0], amount: 1700, updatedAt: '2027-03-05T10:00:00Z' };
  assert.equal(mergeYearFiles(a, b).transactions[0].amount, 1700);
  assert.equal(mergeYearFiles(b, a).transactions[0].amount, 1700);
  const c = base(); c.transactions[0] = { ...c.transactions[0], deleted: true, updatedAt: '2027-03-06T00:00:00Z' };
  assert.equal(mergeYearFiles(a, c).transactions[0].deleted, true);
  assert.equal(mergeYearFiles(c, a).transactions[0].deleted, true);
});

test('merge gives the same result whichever copy is local', () => {
  const a = base(); a.transactions.push(txn('x', '2027-03-09', 'cat_other', 1, { updatedAt: '2027-03-09T00:00:00Z' }));
  a.transactions[0] = { ...a.transactions[0], amount: 5, updatedAt: '2027-03-09T00:00:00Z' };
  const b = base(); b.transactions[0] = { ...b.transactions[0], amount: 6, updatedAt: '2027-03-09T00:00:00Z' };
  assert.ok(sameContent(mergeYearFiles(a, b), mergeYearFiles(b, a)));
});

test('a damaged file is rejected with a clear message', () => {
  assert.throws(() => parseYearFileText('{"schemaVersion":1,"year":2027,"currency":"GBP","categories":[],"recurring":[],"transactions":[{"id":"z"}]}'), ValidationError);
  assert.throws(() => parseYearFileText('not json'), /not valid JSON/);
});

test('unknown fields written by a newer app are kept through a load and save', () => {
  const d = base(); d.futureField = { pots: [1, 2] }; d.transactions[0].tags = ['work'];
  const again = parseYearFileText(serialiseYearFile(d)).doc;
  assert.deepEqual(again.futureField, { pots: [1, 2] });
  assert.deepEqual(again.transactions[0].tags, ['work']);
});

test('older files are upgraded one step at a time; newer files open read-only', () => {
  const v0 = { ...base(), schemaVersion: 0 };
  const steps = { 0: (doc) => ({ ...doc, upgradedBy: 'step0' }) };
  const r = upgradeYearFile(v0, steps, 1);
  assert.equal(r.upgraded, true); assert.equal(r.fromVersion, 0); assert.equal(r.doc.upgradedBy, 'step0');
  const newer = upgradeYearFile({ ...base(), schemaVersion: 9 }, {}, 1);
  assert.equal(newer.readOnly, true);
});

async function device(drive, today = '2027-03-18') {
  const repo = new Repo(new MemoryKV());
  await repo.load();
  const engine = new SyncEngine(repo, drive, { delayMs: 0, today: () => today });
  return { repo, engine };
}

test('GATE: entries made offline on two devices both survive', async () => {
  const drive = new MemoryDrive();
  const phone = await device(drive);
  await ensureYear(phone.repo, 2027);
  await phone.engine.syncNow();
  const laptop = await device(drive);
  await laptop.engine.syncNow();
  assert.ok(laptop.repo.docs.has(2027), 'laptop downloaded the year');

  drive.offline = true;
  const cat = phone.repo.docs.get(2027).categories.find((c) => c.name === 'Groceries').id;
  const p1 = await addTransaction(phone.repo, { date: '2027-03-10', description: 'Tesco', categoryId: cat, amount: 1805, paymentMethod: 'Card', fixed: false });
  const l1 = await addTransaction(laptop.repo, { date: '2027-03-11', description: 'Lidl', categoryId: cat, amount: 2210, paymentMethod: 'Card', fixed: false });
  await phone.engine.syncNow();
  assert.equal(phone.engine.status.state, 'offline');
  assert.equal(phone.repo.pendingCount(), 1, 'the phone still has one year waiting');

  drive.offline = false;
  await phone.engine.syncNow();
  await laptop.engine.syncNow(); // hits 412, merges, saves
  await phone.engine.syncNow();
  for (const d of [phone, laptop]) {
    const ids = d.repo.docs.get(2027).transactions.filter((t) => !t.deleted).map((t) => t.id).sort();
    assert.deepEqual(ids, [p1.id, l1.id].sort());
    assert.equal(d.repo.pendingCount(), 0);
  }
  const onDrive = parseYearFileText(drive.files.get('expenses-2027.json').text).doc;
  assert.equal(onDrive.transactions.filter((t) => !t.deleted).length, 2);
});

test('an edit on one device and a delete on the other: the later change wins everywhere', async () => {
  const drive = new MemoryDrive();
  const a = await device(drive); await ensureYear(a.repo, 2027);
  const cat = a.repo.docs.get(2027).categories[0].id;
  const t = await addTransaction(a.repo, { date: '2027-03-10', description: 'Gas', categoryId: cat, amount: 5000, paymentMethod: 'Card', fixed: false });
  await a.engine.syncNow();
  const b = await device(drive); await b.engine.syncNow();
  drive.offline = true;
  a.repo.now = () => '2027-03-12T10:00:00.000Z';
  b.repo.now = () => '2027-03-12T11:00:00.000Z';
  await updateTransaction(a.repo, t.id, { date: '2027-03-10', description: 'Gas bill', categoryId: cat, amount: 5500, paymentMethod: 'Card', fixed: false });
  await deleteTransaction(b.repo, t.id);
  drive.offline = false;
  await a.engine.syncNow(); await b.engine.syncNow(); await a.engine.syncNow();
  for (const d of [a, b]) assert.equal(d.repo.docs.get(2027).transactions.find((x) => x.id === t.id).deleted, true);
});

test('a file upgraded to a new format is backed up before its first save', async () => {
  const drive = new MemoryDrive();
  const d = base();
  // Simulate an old file on OneDrive by writing it with a lower schemaVersion and teaching the app the step.
  const schema = await import('../dist/js/core/schema.js');
  schema.MIGRATIONS[0] = (doc) => doc;
  await drive.write('expenses-2027.json', JSON.stringify({ ...d, schemaVersion: 0 }));
  const dev = await device(drive);
  await dev.engine.syncNow();
  delete schema.MIGRATIONS[0];
  assert.ok(drive.files.has('backups/expenses-2027.v0.json'), 'original kept in backups');
  assert.equal(JSON.parse(drive.files.get('expenses-2027.json').text).schemaVersion, 1);
});

test('validateYearFile fills defaults', () => {
  const d = validateYearFile({ schemaVersion: 1, year: 2027, currency: 'GBP', categories: [], recurring: [], transactions: [] });
  assert.equal(d.savingsGoal, null);
  assert.equal(d.settingsUpdatedAt, '1970-01-01T00:00:00.000Z');
});

test('preferences: warning and visitor settings get safe defaults', async () => {
  const { validatePrefs } = await import('../dist/js/core/schema.js');
  const p = validatePrefs({});
  assert.equal(p.lowWarn, true); assert.equal(p.lowWarnPct, 10); assert.equal(p.visitorFreq, 'sometimes');
  const q = validatePrefs({ lowWarn: false, lowWarnPct: 33, visitorFreq: 'constantly' });
  assert.equal(q.lowWarn, false); assert.equal(q.lowWarnPct, 10); assert.equal(q.visitorFreq, 'sometimes');
  assert.equal(validatePrefs({ visitorFreq: 'lots' }).visitorFreq, 'lots');
});
