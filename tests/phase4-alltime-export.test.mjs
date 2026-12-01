// Phase 4 gate: All Time totals add up, and the exports carry the same numbers.
//
// Hand calculation (pounds), today = 15 Feb 2028:
//   2027 (exampleYear, full year): rent 800 × 12 = 9,600; entries 260 + 330 + 330 = 920
//        spent 10,520 · income (salary 2,000 × 12) 24,000 · saved 13,480
//   2028 (rolled over from 2027): rent 800 × 2 = 1,600; groceries 250; eating out 40
//        spent 1,890 · income 2,000 (February's salary is due on the 28th) · saved 110
//   All Time: income 26,000 · spent 12,410 · saved 13,590 · 14 months
//   Savings at mid-Feb 2028: 5,000 opening + 13,590 = 18,590
//   Spending change 2028: (1,890 / 2 − 10,520 / 12) ÷ (10,520 / 12) = +7.795%
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Ledger } from '../dist/js/core/model.js';
import { allTimeSummary } from '../dist/js/core/alltime.js';
import { buildNextYear } from '../dist/js/core/rollover.js';
import { yearCsv } from '../dist/js/core/csv.js';
import { exportYearWorkbook } from '../dist/js/export/xlsx.js';
import { readZip } from '../dist/js/export/zip.js';
import { exampleYear, txn } from './helpers.mjs';

function twoYears() {
  const y2027 = exampleYear();
  const y2028 = buildNextYear(y2027, '2027-12-01T09:00:00.000Z');
  y2028.categories = y2028.categories.map((c) => (c.id === 'cat_eating_out' ? { ...c, name: 'Restaurants' } : c));
  y2028.transactions = [txn('n1', '2028-01-10', 'cat_groceries', 25000), txn('n2', '2028-02-03', 'cat_eating_out', 4000)];
  return new Ledger([y2027, y2028], '2028-02-15');
}

test('All Time totals match the hand-worked figures', () => {
  const s = allTimeSummary(twoYears());
  assert.deepEqual(s.years.map((y) => [y.year, y.income, y.spent, y.saved, y.months]), [
    [2027, 2400000, 1052000, 1348000, 12],
    [2028, 200000, 189000, 11000, 2],
  ]);
  assert.deepEqual(s.total, { income: 2600000, spent: 1241000, saved: 1359000, months: 14, avgMonthlySpend: Math.round(1241000 / 14) });
  assert.ok(Math.abs(s.years[1].spendChange - 0.07795) < 1e-4, `spend change ${s.years[1].spendChange}`);
  assert.equal(s.years[0].complete, true);
  assert.equal(s.years[1].complete, false);
});

test('All Time adds up three ways: years, months and categories', () => {
  const ledger = twoYears();
  const s = allTimeSummary(ledger);
  const yearSum = s.years.reduce((a, y) => a + y.spent, 0);
  const catSum = s.categories.reduce((a, c) => a + c.total, 0);
  const monthSum = s.savings.reduce((a, m) => a - m.change, 0) + s.total.income; // spent = income − Σ change
  assert.equal(yearSum, s.total.spent);
  assert.equal(catSum, s.total.spent);
  assert.equal(monthSum, s.total.spent);
  assert.equal(s.savings.length, 14);
  assert.equal(s.savings.at(-1).balance, 500000 + 1359000);
});

test('categories are matched across years by id, keeping the newest name', () => {
  const s = allTimeSummary(twoYears());
  const byKey = Object.fromEntries(s.categories.map((c) => [c.key, c]));
  assert.equal(byKey.cat_rent.total, 1120000);
  assert.equal(byKey.cat_groceries.total, 84000);
  assert.equal(byKey.cat_eating_out.name, 'Restaurants');
  assert.deepEqual(byKey.cat_eating_out.perYear, { 2027: 21000, 2028: 4000 });
  assert.equal(byKey.cat_insurance.total, 12000);
  assert.equal(s.categories[0].key, 'cat_rent');
});

