// Shared test data. Amounts are in pence.
import { newYearFile } from '../dist/js/core/schema.js';

export const T0 = '2027-01-01T00:00:00.000Z';

export function cat(id, name, type, monthlyBudget = null) {
  return { id, name, type, monthlyBudget, archived: false, nextMonthFromDay: null, updatedAt: T0, deleted: false };
}

export function txn(id, date, categoryId, amount, extra = {}) {
  return { id, date, countsIn: null, description: '', categoryId, amount, paymentMethod: 'Card', fixed: false, notes: '', original: null, updatedAt: T0, deleted: false, ...extra };
}

export function rec(id, categoryId, amount, startMonth, extra = {}) {
  return { id, description: '', categoryId, amount, currency: null, startMonth, endMonth: null, dayOfMonth: 1, paymentMethod: 'Direct debit', countsNextMonth: false, overrides: {}, updatedAt: T0, deleted: false, ...extra };
}

/** The hand-worked example year used by the Phase 2 gate. */
export function exampleYear() {
  const doc = newYearFile(2027, 'GBP', T0, false);
  doc.openingSavings = 500000;
  doc.categories = [
    cat('cat_rent', 'Rent', 'expense', null), // fixed: its recurring payment is added to the budget automatically
    cat('cat_groceries', 'Groceries', 'expense', 30000),
    cat('cat_eating_out', 'Eating out', 'expense', 10000),
    cat('cat_insurance', 'Insurance', 'expense', null),
    cat('cat_salary', 'Salary', 'income'),
  ];
  doc.recurring = [
    rec('rec_rent', 'cat_rent', 80000, '2027-01'),
    rec('rec_salary', 'cat_salary', 200000, '2027-01', { dayOfMonth: 28, paymentMethod: 'Bank transfer' }),
  ];
  doc.transactions = [
    txn('t1', '2027-01-06', 'cat_groceries', 20000),
    txn('t2', '2027-01-20', 'cat_eating_out', 6000),
    txn('t3', '2027-02-07', 'cat_groceries', 24000),
    txn('t4', '2027-02-14', 'cat_eating_out', 9000),
    txn('t5', '2027-03-05', 'cat_groceries', 15000),
    txn('t6', '2027-03-10', 'cat_eating_out', 6000),
    txn('t7', '2027-03-12', 'cat_insurance', 12000, { fixed: true }),
  ];
  return doc;
}
