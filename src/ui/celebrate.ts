// What plays after saving a new entry: a little animation picked from the entry's category, in a random variant,
// then a summary card with Undo and Done. Expenses: receipt, bill on a plate or a coffee cup, a punched ticket,
// a shopping bag or a stamped bill envelope. Income: a pay packet, coins into the jar or a piggy bank.
// The artwork comes from the design mockups (celebrate-art.ts); this file picks it and fills in the numbers.

import { formatMoney } from '../core/money.js';
import { monthOf, monthShort, yearOf } from '../core/dates.js';
import { deleteTransaction } from '../data/actions.js';
import type { Transaction } from '../core/schema.js';
import type { App } from './app.js';
import { h } from './h.js';
import { svgFrom } from './art.js';
import { burstArt, expenseArt, incomeArt } from './celebrate-art.js';
import { isDark } from './theme.js';

type Vals = Record<string, unknown>;

const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const lookup = (vals: Vals) => (name: string) => {
  let v: unknown = vals;
  for (const k of name.split('.')) v = v === null || v === undefined ? undefined : (v as Vals)[k];
  if (typeof v === 'string') return esc(v);
  return v ?? '';
};

// Random, but never the same variant twice in a row for a family.
const last: Record<string, number> = {};
function pick<T>(family: string, list: T[]): T {
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === last[family]) i = (i + 1) % list.length;
  last[family] = i;
  return list[i];
}

// ---------- Expenses ----------

type ExpenseFamily = 'receipt' | 'plate' | 'ticket' | 'fun' | 'bag' | 'envelope';

export function expenseFamily(categoryName: string): ExpenseFamily {
  const n = categoryName.toLowerCase();
  if (/eat|restaurant|dining|takeaway|coffee|cafe|lunch|dinner|drink|pub|bar\b/.test(n)) return 'plate';
  if (/transport|travel|car\b|fuel|petrol|train|bus|taxi|uber|commut|parking/.test(n)) return 'ticket';
  if (/fun|entertain|cinema|film|movie|gig|concert|game|hobb|museum|leisure/.test(n)) return 'fun';
  if (/shop|cloth|amazon|gift|fashion/.test(n)) return 'bag';
  if (/bill|utilit|electric|energy|gas|water|phone|mobile|internet|broadband|insur|council|tax|rent|loan|mortgage/.test(n)) return 'envelope';
  return 'receipt';
}

function expenseVariants(fam: ExpenseFamily, dark: boolean, accent: string, cat: string, desc: string) {
  const upper = cat.toUpperCase();
  switch (fam) {
    case 'receipt': return pick('receipt', [
      { paper: dark ? '#EDE6DC' : '#FFFDF8', rule: '#B9AC9F', header: 'Saved', shop: upper, thanks: 'Thank you for keeping track' },
      { paper: '#FFF0F4', rule: '#E3A9BA', header: 'Bagged it', shop: `* * ${upper} * *`, thanks: 'Every penny counted' },
      { paper: '#EEF8F1', rule: '#9FCDB0', header: 'Checked out', shop: `~ ${upper} ~`, thanks: 'Nice one, see you next time' },
    ]);
    case 'plate': return pick('plate', [
      { plate: true, cup: false, rim: '#F4F0EA', dish: '#FFFFFF', rimLine: '#E3DBD0', mint: '#5FB98A' },
      { plate: true, cup: false, rim: '#3A3431', dish: '#4A423E', rimLine: '#5C524C', mint: '#E58FB0' },
      { plate: false, cup: true, lid: '#3A3431', cupBody: '#FFFDF8', sleeve: '#8B5E3C' },
    ]);
    case 'ticket': return pick('ticket', [
      { kind: 'RAIL', code: 'ONE WAY', bg: '#1D4ED8', ink: '#FFFFFF', perf: '#93B4FF', stub: 'RAIL', tearClass: '' },
      { kind: 'BUS', code: 'DAY RIDER', bg: '#F2B640', ink: '#2A211A', perf: '#9A6A1E', stub: 'BUS', tearClass: '' },
      { kind: 'TAXI', code: 'METER', bg: '#2A211A', ink: '#FFD84D', perf: '#FFD84D', stub: 'TAXI', tearClass: '' },
    ]);
    case 'fun': return pick('fun', [
      { kind: 'CINEMA', code: 'ADMIT ONE', bg: '#B42318', ink: '#FFFFFF', perf: '#FFB4AA', stub: 'ADMIT ONE', tearClass: 'cbe-tear' },
      { kind: 'LIVE', code: 'STANDING', bg: '#6D28D9', ink: '#FFFFFF', perf: '#C9B3FF', stub: 'ADMIT ONE', tearClass: 'cbe-tear' },
      { kind: 'ENTRY', code: 'GENERAL', bg: '#0F766E', ink: '#FFFFFF', perf: '#9EE0D6', stub: 'ENTRY', tearClass: 'cbe-tear' },
    ]);
    case 'bag': return pick('bag', [
      { bag: accent, handle: '#3A2F27', text: '#FFFFFF', brand: 'SHOPPING', tag: 'SALE', tagInk: '#B42318' },
      { bag: '#B88B52', handle: '#7E5434', text: '#FFF7E6', brand: 'BOUTIQUE', tag: 'NEW', tagInk: '#1D4ED8' },
      { bag: '#1E1A18', handle: '#C9A36B', text: '#E7C36A', brand: 'LUXE', tag: 'TREAT', tagInk: '#6D28D9' },
    ]);
    case 'envelope': {
      const what = `${cat} ${desc}`.toLowerCase();
      const icon = /water/.test(what) ? { bolt: false, drop: true, wifi: false } : /phone|mobile|internet|broadband|wifi/.test(what) ? { bolt: false, drop: false, wifi: true } : { bolt: true, drop: false, wifi: false };
      return { ...pick('envelope', [
        { env: '#F3EDE4', fold: '#D9CFC3', stamp: 'PAID', ink: '#B42318' },
        { env: '#E8F1FA', fold: '#B9CDE3', stamp: 'SETTLED', ink: '#2E7D4F' },
        { env: '#F1ECFA', fold: '#CDBFE6', stamp: 'DONE ✓', ink: '#6D28D9' },
      ]), ...icon };
    }
  }
}