test('categories with a new id but the same name are matched by name', () => {
  const y2027 = exampleYear();
  const y2028 = buildNextYear(y2027, '2027-12-01T09:00:00.000Z');
  y2028.categories = y2028.categories.filter((c) => c.id !== 'cat_insurance');
  y2028.categories.push({ ...y2027.categories.find((c) => c.id === 'cat_insurance'), id: 'cat_insurance_2', name: 'insurance' });
  y2028.transactions = [txn('n1', '2028-01-12', 'cat_insurance_2', 13000, { fixed: true })];
  const s = allTimeSummary(new Ledger([y2027, y2028], '2028-02-15'));
  const ins = s.categories.filter((c) => c.name.toLowerCase() === 'insurance');
  assert.equal(ins.length, 1);
  assert.deepEqual(ins[0].perYear, { 2027: 12000, 2028: 13000 });
});

test('CSV export carries every entry and the same totals', () => {
  const ledger = twoYears();
  const csv = yearCsv(ledger, 2027).trim().split('\r\n').map((l) => l.split(','));
  const head = csv[0];
  const amountCol = head.findIndex((h) => h.startsWith('Amount'));
  const typeCol = head.indexOf('Type');
  let spent = 0, income = 0;
  for (const row of csv.slice(1)) {
    const v = Math.round(Number(row[amountCol]) * 100);
    if (row[typeCol] === 'Income') income += v; else spent += v;
  }
  assert.equal(spent, 1052000);
  assert.equal(income, 2400000);
  assert.equal(csv.length - 1, 7 + 12 + 12);
});

const cellText = (xml, ref) => {
  const m = new RegExp(`<c r="${ref}"[^>]*?(?:/>|>([\\s\\S]*?)</c>)`).exec(xml);
  if (!m || !m[1]) return null;
  const t = /<t[^>]*>([\s\S]*?)<\/t>/.exec(m[1]);
  if (t) return t[1];
  const v = /<v>([\s\S]*?)<\/v>/.exec(m[1]);
  return v ? Number(v[1]) : null;
};

test('Excel export fills the v2 template with the year', async () => {
  const ledger = twoYears();
  const template = new Uint8Array(await readFile(new URL('../public/template/expenditure-tracker-v2.xlsx', import.meta.url)));
  const { bytes, notes } = await exportYearWorkbook(ledger, 2027, template);
  const files = await readZip(bytes);
  const dec = new TextDecoder();
  const wb = dec.decode(files.get('xl/workbook.xml'));
  assert.match(wb, /fullCalcOnLoad="1"/);
  const sheets = {};
  for (const [, name, rid] of wb.matchAll(/<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)) {
    const rels = dec.decode(files.get('xl/_rels/workbook.xml.rels'));
    const target = new RegExp(`Id="${rid}"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Id="${rid}"`).exec(rels);
    sheets[name] = dec.decode(files.get('xl/' + (target[1] ?? target[2]).replace(/^\/?xl\//, '')));
  }
  // Budget rows: categories in order, expense first.
  assert.equal(cellText(sheets.Budget, 'A2'), 'Rent');
  assert.equal(cellText(sheets.Budget, 'C2'), null, 'rent has no budget');
  assert.equal(cellText(sheets.Budget, 'C3'), 160);
  assert.equal(cellText(sheets.Budget, 'A6'), 'Salary');
  assert.equal(cellText(sheets.Budget, 'B6'), 'Income');
  assert.equal(cellText(sheets.Budget, 'A7'), null);
  // Recurring rows.
  assert.equal(cellText(sheets.Recurring, 'B2'), 'Rent');
  assert.equal(cellText(sheets.Recurring, 'C2'), 800);
  assert.equal(cellText(sheets.Recurring, 'C3'), 2000);
  // Transactions: the seven entries, amounts adding up to the hand-worked £920.
  let sum = 0, count = 0;
  for (let r = 2; r < 20; r++) { const v = cellText(sheets.Transactions, `D${r}`); if (typeof v === 'number') { sum += v; count++; } }
  assert.equal(count, 7);
  assert.equal(Math.round(sum * 100), 92000);
  assert.equal(cellText(sheets.Dashboard, 'B5'), 2027);
  assert.deepEqual(notes, []);
});
