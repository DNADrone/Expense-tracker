// The yearly JSON file: types, defaults, validation and step-by-step upgrades.

import { slug } from './ids.js';

export const SCHEMA_VERSION = 1;
export const APP_VERSION = '1.0.0';
export const PREFS_VERSION = 1;

export type CategoryType = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  /** Monthly budget in minor units of the file's currency; null = no budget. */
  monthlyBudget: number | null;
  archived: boolean;
  /** Income only: entries paid on or after this day of the month count towards the next month. */
  nextMonthFromDay?: number | null;
  createdAt?: string;
  updatedAt: string;
  deleted?: boolean;
  [extra: string]: unknown;
}

export interface Original {
  amount: number;
  currency: string;
  rate: number | null;
  rateDate: string | null;
  source: string | null;
  [extra: string]: unknown;
}

export interface Transaction {
  id: string;
  /** The real day it was paid. */
  date: string;
  /** Month it counts towards when different from the month of date, e.g. pay on 27 March counted in April. */
  countsIn?: string | null;
  description: string;
  categoryId: string;
  /** Minor units in the file's currency. null while a foreign amount is waiting for its rate. */
  amount: number | null;
  paymentMethod: string;
  /** One-off or fixed bill: counted as known spending, not used to predict the rest of the month. */
  fixed: boolean;
  notes: string;
  original?: Original | null;
  updatedAt: string;
  deleted: boolean;
  [extra: string]: unknown;
}

export interface RecurringOverride { amount?: number | null; skip?: boolean; }

export interface Recurring {
  id: string;
  description: string;
  categoryId: string;
  /** Monthly amount in minor units of `currency` (the file's currency unless set). */
  amount: number;
  currency?: string | null;
  startMonth: string;
  endMonth: string | null;
  dayOfMonth: number;
  paymentMethod: string;
  /** Recurring income paid near month end that counts towards the following month. */
  countsNextMonth?: boolean;
  /** Per-month changes made with "Just this month". */
  overrides?: Record<string, RecurringOverride>;
  updatedAt: string;
  deleted: boolean;
  [extra: string]: unknown;
}

export interface YearFile {
  schemaVersion: number;
  writtenBy: string;
  year: number;
  currency: string;
  savingsGoal: number | null;
  openingSavings?: number | null;
  /** When currency, savings goal or opening savings last changed (for merging). */
  settingsUpdatedAt: string;
  categories: Category[];
  recurring: Recurring[];
  transactions: Transaction[];
  [extra: string]: unknown;
}

export type ThemeMode = 'light' | 'dark' | 'auto';
export type Tone = 'warm' | 'neutral' | 'cool';
export type FontChoice = 'modern' | 'rounded' | 'classic' | 'system';
export type TextSize = 'small' | 'default' | 'large' | 'larger';
export type Corners = 'rounded' | 'soft' | 'square';
export type Density = 'comfortable' | 'compact';

export type DashView = 'gauge' | 'chart' | 'year' | 'cats';

export interface Preferences {
  version: number;
  updatedAt: string;
  theme: ThemeMode;
  tone: Tone;
  accent: string;
  font: FontChoice;
  textSize: TextSize;
  corners: Corners;
  density: Density;
  warnAt: number;
  warnEarly: boolean;
  /** Low-savings warning: show it when the month-end projection leaves less than lowWarnPct % of the month's income. */
  lowWarn: boolean;
  lowWarnPct: number;
  backupEveryDays: number;
  backupsToKeep: number;
  /** Tiny animals that turn up now and then. */
  visitors: boolean;
  /** How often visitors turn up. */
  visitorFreq: VisitorFreq;
  /** Which view the dashboard's "This month" card shows. */
  dashView: DashView;
  /** Period for the dashboard's categories view. */
  catScope: 'month' | 'year';
  [extra: string]: unknown;
}

export type VisitorFreq = 'rare' | 'sometimes' | 'often' | 'lots';
export const VISITOR_FREQS: VisitorFreq[] = ['rare', 'sometimes', 'often', 'lots'];