const FX: Record<string, { sunX: string; sunY: string; x: string; y: string; delay: string; headDelay: string }> = {
  receipt: { sunX: '-35px', sunY: '80px', x: '195px', y: '200px', delay: '1s', headDelay: '.9s' },
  ticket: { sunX: '-35px', sunY: '73px', x: '326px', y: '290px', delay: '.95s', headDelay: '.7s' },
  plate: { sunX: '-35px', sunY: '106px', x: '195px', y: '300px', delay: '.8s', headDelay: '.6s' },
  envelope: { sunX: '-35px', sunY: '102px', x: '195px', y: '290px', delay: '1.1s', headDelay: '1.1s' },
  bag: { sunX: '-35px', sunY: '106px', x: '195px', y: '290px', delay: '.75s', headDelay: '.75s' },
  packet: { sunX: '-35px', sunY: '176px', x: '195px', y: '290px', delay: '2.05s', headDelay: '1.9s' },
  jar: { sunX: '-35px', sunY: '110px', x: '195px', y: '250px', delay: '1.7s', headDelay: '.9s' },
  piggy: { sunX: '-35px', sunY: '150px', x: '195px', y: '300px', delay: '1.25s', headDelay: '.7s' },
};

const WORDS = ['Saved!', 'Logged!', 'Got it!', 'Noted!', 'Tracked!', 'Done and dusted!'];
const CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function common(app: App) {
  const dark = isDark(app.repo.prefs, app.systemDark);
  const css = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const accent = /^#[0-9A-Fa-f]{6}$/.test(css) ? css : '#C2570C';
  return {
    dark, accent,
    base: {
      accentText: 'var(--accent-text)', t: { goodSolid: dark ? '#3E9B62' : '#2E7D4F' },
      slot: dark ? '#0E0B09' : '#3A2F27', scrimSolid: dark ? '#120E0C' : '#7C6F64',
      paper: dark ? '#EDE6DC' : '#FFFDF8',
      glass: dark ? '#2C2520' : '#FFFDF9', jarLine: dark ? '#8C7C6E' : '#B9A796', liquid: 'var(--accent-text)', lid: dark ? '#C9C2BA' : '#3A2F27',
    } as Vals,
  };
}

