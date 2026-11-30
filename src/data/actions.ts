// Everything a screen can change, as small functions over the repository.

import { addMonths, monthOf, yearOf } from '../core/dates.js';
import { newId } from '../core/ids.js';
import { effectiveMonth } from '../core/model.js';
import { buildNextYear } from '../core/rollover.js';
import { newYearFile, type Category, type CategoryType, type Original, type Recurring, type Transaction, type YearFile } from '../core/schema.js';
import type { Repo } from './repo.js';

export const DEFAULT_CURRENCY = 'GBP';

/** Make sure a year's file exists locally, building it from the nearest earlier year (or defaults). */
export async function ensureYear(repo: Repo, year: number): Promise<YearFile> {
  const existing = repo.docs.get(year);
  if (existing) return existing;
  const earlier = [...repo.docs.keys()].filter((y) => y < year).sort((a, b) => b - a)[0];
  const at = repo.now();
  let doc: YearFile;
  if (earlier !== undefined) {
    doc = repo.docs.get(earlier)!;
    for (let y = earlier; y < year; y++) doc = buildNextYear(doc, at);
  } else {
    const later = [...repo.docs.keys()].filter((y) => y > year).sort((a, b) => a - b)[0];
    const currency = later !== undefined ? repo.docs.get(later)!.currency : DEFAULT_CURRENCY;
    doc = newYearFile(year, currency, at);
    if (later !== undefined) doc.categories = repo.docs.get(later)!.categories.map((c) => ({ ...c }));
  }
  await repo.putYear(doc, { dirty: true, changedSinceBackup: true });
  return doc;
}

export interface TransactionInput {
  date: string;
  countsIn?: string | null;
  description: string;
  categoryId: string;
  amount: number | null;
  paymentMethod: string;
  fixed: boolean;
  notes?: string;
  original?: Original | null;
}

function fileYearFor(input: { date: string; countsIn?: string | null }): number {
  return yearOf(effectiveMonth({ date: input.date, countsIn: input.countsIn ?? null }));
}

export async function addTransaction(repo: Repo, input: TransactionInput): Promise<Transaction> {
  const year = fileYearFor(input);
  await ensureYear(repo, year);
  const at = repo.now();
  const t: Transaction = {
    id: newId('txn'), date: input.date, countsIn: input.countsIn && input.countsIn !== monthOf(input.date) ? input.countsIn : null,
    description: input.description.trim(), categoryId: input.categoryId, amount: input.amount, paymentMethod: input.paymentMethod,
    fixed: input.fixed, notes: input.notes ?? '', original: input.original ?? null, updatedAt: at, deleted: false,
  };
  await repo.change(year, (doc) => ({ ...doc, transactions: [...doc.transactions, t] }));
  await rememberUse(repo, input.categoryId, input.paymentMethod);
  return t;
}

export function findTransaction(repo: Repo, id: string): { t: Transaction; year: number } | null {
  for (const [year, doc] of repo.docs) {
    const t = doc.transactions.find((x) => x.id === id && !x.deleted);
    if (t) return { t, year };
  }
  return null;
}

export async function updateTransaction(repo: Repo, id: string, input: TransactionInput): Promise<void> {
  const found = findTransaction(repo, id);
  if (!found) throw new Error('That entry no longer exists.');
  const at = repo.now();
  const targetYear = fileYearFor(input);
  const updated: Transaction = {
    ...found.t, date: input.date, countsIn: input.countsIn && input.countsIn !== monthOf(input.date) ? input.countsIn : null,
    description: input.description.trim(), categoryId: input.categoryId, amount: input.amount, paymentMethod: input.paymentMethod,
    fixed: input.fixed, notes: input.notes ?? found.t.notes, original: input.original ?? null, updatedAt: at, deleted: false,
  };
  if (targetYear === found.year) {
    await repo.change(found.year, (doc) => ({ ...doc, transactions: doc.transactions.map((x) => (x.id === id ? updated : x)) }));
  } else {
    // Moved into another year's file: leave a tombstone behind and add it to the new file.
    await repo.change(found.year, (doc) => ({ ...doc, transactions: doc.transactions.map((x) => (x.id === id ? { ...x, deleted: true, updatedAt: at } : x)) }));
    await ensureYear(repo, targetYear);
    await repo.change(targetYear, (doc) => ({ ...doc, transactions: [...doc.transactions.filter((x) => x.id !== id), updated] }));
  }
  await rememberUse(repo, input.categoryId, input.paymentMethod);
}

export async function deleteTransaction(repo: Repo, id: string): Promise<Transaction | null> {
  const found = findTransaction(repo, id);
  if (!found) return null;
  const at = repo.now();
  await repo.change(found.year, (doc) => ({ ...doc, transactions: doc.transactions.map((x) => (x.id === id ? { ...x, deleted: true, updatedAt: at } : x)) }));
  return found.t;
}

export async function undoDelete(repo: Repo, id: string): Promise<void> {
  const at = repo.now();
  for (const [year, doc] of repo.docs) {
    if (doc.transactions.some((x) => x.id === id && x.deleted)) {
      await repo.change(year, (d) => ({ ...d, transactions: d.transactions.map((x) => (x.id === id ? { ...x, deleted: false, updatedAt: at } : x)) }));
      return;
    }
  }
}

async function rememberUse(repo: Repo, categoryId: string, paymentMethod: string): Promise<void> {
  const recent = [categoryId, ...repo.device.recentCategories.filter((c) => c !== categoryId)].slice(0, 8);
  const cat = [...repo.docs.values()].flatMap((d) => d.categories).find((c) => c.id === categoryId);
  await repo.setDevice(cat?.type === 'income' ? { recentCategories: recent, lastIncomePaymentMethod: paymentMethod } : { recentCategories: recent, lastPaymentMethod: paymentMethod }, false);
}

