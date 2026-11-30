// Excel export: fill the bundled Expenditure Tracker v2 workbook (template) with a year's data.
// Only empty input cells are written; formulas, styles, dropdowns and the chart are untouched, and the
// workbook is set to recalculate when opened.

import { dateLong, monthOf, monthsOfYear } from '../core/dates.js';
import type { Ledger } from '../core/model.js';
import { firstWorkingDay } from '../core/model.js';
import { convertMinor, formatMoney, symbolFor, toMajor } from '../core/money.js';
import { readZip, writeZip } from './zip.js';

type Value = { n: number } | { s: string } | null;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colNum = (ref: string) => ref.replace(/\d+/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const rowNum = (ref: string) => Number(ref.replace(/[A-Z]+/g, ''));

export function excelSerial(isoDay: string): number {
  const [y, m, d] = isoDay.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
}

/** Write one cell into a worksheet's XML, keeping the cell's existing style. */
export function setCell(xml: string, ref: string, value: Value): string {
  const r = rowNum(ref);
  const rowRe = new RegExp(`<row r="${r}"([^>]*?)(/>|>([\\s\\S]*?)</row>)`);
  const cellXml = (style: string) => {
    if (value === null) return `<c r="${ref}"${style}/>`;
    if ('n' in value) return `<c r="${ref}"${style}><v>${value.n}</v></c>`;
    return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${esc(value.s)}</t></is></c>`;
  };
  const m = rowRe.exec(xml);
  if (!m) {
    // Add the row in order.
    const rows = [...xml.matchAll(/<row r="(\d+)"/g)];
    const after = rows.filter((x) => Number(x[1]) < r).pop();
    const newRow = `<row r="${r}">${cellXml('')}</row>`;
    if (!after) return xml.replace('<sheetData>', '<sheetData>' + newRow).replace('<sheetData/>', `<sheetData>${newRow}</sheetData>`);
    const afterIdx = xml.indexOf('</row>', after.index!) + 6;
    return xml.slice(0, afterIdx) + newRow + xml.slice(afterIdx);
  }
  const attrs = m[1];
  let inner = m[3] ?? '';
  const cellRe = new RegExp(`<c r="${ref}"([^>]*?)(/>|>[\\s\\S]*?</c>)`);
  const cm = cellRe.exec(inner);
  if (cm) {
    const style = /\ss="(\d+)"/.exec(cm[1]);
    inner = inner.slice(0, cm.index) + cellXml(style ? ` s="${style[1]}"` : '') + inner.slice(cm.index + cm[0].length);
  } else {
    const cells = [...inner.matchAll(/<c r="([A-Z]+\d+)"/g)];
    const next = cells.find((c) => colNum(c[1]) > colNum(ref));
    const at = next ? next.index! : inner.length;
    inner = inner.slice(0, at) + cellXml('') + inner.slice(at);
  }
  return xml.slice(0, m.index) + `<row r="${r}"${attrs}>${inner}</row>` + xml.slice(m.index + m[0].length);
}

export interface ExportResult { bytes: Uint8Array; notes: string[]; }

export async function exportYearWorkbook(ledger: Ledger, year: number, template: string | Uint8Array): Promise<ExportResult> {
  const bytes = typeof template === 'string' ? new Uint8Array(await (await fetch(template)).arrayBuffer()) : template;
  const files = await readZip(bytes);
  const dec = new TextDecoder(), enc = new TextEncoder();
  const read = (p: string) => dec.decode(files.get(p)!);
  const sheetPath = sheetPaths(read('xl/workbook.xml'), read('xl/_rels/workbook.xml.rels'));
  const doc = ledger.doc(year);
  if (!doc) throw new Error(`No data for ${year}`);
  const cur = doc.currency;
  const notes: string[] = [];
  const major = (minor: number) => toMajor(minor, cur);

  // ---- Budget: 20 category rows. With more, the smallest are combined into "Other". ----
  const used = new Set<string>();
  for (const m of monthsOfYear(year)) for (const e of ledger.entriesForMonth(m)) used.add(e.categoryId);
  let cats = doc.categories.filter((c) => !c.deleted && (!c.archived || used.has(c.id)));
  cats = [...cats.filter((c) => c.type === 'expense'), ...cats.filter((c) => c.type === 'income')];
  const nameFor = new Map<string, string>();
  const seen = new Set<string>();
  for (const c of cats) { let n = c.name; if (seen.has(n.toLowerCase())) n = `${n} (${c.type})`; seen.add(n.toLowerCase()); nameFor.set(c.id, n); }
  if (cats.length > 20) {
    const spend = new Map<string, number>();
    for (const m of monthsOfYear(year)) for (const e of ledger.entriesForMonth(m)) if (e.amount !== null) spend.set(e.categoryId, (spend.get(e.categoryId) ?? 0) + e.amount);
    const expense = cats.filter((c) => c.type === 'expense').sort((a, b) => (spend.get(b.id) ?? 0) + (b.monthlyBudget ?? 0) - ((spend.get(a.id) ?? 0) + (a.monthlyBudget ?? 0)));
    const income = cats.filter((c) => c.type === 'income');
    const keepExpense = Math.max(1, 20 - income.length - 1);
    const merged = expense.slice(keepExpense);
    for (const c of merged) nameFor.set(c.id, 'Other');
    const otherBudget = merged.reduce((s, c) => s + (c.monthlyBudget ?? 0), 0);
    const existingOther = expense.slice(0, keepExpense).find((c) => c.name.toLowerCase() === 'other');
    cats = [...expense.slice(0, keepExpense), ...(existingOther ? [] : [{ ...merged[0], id: '__other', name: 'Other', monthlyBudget: otherBudget || null }]), ...income].slice(0, 20);
    if (existingOther) existingOther.monthlyBudget = (existingOther.monthlyBudget ?? 0) + otherBudget || null;
    notes.push(`${merged.length} smaller categories were combined into "Other" to fit the 20 budget rows.`);
  }
  let budget = read(sheetPath.Budget);
  for (let i = 0; i < 20; i++) {
    const r = i + 2; const c = cats[i];
    budget = setCell(budget, `A${r}`, c ? { s: c.id === '__other' ? 'Other' : nameFor.get(c.id)! } : null);
    budget = setCell(budget, `B${r}`, c ? { s: c.type === 'income' ? 'Income' : 'Expense' } : null);
    budget = setCell(budget, `C${r}`, c && c.monthlyBudget ? { n: major(c.monthlyBudget) } : null);
  }
  files.set(sheetPath.Budget, enc.encode(budget));

  // ---- Recurring: 50 rows. ----
  const recs = doc.recurring.filter((r) => !r.deleted);
  if (recs.length > 50) notes.push(`Only the first 50 of ${recs.length} recurring payments fit the Recurring sheet.`);
  if (recs.some((r) => Object.keys(r.overrides ?? {}).length)) notes.push('Single-month changes to recurring payments are not shown in Excel; the regular amount is used.');
  let recurring = read(sheetPath.Recurring);
  for (let i = 0; i < 50; i++) {
    const r = i + 2; const x = recs[i];
    let amount: number | null = x ? x.amount : null;
    let note = '';
    if (x && x.currency && x.currency !== cur) {
      const rate = ledger.rates(x.currency, cur, firstWorkingDay(`${year}-01`));
      amount = rate ? convertMinor(x.amount, x.currency, cur, rate.rate) : null;
      note = `Original ${formatMoney(x.amount, x.currency)} a month${rate ? `, converted at ${rate.rate}` : ', rate not available yet'}`;
    }
    if (x?.countsNextMonth) note = [note, 'Counts towards the following month in the app'].filter(Boolean).join('. ');
    recurring = setCell(recurring, `A${r}`, x ? { s: x.description || ledger.category(x.categoryId)?.name || 'Recurring payment' } : null);
    recurring = setCell(recurring, `B${r}`, x ? { s: nameFor.get(x.categoryId) ?? ledger.category(x.categoryId)?.name ?? '' } : null);
    recurring = setCell(recurring, `C${r}`, x && amount !== null ? { n: major(amount) } : null);
    recurring = setCell(recurring, `D${r}`, x ? { n: excelSerial(`${x.startMonth}-01`) } : null);
    recurring = setCell(recurring, `E${r}`, x && x.endMonth ? { n: excelSerial(`${x.endMonth}-01`) } : null);
    recurring = setCell(recurring, `F${r}`, x ? { s: x.paymentMethod } : null);
    recurring = setCell(recurring, `I${r}`, note ? { s: note } : null);
  }
  files.set(sheetPath.Recurring, enc.encode(recurring));

  // ---- Transactions: one row per entry. Entries counted in another month are dated the 1st of that month. ----
  const rows: { date: string; desc: string; cat: string; amount: number | null; method: string; fixed: boolean; notes: string }[] = [];
  for (const m of monthsOfYear(year)) {
    for (const e of ledger.entriesForMonth(m)) {
      if (e.source !== 'txn') continue;
      const extra: string[] = [];
      let date = e.date;
      if (e.month !== monthOf(e.date)) { date = `${e.month}-01`; extra.push(`Paid ${dateLong(e.date)}`); }
      if (e.original) extra.push(`Original: ${formatMoney(e.original.amount, e.original.currency)}${e.original.rate ? ` at ${e.original.rate}` : ''}`);
      if (e.amount === null) extra.push('Needs exchange rate');
      const t = doc.transactions.find((x) => x.id === e.id);
      if (t?.notes) extra.unshift(t.notes);
      rows.push({ date, desc: e.description, cat: nameFor.get(e.categoryId) ?? e.categoryName, amount: e.amount, method: e.paymentMethod, fixed: e.fixed, notes: extra.join('. ') });
    }
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let tx = read(sheetPath.Transactions);
  rows.forEach((row, i) => {
    const r = i + 2;
    tx = setCell(tx, `A${r}`, { n: excelSerial(row.date) });
    tx = setCell(tx, `B${r}`, { s: row.desc });
    tx = setCell(tx, `C${r}`, { s: row.cat });
    tx = setCell(tx, `D${r}`, row.amount === null ? null : { n: major(row.amount) });
    tx = setCell(tx, `E${r}`, { s: row.method });
    tx = setCell(tx, `F${r}`, { s: row.fixed ? 'Fixed' : 'Variable' });
    tx = setCell(tx, `G${r}`, row.notes ? { s: row.notes } : null);
  });
  if (rows.length > 999) notes.push('More than 999 entries: rows after 1,000 have no dropdowns, but every formula still counts them.');
  files.set(sheetPath.Transactions, enc.encode(tx));

  // ---- Dashboard inputs ----
  let dash = read(sheetPath.Dashboard);
  dash = setCell(dash, 'B5', { n: year });
  dash = setCell(dash, 'C5', doc.savingsGoal ? { n: major(doc.savingsGoal) } : null);
  files.set(sheetPath.Dashboard, enc.encode(dash));

  // Currency symbol in number formats, and recalculate on open.
  if (cur !== 'GBP') {
    const sym = symbolFor(cur).trim();
    files.set('xl/styles.xml', enc.encode(read('xl/styles.xml').replace(/(formatCode="[^"]*)/g, (m) => m.replace(/£/g, esc(sym)))));
  }
  let wb = read('xl/workbook.xml');
  wb = /<calcPr[^>]*\/>/.test(wb) ? wb.replace(/<calcPr[^>]*\/>/, '<calcPr calcId="191029" fullCalcOnLoad="1"/>') : wb.replace('</workbook>', '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
  files.set('xl/workbook.xml', enc.encode(wb));
  files.delete('xl/calcChain.xml');

  const order = ['[Content_Types].xml', '_rels/.rels', ...[...files.keys()].filter((k) => k !== '[Content_Types].xml' && k !== '_rels/.rels')];
  return { bytes: await writeZip(order.map((k) => [k, files.get(k)!])), notes };
}

function sheetPaths(workbook: string, rels: string): Record<'Dashboard' | 'Transactions' | 'Recurring' | 'Budget', string> {
  const out: Record<string, string> = {};
  for (const m of workbook.matchAll(/<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)) {
    const rel = new RegExp(`<Relationship [^>]*Id="${m[2]}"[^>]*Target="([^"]+)"`).exec(rels) ?? new RegExp(`<Relationship [^>]*Target="([^"]+)"[^>]*Id="${m[2]}"`).exec(rels);
    if (rel) out[m[1]] = 'xl/' + rel[1].replace(/^\/?xl\//, '');
  }
  for (const n of ['Dashboard', 'Transactions', 'Recurring', 'Budget']) if (!out[n]) throw new Error(`The template has no ${n} sheet`);
  return out as Record<'Dashboard' | 'Transactions' | 'Recurring' | 'Budget', string>;
}