/** Plays after saving a new expense. note: a budget warning to show with it, if any. */
export function celebrateExpense(app: App, t: Transaction, note: string | null) {
  const ledger = app.ledger;
  const month = t.countsIn || monthOf(t.date);
  const year = yearOf(t.date);
  const cur = ledger.currencyFor(year);
  const money = (v: number, whole = false) => formatMoney(v, cur, { whole });
  const cat = ledger.categoriesFor(year, { includeArchived: true }).find((c) => c.id === t.categoryId);
  const catName = cat?.name ?? 'Expense';
  const spentInCat = ledger.byCategory(month).find((c) => c.categoryId === t.categoryId)?.amount ?? t.amount ?? 0;
  const counted = ledger.budgetSpentByCategory(month).get(t.categoryId) ?? spentInCat;
  const budget = cat?.monthlyBudget ?? null;
  const fam = expenseFamily(catName);
  const { dark, accent, base } = common(app);
  const desc = t.description || catName;
  const D = {
    cat: catName, desc, amount: money(t.amount ?? 0), method: t.paymentMethod || 'Saved',
    month: money(spentInCat), meter: budget ? `${Math.min(100, Math.round((counted / budget) * 100))}%` : '0%',
    budget: budget ? `Budget ${money(budget, true)}` : 'Not budgeted',
    left: budget ? (budget - counted >= 0 ? `${money(budget - counted)} left` : `${money(counted - budget)} over`) : 'Counts in the month budget',
    aria: `Expense saved: ${desc}, ${catName}, ${money(t.amount ?? 0)}`,
  };
  const V = { ...expenseVariants(fam, dark, accent, catName, desc), detail: `${t.paymentMethod || catName} · ${Number(t.date.slice(8, 10))} ${monthShort(monthOf(t.date))}` };
  const shown = fam === 'fun' ? 'ticket' : fam;
  const vals: Vals = { ...base, D, V, word: WORDS[Math.floor(Math.random() * WORDS.length)], fx: FX[shown], is: { receipt: shown === 'receipt', ticket: shown === 'ticket', plate: shown === 'plate', envelope: shown === 'envelope', bag: shown === 'bag' } };
  const card = shown === 'receipt' ? null : h('section', { class: 'cb-card cbe-sum' },
    h('div', { class: 'cb-ok' }, svgFrom(CHECK), `Saved · ${catName}${t.paymentMethod ? ' · ' + t.paymentMethod : ''}`),
    h('div', { class: 'cb-row' }, h('span', null, `${catName} this month`), h('strong', null, D.month)),
    budget ? h('div', { class: 'cb-meter' }, h('div', { style: { width: D.meter } })) : null,
    h('div', { class: 'cb-row' }, h('span', { class: 'muted' }, D.budget), h('strong', null, D.left)));
  open(app, t, expenseArt(lookup(vals)), burstArt(lookup(vals)), card, note, shown === 'receipt' ? 560 : 520, 'Expense removed');
}

// ---------- Income ----------

type IncomeFamily = 'packet' | 'jar' | 'piggy';

export function incomeFamilies(categoryName: string): IncomeFamily[] {
  const n = categoryName.toLowerCase();
  if (/salary|wage|pay\b|payroll|pension/.test(n)) return ['packet'];
  if (/rent/.test(n)) return ['piggy'];
  if (/bonus|dividend|interest/.test(n)) return ['jar'];
  return ['packet', 'jar', 'piggy'];
}

function incomeVariant(fam: IncomeFamily, dark: boolean) {
  if (fam === 'packet') return pick('packet', [
    { stamp: 'PAID IN', stampInk: dark ? '#3E9B62' : '#2E7D4F', slip: 'PAY SLIP', headline: 'Pay day!', env: dark ? { back: '#8A6A3E', front: '#B88B52', flap: '#A47C48', fold: '#9A7442', seal: '#B42318' } : { back: '#C9965A', front: '#E2B677', flap: '#D7A867', fold: '#C9965A', seal: '#B42318' }, billBg: '#CDEBD3', billEdge: '#2E7D4F' },
    { stamp: 'PAY DAY', stampInk: '#1D4ED8', slip: 'PAY ADVICE', headline: 'Ka-ching!', env: { back: '#8B5E3C', front: '#A9744C', flap: '#9A6844', fold: '#7E5434', seal: '#1D4ED8' }, billBg: '#D7E6FF', billEdge: '#1D4ED8' },
    { stamp: 'MONEY IN', stampInk: '#6D28D9', slip: 'REMITTANCE', headline: 'Money in!', env: { back: '#BFD3EA', front: '#E7F0FA', flap: '#D6E4F4', fold: '#9DB6D3', seal: '#C2410C' }, billBg: '#EDE4FF', billEdge: '#6D28D9' },
  ]);
  if (fam === 'jar') return pick('jar', [
    { coins: true, notes: false, gems: false, jarLine: "into this month's jar" },
    { coins: false, notes: true, gems: false, jarLine: 'notes fluttering into the jar' },
    { coins: false, notes: false, gems: true, jarLine: 'a jar full of treasure' },
  ]);
  return pick('piggy', [
    { hearts: true, stars: false, pig: dark ? { body: '#E89AAE', dark: '#C46F86', snout: '#F2B4C4' } : { body: '#F7B3C4', dark: '#D97893', snout: '#FBCBD7' }, pigLine: 'fed to the piggy' },
    { hearts: false, stars: true, pig: { body: '#F2C46B', dark: '#C9922E', snout: '#F8DA98' }, pigLine: 'the golden piggy is pleased' },
    { hearts: true, stars: false, pig: { body: '#9FDCC4', dark: '#4FA389', snout: '#C3EBDB' }, pigLine: 'fed to the piggy' },
  ]);
}