// ---------- Recurring payments ----------

export interface RecurringInput {
  description: string;
  categoryId: string;
  amount: number;
  currency: string | null;
  startMonth: string;
  endMonth: string | null;
  dayOfMonth: number;
  paymentMethod: string;
  countsNextMonth: boolean;
}

export async function addRecurring(repo: Repo, input: RecurringInput, year: number): Promise<Recurring> {
  await ensureYear(repo, year);
  const r: Recurring = { id: newId('rec'), ...input, overrides: {}, updatedAt: repo.now(), deleted: false };
  // A payment is kept in every year's file it applies to, so each year can be read on its own.
  for (const [y] of repo.docs) {
    if (y < year) continue;
    if (y > year && input.endMonth && input.endMonth < `${y}-01`) continue;
    if (y > year && input.startMonth > `${y}-12`) continue;
    await repo.change(y, (doc) => ({ ...doc, recurring: [...doc.recurring, { ...r }] }));
  }
  return r;
}

export function findRecurring(repo: Repo, id: string, year: number): Recurring | null {
  return repo.docs.get(year)?.recurring.find((r) => r.id === id && !r.deleted) ?? null;
}

/** Update a recurring payment in this year's file and every later one that holds it. */
export async function updateRecurring(repo: Repo, id: string, fromYear: number, patch: Partial<Recurring>): Promise<void> {
  const at = repo.now();
  for (const [y, doc] of repo.docs) {
    if (y < fromYear || !doc.recurring.some((r) => r.id === id)) continue;
    await repo.change(y, (d) => ({ ...d, recurring: d.recurring.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: at } : r)) }));
  }
}

export async function deleteRecurring(repo: Repo, id: string): Promise<void> {
  const at = repo.now();
  for (const [y, doc] of repo.docs) {
    if (!doc.recurring.some((r) => r.id === id)) continue;
    await repo.change(y, (d) => ({ ...d, recurring: d.recurring.map((r) => (r.id === id ? { ...r, deleted: true, updatedAt: at } : r)) }));
  }
}

/** Editing one month of a recurring payment from the list: "Just this month". */
export async function overrideRecurringMonth(repo: Repo, id: string, month: string, change: { amount?: number; skip?: boolean }): Promise<void> {
  const y = yearOf(month);
  const r = findRecurring(repo, id, y);
  if (!r) return;
  await updateRecurring(repo, id, y, { overrides: { ...(r.overrides ?? {}), [month]: { ...(r.overrides?.[month] ?? {}), ...change } } });
}

/** "This and later months": end the current payment last month and start a copy with the new details from this month. */
export async function splitRecurringFrom(repo: Repo, id: string, month: string, patch: Partial<RecurringInput>): Promise<void> {
  const y = yearOf(month);
  const r = findRecurring(repo, id, y);
  if (!r) return;
  if (r.startMonth >= month) { await updateRecurring(repo, id, y, patch); return; }
  const oldEnd = r.endMonth;
  await updateRecurring(repo, id, y, { endMonth: addMonths(month, -1) });
  await addRecurring(repo, {
    description: patch.description ?? r.description, categoryId: patch.categoryId ?? r.categoryId, amount: patch.amount ?? r.amount,
    currency: patch.currency !== undefined ? patch.currency : r.currency ?? null, startMonth: month, endMonth: patch.endMonth !== undefined ? patch.endMonth : oldEnd,
    dayOfMonth: patch.dayOfMonth ?? r.dayOfMonth, paymentMethod: patch.paymentMethod ?? r.paymentMethod, countsNextMonth: patch.countsNextMonth ?? !!r.countsNextMonth,
  }, y);
}

// ---------- Categories, budgets and settings ----------

export async function addCategory(repo: Repo, year: number, name: string, type: CategoryType, monthlyBudget: number | null): Promise<Category> {
  await ensureYear(repo, year);
  const at = repo.now();
  const c: Category = { id: newId('cat'), name: name.trim(), type, monthlyBudget, archived: false, nextMonthFromDay: null, createdAt: at, updatedAt: at, deleted: false };
  for (const [y] of repo.docs) if (y >= year) await repo.change(y, (doc) => ({ ...doc, categories: [...doc.categories, { ...c }] }));
  await repo.setDevice({ newCategories: { ...repo.device.newCategories, [c.id]: monthOf(at.slice(0, 10)) } }, false);
  return c;
}

export async function updateCategory(repo: Repo, year: number, id: string, patch: Partial<Category>): Promise<void> {
  const at = repo.now();
  for (const [y, doc] of repo.docs) {
    if (y < year || !doc.categories.some((c) => c.id === id)) continue;
    await repo.change(y, (d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: at } : c)) }));
  }
}

export function categoryInUse(repo: Repo, id: string): boolean {
  for (const doc of repo.docs.values()) {
    if (doc.transactions.some((t) => !t.deleted && t.categoryId === id)) return true;
    if (doc.recurring.some((r) => !r.deleted && r.categoryId === id)) return true;
  }
  return false;
}

export async function deleteCategory(repo: Repo, year: number, id: string): Promise<void> {
  if (categoryInUse(repo, id)) throw new Error('This category has entries, so it can only be archived.');
  await updateCategory(repo, year, id, { deleted: true });
}

export async function setYearSettings(repo: Repo, year: number, patch: Partial<Pick<YearFile, 'savingsGoal' | 'openingSavings' | 'currency'>>): Promise<void> {
  await ensureYear(repo, year);
  await repo.change(year, (doc) => ({ ...doc, ...patch, settingsUpdatedAt: repo.now() }));
}
