// Phase 1 gate (automated stand-in for "a week of real use with no lost or duplicated entries").
//
// A phone and a laptop share one OneDrive. Over seven simulated days each makes entries, edits and
// deletes them, drops offline and comes back, and is closed and reopened (the working copy is
// reloaded from storage). The last change to an entry wins, as the plan specifies. At the end a
// third device installs fresh. Every copy, and the file on the drive, must hold exactly the entries
// a simple model of the week says it should: none lost, none duplicated, every amount right.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryKV } from '../dist/js/data/kv.js';
import { Repo } from '../dist/js/data/repo.js';
import { addTransaction, deleteTransaction, updateTransaction, ensureYear } from '../dist/js/data/actions.js';
import { MemoryDrive } from '../dist/js/sync/drive.js';
import { SyncEngine } from '../dist/js/sync/engine.js';
import { parseYearFileText, serialiseYearFile } from '../dist/js/core/schema.js';

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

async function open(name, kv, drive, clock) {
  const repo = new Repo(kv, clock);
  await repo.load();
  const engine = new SyncEngine(repo, drive, { delayMs: 0, today: () => '2027-03-18' });
  return { name, kv, repo, engine };
}

const live = (repo) => (repo.docs.get(2027)?.transactions ?? []).filter((t) => !t.deleted);

async function simulateWeek(seed, { race = false } = {}) {
  const rand = rng(seed);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  let tick = Date.UTC(2027, 2, 15, 7, 0, 0);
  const clock = () => new Date((tick += 61_000)).toISOString(); // every change is a little later than the one before
  const drive = new MemoryDrive();
  const devices = [await open('phone', new MemoryKV(), drive, clock), await open('laptop', new MemoryKV(), drive, clock)];
  await ensureYear(devices[0].repo, 2027);
  await devices[0].engine.syncNow();
  await devices[1].engine.syncNow();
  const cats = devices[0].repo.docs.get(2027).categories.filter((c) => c.type === 'expense').map((c) => c.id);

  /** What each entry should be at the end: the last change made to it, on whichever device. */
  const expected = new Map();
  let ops = 0;
  const stats = { conflicts: 0 };

  if (race) {
    // A third device saves to the file between another device's download and its upload, so that
    // upload is refused (412) and the engine has to pull, merge and try again.
    const write = drive.write.bind(drive);
    drive.write = async (path, text, opts = {}) => {
      if (opts.ifMatch && path === 'expenses-2027.json' && !drive.offline && rand() < 0.4) {
        const cur = await drive.read(path);
        const doc = parseYearFileText(cur.text).doc;
        const at = clock();
        const t = { id: `txn_other_${ops++}`, date: '2027-03-16', countsIn: null, description: 'from a third device', categoryId: cats[0], amount: 4242, paymentMethod: 'Card', fixed: false, notes: '', original: null, updatedAt: at, deleted: false };
        doc.transactions.push(t);
        expected.set(t.id, { deleted: false, amount: t.amount, description: t.description });
        await write(path, serialiseYearFile(doc), { ifMatch: cur.item.eTag });
      }
      try { return await write(path, text, opts); } catch (e) { if (e.status === 412) stats.conflicts++; throw e; }
    };
  }

  for (let day = 15; day <= 21; day++) {
    const date = `2027-03-${day}`;
    const actions = 15 + Math.floor(rand() * 15);
    for (let i = 0; i < actions; i++) {
      const d = pick(devices);
      const roll = rand();
      if (roll < 0.06) { drive.offline = !drive.offline; continue; }
      if (roll < 0.10) { // close the app and reopen it: the working copy comes back from storage
        const idx = devices.indexOf(d);
        devices[idx] = await open(d.name, d.kv, drive, clock);
        continue;
      }
      if (roll < 0.25) { await d.engine.syncNow(); continue; }
      const mine = live(d.repo);
      if (roll < 0.75 || mine.length === 0) {
        const input = { date, description: `${d.name} ${ops}`, categoryId: pick(cats), amount: 100 + Math.floor(rand() * 9000), paymentMethod: 'Card', fixed: false };
        const t = await addTransaction(d.repo, input);
        expected.set(t.id, { deleted: false, amount: input.amount, description: input.description });
      } else if (roll < 0.9) {
        const t = pick(mine);
        const input = { date: t.date, description: `${t.description} (edited on ${d.name})`, categoryId: t.categoryId, amount: t.amount + 50, paymentMethod: t.paymentMethod, fixed: false };
        await updateTransaction(d.repo, t.id, input);
        expected.set(t.id, { deleted: false, amount: input.amount, description: input.description });
      } else {
        const t = pick(mine);
        await deleteTransaction(d.repo, t.id);
        expected.set(t.id, { deleted: true });
      }
      ops++;
    }
  }

  // Back online: each device syncs until nothing is waiting, then a new device installs fresh.
  drive.offline = false;
  for (let round = 0; round < 3; round++) for (const d of devices) await d.engine.syncNow();
  devices.push(await open('new tablet', new MemoryKV(), drive, clock));
  await devices[2].engine.syncNow();
  return { drive, devices, expected, ops, stats };
}

for (const [seed, race] of [[7, false], [2027, false], [31415, true], [99, true]]) {
  test(`GATE: a simulated week on two devices loses and duplicates nothing (seed ${seed}${race ? ', with save races' : ''})`, async () => {
    const { drive, devices, expected, ops, stats } = await simulateWeek(seed, { race });
    assert.ok(ops > 80, `the week had ${ops} changes`);
    if (process.env.SHOW_OPS) console.log(`seed ${seed}: ${ops} changes, ${stats.conflicts} refused saves`);
    if (race) assert.ok(stats.conflicts >= 3, `${stats.conflicts} saves were refused and merged`);
    const want = [...expected].filter(([, v]) => !v.deleted).map(([id, v]) => ({ id, amount: v.amount, description: v.description })).sort((a, b) => a.id.localeCompare(b.id));
    const onDrive = parseYearFileText(drive.files.get('expenses-2027.json').text).doc;
    const copies = [...devices.map((d) => [d.name, d.repo.docs.get(2027)]), ['OneDrive', onDrive]];
    for (const [name, doc] of copies) {
      const ids = doc.transactions.map((t) => t.id);
      assert.equal(new Set(ids).size, ids.length, `${name}: no duplicate entries`);
      const got = doc.transactions.filter((t) => !t.deleted).map((t) => ({ id: t.id, amount: t.amount, description: t.description })).sort((a, b) => a.id.localeCompare(b.id));
      assert.deepEqual(got, want, `${name} holds exactly the expected entries`);
    }
    for (const d of devices) assert.equal(d.repo.pendingCount(), 0, `${d.name} has nothing waiting to save`);
  });
}