/** Plays after saving new income. */
export function celebrateIncome(app: App, t: Transaction) {
  const ledger = app.ledger;
  const month = t.countsIn || monthOf(t.date);
  const year = yearOf(t.date);
  const cur = ledger.currencyFor(year);
  const money = (v: number, whole = false) => formatMoney(v, cur, { whole });
  const cat = ledger.categoriesFor(year, { includeArchived: true }).find((c) => c.id === t.categoryId);
  const catName = cat?.name ?? 'Income';
  const fams = incomeFamilies(catName);
  const fam = fams[Math.floor(Math.random() * fams.length)];
  const { dark, base } = common(app);
  const amt = t.amount ?? 0;
  const tot = ledger.monthTotals(month);
  const leftNow = Math.max(tot.scheduledIncome, tot.income) - tot.spent;
  const leftBefore = Math.max(tot.scheduledIncome, tot.income - amt) - tot.spent;
  const delta = leftNow - leftBefore;
  const toCome = Math.max(0, tot.scheduledIncome - tot.income);
  const what = t.description || catName;
  const D = {
    what, amount: '+' + money(amt), amountShort: '+' + money(amt, true), line: `${what} is in`,
  };
  const V = incomeVariant(fam, dark);
  const vals: Vals = { ...base, D, V, env: (V as { env?: unknown }).env ?? {}, fx: FX[fam], isPacket: fam === 'packet', isJar: fam === 'jar', isPiggy: fam === 'piggy' };
  const card = h('section', { class: 'cb-card cbi-sum' },
    h('div', { class: 'cb-row' }, h('span', { class: 'muted' }, `${catName}${t.paymentMethod ? ' · ' + t.paymentMethod : ''}`), h('span', { class: 'muted' }, `${Number(t.date.slice(8, 10))} ${monthShort(monthOf(t.date))}`)),
    h('div', { class: 'cb-row' }, h('span', null, 'Income this month'), h('strong', null, `${money(tot.income, true)} in${toCome ? ` · ${money(toCome, true)} to come` : ''}`)),
    h('div', { class: 'cb-row' }, h('span', null, 'Left over this month'),
      h('strong', { style: { color: leftNow < 0 ? 'var(--danger)' : 'var(--good)' } }, money(leftNow, true),
        h('span', { class: 'cb-delta' }, delta > 0 ? `+${money(delta, true)}` : 'already counted'))));
  open(app, t, incomeArt(lookup(vals)), burstArt(lookup(vals)), card, null, 520, 'Income removed');
}

// ---------- The overlay ----------

function open(app: App, t: Transaction, art: string, burst: string, card: HTMLElement | null, note: string | null, artHeight: number, undoneText: string) {
  document.querySelector('.cb-wrap')?.remove();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const room = window.innerHeight - (card ? 250 : 120);
  const scale = Math.max(0.6, Math.min(1, room / artHeight));
  const stage = document.createElement('div');
  stage.className = 'cb-stage';
  stage.style.transform = `translateX(-50%) scale(${scale.toFixed(3)})`;
  stage.innerHTML = art + (reduce ? '' : burst);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const undo = async () => { close(); await app.act(() => deleteTransaction(app.repo, t.id)); app.toast(undoneText); };
  const wrap = h('div', { class: 'cb-wrap', onclick: (e: Event) => { if (e.target === wrap || e.target === stage) close(); } },
    stage,
    h('div', { class: 'cb-bottom' },
      note ? h('p', { class: 'cb-note' }, note) : null,
      card,
      h('div', { class: 'cb-actions' },
        h('button', { class: 'btn secondary', type: 'button', onclick: () => void undo() }, 'Undo'),
        h('button', { class: 'btn', type: 'button', onclick: close }, 'Done'))));
  document.body.appendChild(wrap);
  document.addEventListener('keydown', onKey);
  (wrap.querySelector('.cb-actions .btn:not(.secondary)') as HTMLElement | null)?.focus({ preventScroll: true });
}