export const DEFAULT_PREFS: Preferences = {
  version: PREFS_VERSION,
  updatedAt: '1970-01-01T00:00:00.000Z',
  theme: 'auto',
  tone: 'warm',
  accent: '#C2570C',
  font: 'modern',
  textSize: 'default',
  corners: 'rounded',
  density: 'comfortable',
  warnAt: 80,
  warnEarly: true,
  lowWarn: true,
  lowWarnPct: 10,
  backupEveryDays: 7,
  backupsToKeep: 8,
  visitors: true,
  visitorFreq: 'sometimes',
  dashView: 'gauge',
  catScope: 'month',
};

export const PAYMENT_METHODS = ['Card', 'Cash', 'Bank transfer', 'Direct debit', 'Standing order'];

const EXPENSE_DEFAULTS = ['Rent', 'Home loan', 'Bills & utilities', 'Phone & internet', 'Groceries', 'Eating out', 'Transport',
  'Gym & fitness', 'Hobbies & classes', 'Entertainment & games', 'Shopping', 'Health', 'Travel & hotels', 'Family support',
  'Subscriptions', 'Other'];
const INCOME_DEFAULTS = ['Salary', 'Rent received', 'Bonus', 'One-off income'];

export function defaultCategories(at: string): Category[] {
  const make = (name: string, type: CategoryType): Category => ({
    id: 'cat_' + slug(name),
    name, type, monthlyBudget: null, archived: false, nextMonthFromDay: null, createdAt: at, updatedAt: at, deleted: false,
  });
  return [...EXPENSE_DEFAULTS.map((n) => make(n, 'expense')), ...INCOME_DEFAULTS.map((n) => make(n, 'income'))];
}

export function newYearFile(year: number, currency: string, at: string, withDefaults = true): YearFile {
  return {
    schemaVersion: SCHEMA_VERSION,
    writtenBy: APP_VERSION,
    year,
    currency,
    savingsGoal: null,
    openingSavings: null,
    settingsUpdatedAt: at,
    categories: withDefaults ? defaultCategories(at) : [],
    recurring: [],
    transactions: [],
  };
}

export function fileNameFor(year: number): string { return `expenses-${year}.json`; }
export function yearFromFileName(name: string): number | null {
  const m = /^expenses-(\d{4})\.json$/.exec(name);
  return m ? Number(m[1]) : null;
}

// ---------- Validation (the latest schema only; older shapes live in the migrations) ----------

