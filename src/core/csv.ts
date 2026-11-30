import { monthsOfYear } from './dates.js';
import type { Ledger } from './model.js';
import { toMajor } from './money.js';

const cell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/** One row per entry (transactions and recurring payments) that counts towards the year. */
export function yearCsv(ledger: Ledger, year: number): string {
  const cur = ledger.currencyFor(year);
  const rows = [['Date', 'Counts in', 'Type', 'Category', 'Description', `Amount (${cur})`, 'Payment method', 'Fixed / Variable', 'Recurring', 'Original amount', 'Original currency', 'Rate', 'Rate date']];
  for (const m of monthsOfYear(year)) {
    const entries = [...ledger.entriesForMonth(m)].sort((a, b) => (a.date < b.date ? -1 : 1));
    for (const e of entries) {
      if (e.scheduled) continue;
      rows.push([
        e.date, e.month, e.type === 'income' ? 'Income' : 'Expense', e.categoryName, e.description,
        e.amount === null ? '' : String(toMajor(e.amount, cur)), e.paymentMethod, e.fixed ? 'Fixed' : 'Variable', e.source === 'rec' ? 'Yes' : '',
        e.original ? String(toMajor(e.original.amount, e.original.currency)) : '', e.original?.currency ?? '',
        e.original?.rate != null ? String(e.original.rate) : '', e.original?.rateDate ?? '',
      ]);
    }
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