export class ValidationError extends Error {
  constructor(public problems: string[]) { super('The file failed its check: ' + problems.slice(0, 5).join('; ')); }
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isDay = (v: unknown) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isMonth = (v: unknown) => isStr(v) && /^\d{4}-\d{2}$/.test(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function validateYearFile(input: unknown): YearFile {
  const p: string[] = [];
  if (!isObj(input)) throw new ValidationError(['not a JSON object']);
  const f = input;
  if (!isInt(f.schemaVersion)) p.push('schemaVersion must be a whole number');
  if (!isInt(f.year) || (f.year as number) < 2000 || (f.year as number) > 2200) p.push('year is missing or out of range');
  if (!isStr(f.currency) || !/^[A-Z]{3}$/.test(f.currency)) p.push('currency must be a 3-letter code');
  if (!(f.savingsGoal === null || f.savingsGoal === undefined || isInt(f.savingsGoal))) p.push('savingsGoal must be whole minor units');
  if (!(f.openingSavings === null || f.openingSavings === undefined || isInt(f.openingSavings))) p.push('openingSavings must be whole minor units');
  for (const key of ['categories', 'recurring', 'transactions']) if (!Array.isArray(f[key])) p.push(`${key} must be a list`);
  if (p.length) throw new ValidationError(p);

  const ids = new Set<string>();
  const checkId = (where: string, r: Record<string, unknown>) => {
    if (!isStr(r.id) || !r.id) p.push(`${where}: id missing`);
    else if (ids.has(r.id)) p.push(`${where}: duplicate id ${r.id}`);
    else ids.add(r.id);
    if (!isStr(r.updatedAt)) p.push(`${where}: updatedAt missing`);
  };
  (f.categories as unknown[]).forEach((c, i) => {
    const w = `categories[${i}]`;
    if (!isObj(c)) { p.push(`${w}: not an object`); return; }
    checkId(w, c);
    if (!isStr(c.name) || !c.name.trim()) p.push(`${w}: name missing`);
    if (c.type !== 'expense' && c.type !== 'income') p.push(`${w}: type must be expense or income`);
    if (!(c.monthlyBudget === null || c.monthlyBudget === undefined || isInt(c.monthlyBudget))) p.push(`${w}: monthlyBudget must be whole minor units`);
    if (c.archived !== undefined && !isBool(c.archived)) p.push(`${w}: archived must be true or false`);
  });
  (f.recurring as unknown[]).forEach((r, i) => {
    const w = `recurring[${i}]`;
    if (!isObj(r)) { p.push(`${w}: not an object`); return; }
    checkId(w, r);
    if (!isInt(r.amount)) p.push(`${w}: amount must be whole minor units`);
    if (!isMonth(r.startMonth)) p.push(`${w}: startMonth must look like 2027-03`);
    if (!(r.endMonth === null || r.endMonth === undefined || isMonth(r.endMonth))) p.push(`${w}: endMonth must look like 2027-08 or be empty`);
    if (!isStr(r.categoryId)) p.push(`${w}: categoryId missing`);
  });
  (f.transactions as unknown[]).forEach((t, i) => {
    const w = `transactions[${i}]`;
    if (!isObj(t)) { p.push(`${w}: not an object`); return; }
    checkId(w, t);
    if (!isDay(t.date)) p.push(`${w}: date must look like 2027-03-18`);
    if (!(t.countsIn === null || t.countsIn === undefined || isMonth(t.countsIn))) p.push(`${w}: countsIn must look like 2027-04`);
    if (!(t.amount === null || isInt(t.amount))) p.push(`${w}: amount must be whole minor units`);
    if (!isStr(t.categoryId)) p.push(`${w}: categoryId missing`);
    if (t.original !== undefined && t.original !== null) {
      const o = t.original;
      if (!isObj(o) || !isInt(o.amount) || !isStr(o.currency)) p.push(`${w}: original needs an amount and currency`);
    }
  });
  if (p.length) throw new ValidationError(p);
  return normalise(f as unknown as YearFile);
}

/** Fill optional fields with their defaults so the rest of the app can rely on them. Unknown fields are kept. */
function normalise(f: YearFile): YearFile {
  const out: YearFile = { ...f };
  out.writtenBy = isStr(f.writtenBy) ? f.writtenBy : 'unknown';
  out.savingsGoal = f.savingsGoal ?? null;
  out.openingSavings = f.openingSavings ?? null;
  out.settingsUpdatedAt = isStr(f.settingsUpdatedAt) ? f.settingsUpdatedAt : '1970-01-01T00:00:00.000Z';
  out.categories = f.categories.map((c) => ({ ...c, monthlyBudget: c.monthlyBudget ?? null, archived: !!c.archived, deleted: !!c.deleted }));
  out.recurring = f.recurring.map((r) => ({
    ...r, description: r.description ?? '', endMonth: r.endMonth ?? null, dayOfMonth: isInt(r.dayOfMonth) ? r.dayOfMonth : 1,
    paymentMethod: r.paymentMethod ?? 'Direct debit', deleted: !!r.deleted, overrides: isObj(r.overrides) ? r.overrides : {},
  }));
  out.transactions = f.transactions.map((t) => ({
    ...t, description: t.description ?? '', paymentMethod: t.paymentMethod ?? 'Card', fixed: !!t.fixed, notes: t.notes ?? '',
    countsIn: t.countsIn ?? null, deleted: !!t.deleted,
  }));
  return out;
}

// ---------- Migrations: one function per step, v1 -> v2 -> v3 ... ----------

type Migration = (doc: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[n] upgrades a file from schemaVersion n to n + 1. Add a step here whenever the format changes. */
export const MIGRATIONS: Record<number, Migration> = {};

export interface UpgradeResult {
  doc: YearFile;
  /** The version the file had when read. */
  fromVersion: number;
  upgraded: boolean;
  /** The file was written by a newer app: open it, but never write it. */
  readOnly: boolean;
}

export function upgradeYearFile(input: unknown, migrations: Record<number, Migration> = MIGRATIONS, target = SCHEMA_VERSION): UpgradeResult {
  if (!isObj(input) || !isInt(input.schemaVersion)) throw new ValidationError(['schemaVersion missing']);
  const fromVersion = input.schemaVersion as number;
  if (fromVersion > target) {
    return { doc: validateLoose(input), fromVersion, upgraded: false, readOnly: true };
  }
  let doc: Record<string, unknown> = JSON.parse(JSON.stringify(input));
  for (let v = fromVersion; v < target; v++) {
    const step = migrations[v];
    if (!step) throw new ValidationError([`no upgrade step from version ${v}`]);
    doc = step(doc);
    doc.schemaVersion = v + 1;
  }
  return { doc: validateYearFile(doc), fromVersion, upgraded: fromVersion < target, readOnly: false };
}

/** A newer file is shown read-only: check only what this version needs to display it. */
function validateLoose(input: Record<string, unknown>): YearFile {
  const copy = { ...input, schemaVersion: SCHEMA_VERSION };
  try { return { ...validateYearFile(copy), schemaVersion: input.schemaVersion as number }; }
  catch { throw new ValidationError(['this file was made by a newer version of the app and cannot be read; update the app']); }
}

export function parseYearFileText(text: string): UpgradeResult {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ValidationError(['not valid JSON']); }
  return upgradeYearFile(json);
}

export function serialiseYearFile(doc: YearFile): string {
  return JSON.stringify({ ...doc, schemaVersion: Math.max(doc.schemaVersion, SCHEMA_VERSION), writtenBy: APP_VERSION }, null, 2);
}

export function validatePrefs(input: unknown): Preferences {
  if (!isObj(input)) return { ...DEFAULT_PREFS };
  const out: Preferences = { ...DEFAULT_PREFS, ...input } as Preferences;
  if (!['light', 'dark', 'auto'].includes(out.theme)) out.theme = 'auto';
  if (!['warm', 'neutral', 'cool'].includes(out.tone)) out.tone = 'warm';
  if (!isStr(out.accent) || !/^#[0-9a-fA-F]{6}$/.test(out.accent)) out.accent = DEFAULT_PREFS.accent;
  if (!['modern', 'rounded', 'classic', 'system'].includes(out.font)) out.font = 'modern';
  if (!['small', 'default', 'large', 'larger'].includes(out.textSize)) out.textSize = 'default';
  if (!['rounded', 'soft', 'square'].includes(out.corners)) out.corners = 'rounded';
  if (!['comfortable', 'compact'].includes(out.density)) out.density = 'comfortable';
  if (![70, 80, 90].includes(out.warnAt)) out.warnAt = 80;
  out.warnEarly = out.warnEarly !== false;
  out.lowWarn = out.lowWarn !== false;
  if (![5, 10, 15, 20, 25].includes(out.lowWarnPct)) out.lowWarnPct = 10;
  out.visitors = out.visitors !== false;
  if (!VISITOR_FREQS.includes(out.visitorFreq)) out.visitorFreq = 'sometimes';
  if (!['gauge', 'chart', 'year', 'cats'].includes(out.dashView)) out.dashView = 'gauge';
  if (!['month', 'year'].includes(out.catScope)) out.catScope = 'month';
  return out;
}
