import { addMonths, compareMonth, dateLong, dayLabel, INCEPTION_MONTH, monthName, monthOf, monthShort, monthsOfYear, yearOf } from '../../core/dates.js';
import { formatMoney, formatPlain, parseAmount, percent } from '../../core/money.js';
import type { Entry } from '../../core/model.js';
import { monthLine, monthlyPeriods, weeklyPeriods, yearSplit } from '../../core/chartdata.js';
import { overrideRecurringMonth, splitRecurringFrom } from '../../data/actions.js';
import { App, fab, navBar, segmented } from '../app.js';
import { h, icon, ICONS, type Child } from '../h.js';
import { lineLegend, spendingLineChart } from '../charts.js';
import { recurringTab } from './recurring.js';

export function tabs(active: 'list' | 'recurring' | 'charts'): HTMLElement {
  const t = (key: typeof active, href: string, label: string, ic: string | string[]) =>
    key === active ? h('span', { 'aria-current': 'page' }, icon(ic, 16), label) : h('a', { href }, icon(ic, 16), label);
  return h('nav', { class: 'segmented', 'aria-label': 'Transactions view' },
    t('list', '#/transactions', 'List', ICONS.list), t('recurring', '#/transactions/recurring', 'Recurring', ICONS.repeat), t('charts', '#/transactions/charts', 'Charts', ICONS.bars));
}

export function transactionsScreen(app: App): Child {
  const tab = app.route.parts[1];
  if (tab === 'recurring') return recurringTab(app);
  if (tab === 'charts') return chartsTab(app);
  return listTab(app);
}

interface Filters { category: string | null; payment: string | null; currency: string | null; }

function listTab(app: App): Child {
  const ledger = app.ledger;
  const month = (app.ui.listMonth as string | undefined) ?? app.thisMonth();
  const year = yearOf(month);
  const cur = ledger.currencyFor(year);
  const filters: Filters = (app.ui.filters as Filters | undefined) ?? { category: app.route.params.get('category'), payment: null, currency: null };
  app.ui.filters = filters;
  const search = ((app.ui.search as string | undefined) ?? '').trim().toLowerCase();
  const setMonth = (m: string) => { app.ui.listMonth = m; app.render(); };

  let entries: Entry[];
  if (search) {
    entries = [];
    for (const y of ledger.years) for (const m of monthsOfYear(y)) entries.push(...ledger.entriesPaidIn(m).filter((e) => e.source === 'txn'));
    entries = entries.filter((e) => [e.description, e.categoryName, e.paymentMethod, e.original?.currency ?? '', e.amount !== null ? formatPlain(e.amount, cur) : ''].join(' ').toLowerCase().includes(search))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  } else {
    entries = ledger.entriesPaidIn(month);
  }
  entries = entries.filter((e) => (!filters.category || e.categoryId === filters.category) && (!filters.payment || e.paymentMethod === filters.payment) && (!filters.currency || (e.original?.currency ?? cur) === filters.currency));
  const spent = entries.filter((e) => e.type === 'expense' && e.amount !== null && !e.scheduled).reduce((s, e) => s + e.amount!, 0);
  const groups = new Map<string, Entry[]>();
  for (const e of entries) { const g = groups.get(e.date) ?? []; g.push(e); groups.set(e.date, g); }
  const activeFilters = [filters.category && ledger.category(filters.category)?.name, filters.payment, filters.currency].filter(Boolean) as string[];

  return [
    h('main', { class: 'screen' },
      h('h1', null, 'Transactions'),
      tabs('list'),
      !search ? h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous month', disabled: compareMonth(month, earliestMonth(app)) <= 0, onclick: () => setMonth(addMonths(month, -1)) }, icon(ICONS.back)),
        h('div', { style: { textAlign: 'center' } }, h('h2', { style: { fontSize: '1.125rem' } }, monthName(month)),
          h('p', { class: 'small muted', style: { margin: '2px 0 0' } }, `${formatMoney(spent, cur)} spent · ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}`)),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next month', onclick: () => setMonth(addMonths(month, 1)) }, icon(ICONS.next))) : null,
      h('div', { style: { display: 'flex', gap: '8px' } },
        h('label', { class: 'input', style: { display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 0', minWidth: '0', width: 'auto' } },
          icon(ICONS.search, 18, { style: 'color: var(--muted)' }), h('span', { class: 'sr-only' }, 'Search all entries'),
          h('input', { type: 'search', placeholder: 'Search all entries', value: (app.ui.search as string) ?? '', 'data-k': 'search', style: { border: 0, outline: 0, flex: '1', minWidth: '0', background: 'transparent', fontSize: '0.9375rem' },
            oninput: (e: Event) => { app.ui.search = (e.target as HTMLInputElement).value; app.render(); } })),
        h('button', { class: 'btn secondary', type: 'button', style: { padding: '0 12px', flexShrink: '0' }, 'aria-label': activeFilters.length ? `Filter, ${activeFilters.length} on` : 'Filter', onclick: () => filterSheet(app, filters, cur) }, icon(ICONS.filter, 18), activeFilters.length ? String(activeFilters.length) : null)),
      activeFilters.length ? h('div', { class: 'chips' }, activeFilters.map((f) => h('span', { class: 'pill neutral' }, f)),
        h('button', { class: 'link-btn', type: 'button', onclick: () => { app.ui.filters = { category: null, payment: null, currency: null }; if (app.route.params.get('category')) app.go('#/transactions'); else app.render(); } }, 'Clear')) : null,
      groups.size === 0 ? h('p', { class: 'empty' }, search ? 'No entries match your search.' : 'No entries this month yet. Tap + to add one.') : null,
      [...groups.entries()].map(([date, list]) => h('section', { class: 'day-group', 'aria-label': dayLabel(date) },
        h('h2', null, search ? dateLong(date) : dayLabel(date)),
        h('div', { class: 'list-card' }, list.map((e) => entryRow(app, e, cur)))))),
    fab(),
    navBar(app, 'transactions'),
  ];
}

function earliestMonth(app: App): string {
  const y = app.ledger.years[0];
  const m = y ? `${y}-01` : app.thisMonth();
  return compareMonth(m, INCEPTION_MONTH) < 0 && compareMonth(app.thisMonth(), INCEPTION_MONTH) >= 0 ? INCEPTION_MONTH : m;
}

function entryRow(app: App, e: Entry, cur: string): HTMLElement {
  const sub: Child[] = [e.categoryName, ' · ', e.paymentMethod];
  const badges: Child[] = [];
  if (e.source === 'rec') badges.push(h('span', { class: 'badge info', title: 'Recurring payment' }, icon(ICONS.repeat, 11), e.scheduled ? 'Due' : 'Recurring'));
  if (e.needsRate) badges.push(h('span', { class: 'badge' }, 'Needs rate'));
  if (e.month !== monthOf(e.date)) badges.push(h('span', { class: 'badge info' }, `Counts in ${monthShort(e.month)}`));
  const amountText = e.amount === null ? formatMoney(e.original?.amount ?? 0, e.original?.currency ?? cur) : formatMoney(e.amount, cur, { sign: e.type === 'income' });
  const origText = e.original && e.amount !== null ? formatMoney(e.original.amount, e.original.currency) : null;
  const body = [
    h('span', { class: 'row-main' },
      h('span', { class: 'row-title' }, e.description),
      h('span', { class: 'row-sub' }, sub, badges.length ? [' ', badges] : null)),
    h('span', { style: { textAlign: 'right' } },
      h('span', { class: `amount ${e.type === 'income' ? 'income' : ''} ${e.needsRate || e.scheduled ? 'pending' : ''}`, style: { display: 'block' } }, amountText),
      origText ? h('span', { class: 'tiny muted' }, origText) : null),
  ];
  if (e.source === 'txn') return h('a', { class: 'entry', href: `#/edit/${encodeURIComponent(e.id)}` }, body);
  return h('button', { class: 'entry', type: 'button', onclick: () => recurringEntrySheet(app, e, cur) }, body);
}

/** Editing one month of a recurring payment asks whether the change is for this month or this and later months. */
function recurringEntrySheet(app: App, e: Entry, cur: string) {
  const payMonth = monthOf(e.date);
  let text = e.amount !== null ? formatPlain(e.amount, cur) : '';
  app.sheet((close) => [
    h('h2', null, e.description),
    h('p', { class: 'small muted', style: { margin: 0 } }, `${e.categoryName} · ${dateLong(e.date)} · recurring payment`),
    h('div', { class: 'field' }, h('label', { for: 'rec-amt' }, `Amount for ${monthName(payMonth)}`),
      h('input', { id: 'rec-amt', class: 'input', inputmode: 'decimal', value: text, oninput: (ev: Event) => { text = (ev.target as HTMLInputElement).value; } })),
    h('div', { class: 'actions' },
      h('button', { class: 'btn block', type: 'button', onclick: async () => {
        const v = parseAmount(text, cur); if (v === null) { app.toast('Enter an amount'); return; }
        close(); await app.act(() => overrideRecurringMonth(app.repo, e.recurringId!, payMonth, { amount: v, skip: false })); app.toast(`Changed for ${monthName(payMonth)} only`);
      } }, 'Just this month'),
      h('button', { class: 'btn block secondary', type: 'button', onclick: async () => {
        const v = parseAmount(text, cur); if (v === null) { app.toast('Enter an amount'); return; }
        close(); await app.act(() => splitRecurringFrom(app.repo, e.recurringId!, payMonth, { amount: v })); app.toast(`Changed from ${monthName(payMonth)} onwards`);
      } }, 'This and later months'),
      h('button', { class: 'btn block secondary', type: 'button', onclick: async () => { close(); await app.act(() => overrideRecurringMonth(app.repo, e.recurringId!, payMonth, { skip: true })); app.toast(`Skipped in ${monthName(payMonth)}`); } }, 'Skip this month'),
      h('a', { class: 'link-btn', href: `#/recurring/${encodeURIComponent(e.recurringId!)}?year=${yearOf(payMonth)}`, onclick: () => close() }, 'Edit the recurring payment')),
  ], e.description);
}

function filterSheet(app: App, f: Filters, cur: string) {
  const ledger = app.ledger;
  const cats = ledger.categoriesFor(app.thisYear(), { includeArchived: true });
  const currencies = new Set<string>([cur]);
  for (const { t } of ledger.allTransactions()) if (t.original) currencies.add(t.original.currency);
  const sel = (label: string, value: string | null, options: { value: string; label: string }[], onChange: (v: string | null) => void) =>
    h('div', { class: 'field' }, h('label', null, label),
      h('select', { class: 'input', onchange: (e: Event) => onChange((e.target as HTMLSelectElement).value || null) },
        h('option', { value: '' }, 'Any'), options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label))));
  const next = { ...f };
  app.sheet((close) => [
    h('h2', null, 'Filter entries'),
    sel('Category', next.category, cats.map((c) => ({ value: c.id, label: c.name })), (v) => { next.category = v; }),
    sel('Payment method', next.payment, ['Card', 'Cash', 'Bank transfer', 'Direct debit', 'Standing order'].map((m) => ({ value: m, label: m })), (v) => { next.payment = v; }),
    sel('Original currency', next.currency, [...currencies].map((c) => ({ value: c, label: c })), (v) => { next.currency = v; }),
    h('div', { class: 'actions' }, h('button', { class: 'btn block', type: 'button', onclick: () => { app.ui.filters = next; close(); app.render(); } }, 'Apply')),
  ], 'Filter entries');
}

// ---------- Charts tab ----------

function chartsTab(app: App): Child {
  const ledger = app.ledger;
  const month = (app.ui.chartMonth as string | undefined) ?? app.thisMonth();
  const year = yearOf(month);
  const cur = ledger.currencyFor(year);
  const money = (v: number, whole = false) => formatMoney(v, cur, { whole });
  const line = monthLine(ledger, month);
  const first = earliestMonth(app);
  const budget = line.budget;
  const totals = ledger.monthTotals(month);
  const statusText = line.isCurrent
    ? (line.projectedEnd !== null ? `Projected ${money(line.projectedEnd, true)}` : 'This month')
    : budget ? (totals.spent > budget ? `${money(totals.spent - budget)} over budget` : `${money(budget - totals.spent)} under budget`) : 'No budget set';
  const statusClass = line.isCurrent ? (line.projectedEnd !== null && budget && line.projectedEnd > budget ? 'warn' : 'good') : budget && totals.spent > budget ? 'warn' : 'good';
  const topAmount = line.topCategories[0]?.amount || 1;

  const freq = (app.ui.chartFreq as 'weekly' | 'monthly' | undefined) ?? 'monthly';
  const chartYear = (app.ui.chartYear as number | undefined) ?? app.thisYear();
  const periods = freq === 'weekly' ? weeklyPeriods(ledger, chartYear) : monthlyPeriods(ledger, chartYear);
  const selKey = freq === 'weekly' ? 'selW' : 'selM';
  const defaultSel = Math.max(0, periods.findIndex((p) => p.kind !== 'actual') - (periods.some((p) => p.kind === 'actual') ? 1 : 0));
  const selIdx = Math.min(periods.length - 1, (app.ui[selKey] as number | undefined) ?? defaultSel);
  const sel = periods[selIdx];
  const pctOf = (p: { spent: number; income: number }) => (p.income > 0 ? (p.spent / p.income) * 100 : null);
  const split = yearSplit(ledger, chartYear);
  const ycur = ledger.currencyFor(chartYear);

  return [
    h('main', { class: 'screen' },
      h('h1', null, 'Transactions'),
      tabs('charts'),
      h('section', { class: 'card', 'aria-label': 'Spending in a month' },
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous month', disabled: compareMonth(month, first) <= 0, onclick: () => { app.ui.chartMonth = addMonths(month, -1); app.render(); } }, icon(ICONS.back)),
          h('div', { style: { textAlign: 'center' } }, h('h2', { style: { fontSize: '1.0625rem' } }, monthName(month)),
            h('p', { class: 'tiny muted', style: { margin: '2px 0 0' } }, line.isCurrent ? `So far, to ${dateLong(app.today())}` : 'Whole month')),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next month', disabled: compareMonth(month, app.thisMonth()) >= 0, onclick: () => { app.ui.chartMonth = addMonths(month, 1); app.render(); } }, icon(ICONS.next))),
        h('div', { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px 8px' } },
          h('p', { class: 'mid-number', style: { fontSize: '1.625rem' } }, money(totals.spent)), h('span', { class: `pill ${statusClass}` }, statusText)),
        lineLegend({ projected: line.isCurrent && line.projectedEnd !== null, budget: budget > 0, income: false }),
        spendingLineChart({ D: line.D, cumulative: line.cumulative, projectedEnd: line.projectedEnd, budget, currency: cur, monthShort: monthShort(month), todayDay: line.isCurrent ? Number(app.today().slice(8, 10)) : null, label: `Spending in ${monthName(month)}: ${money(totals.spent)}` }),
        line.topCategories.length ? h('div', { style: { borderTop: '1px solid var(--divider)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '9px' } },
          h('h3', null, 'Top categories'),
          line.topCategories.slice(0, 5).map((c) => h('div', { class: 'small' },
            h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', null, c.name), h('span', { class: 'amount' }, money(c.amount))),
            h('div', { class: 'track', style: { height: '6px', marginTop: '4px' } }, h('span', { style: { width: `${Math.max(2, Math.round((c.amount / topAmount) * 100))}%` } }))))) : null),

      h('section', { class: 'card', 'aria-label': `Spending as a share of income in ${chartYear}` },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' } },
          h('div', null, h('h2', { style: { fontSize: '1.0625rem' } }, `${chartYear}: spending vs income`),
            h('p', { class: 'tiny muted', style: { margin: '2px 0 0' } }, 'Each bar is what you spent as a % of what you earned')),
          ledger.years.length > 1 ? h('select', { class: 'input small', style: { width: 'auto', minHeight: '32px' }, 'aria-label': 'Year', onchange: (e: Event) => { app.ui.chartYear = Number((e.target as HTMLSelectElement).value); app.ui.selW = undefined; app.ui.selM = undefined; app.render(); } },
            ledger.years.map((y) => h('option', { value: y, selected: y === chartYear }, String(y)))) : null),
        segmented('Frequency', [{ value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }], freq, (v) => { app.ui.chartFreq = v; app.render(); }),
        h('div', { style: { display: 'flex', gap: '6px' } },
          h('div', { 'aria-hidden': 'true', style: { position: 'relative', width: '30px', height: '120px', fontSize: '0.625rem', color: 'var(--muted)' } },
            h('span', { style: { position: 'absolute', right: '0', bottom: '94px' } }, '100%'), h('span', { style: { position: 'absolute', right: '0', bottom: '44px' } }, '50%'), h('span', { style: { position: 'absolute', right: '0', bottom: '-6px' } }, '0%')),
          h('div', { style: { flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '6px' } },
            h('div', { class: 'bars' },
              h('div', { class: 'ref light', style: { bottom: '50px' } }), h('div', { class: 'ref', style: { bottom: '100px' } }),
              periods.map((p, i) => {
                // One stacked bar per period (1px = 1% of income, capped at 120%): actual spending solid at the bottom,
                // projected spending striped on top of it, and anything above 100% of income in red. Nothing hides anything else.
                const pc = pctOf(p);
                const tot = pc === null ? (p.spent > 0 ? 120 : 0) : Math.min(120, pc);
                const act = pc === null ? (p.actual > 0 ? (p.actual / p.spent) * 120 : 0) : Math.min(120, (p.actual / p.income) * 100);
                const limit = pc === null ? 0 : 100;
                const segs = [
                  { cls: 'act', h: Math.min(act, limit) },
                  { cls: 'proj', h: Math.max(0, Math.min(tot, limit) - act) },
                  { cls: 'over', h: Math.max(0, act - limit) },
                  { cls: 'over proj', h: Math.max(0, tot - Math.max(act, limit)) },
                ].filter((x) => x.h >= 0.5);
                return h('button', { type: 'button', 'aria-pressed': i === selIdx ? 'true' : 'false', style: { padding: freq === 'weekly' ? '0 0.5px' : '0 4px' },
                  'aria-label': `${p.title}: ${pc === null ? 'no income' : Math.round(pc) + '% of income'}${p.kind === 'projected' ? ', projected' : p.kind === 'partial' ? ', partly projected' : ''}`,
                  onclick: () => { app.ui[selKey] = i; app.render(); } },
                  h('span', { class: 'stack' }, segs.map((x) => h('i', { class: x.cls, style: { height: `${x.h.toFixed(1)}px` } }))));
              })),
            h('div', { class: 'axis-labels', 'aria-hidden': 'true' }, ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((l) => h('span', null, l))))),
        h('div', { class: 'legend' },
          h('span', null, h('i', { class: 'key act' }), 'Actual'), h('span', null, h('i', { class: 'key proj' }), 'Projected'), h('span', null, h('i', { class: 'key over' }), 'Over 100%')),
        sel ? h('div', { role: 'status', style: { background: 'var(--segment)', borderRadius: '12px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' } },
          h('div', { style: { minWidth: '0' } }, h('p', { style: { margin: 0, fontSize: '0.875rem', fontWeight: '600' } }, sel.title),
            h('p', { class: 'small muted', style: { margin: '2px 0 0' } }, `${formatMoney(sel.spent, ycur)}${sel.kind === 'projected' ? ' projected' : sel.kind === 'partial' ? ' incl. projection' : ' spent'}${sel.income ? ` of ${formatMoney(sel.income, ycur)} income` : ' · no income'}`)),
          h('span', { style: { fontSize: '0.9375rem', fontWeight: '700', color: (pctOf(sel) ?? 0) > 100 ? 'var(--danger)' : 'var(--text)', whiteSpace: 'nowrap' } }, pctOf(sel) === null ? '–' : `${Math.round(pctOf(sel)!)}%`)) : null,
        h('div', { style: { borderTop: '1px solid var(--divider)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' } },
          h('div', { class: 'small', style: { display: 'flex', justifyContent: 'space-between' } }, h('strong', null, 'Year to date'), h('span', { class: 'muted' }, `${formatMoney(split.spent, ycur, { whole: true })} of ${formatMoney(split.income, ycur, { whole: true })} earned`)),
          split.income > 0 ? [
            h('div', { class: 'track thick', role: 'img', 'aria-label': `Year to date: ${Math.round(percent(split.spent, split.income))}% spent` },
              h('span', { class: split.spent > split.income ? 'warn' : '', style: { width: `${Math.min(100, percent(split.spent, split.income))}%` } })),
            h('div', { class: 'small', style: { display: 'flex', justifyContent: 'space-between' } },
              h('span', null, h('strong', null, `${Math.round(percent(split.spent, split.income))}%`), ' spent'),
              h('span', null, h('strong', { style: { color: split.income >= split.spent ? 'var(--good)' : 'var(--danger)' } }, `${Math.round(100 - percent(split.spent, split.income))}%`), ' saved')),
          ] : h('p', { class: 'small muted', style: { margin: 0 } }, 'No income recorded yet this year.'),
          split.projectedIncome > 0 ? h('p', { class: 'tiny muted', style: { margin: '2px 0 0' } }, `Projected for ${chartYear}: ${Math.round(percent(split.projectedSpent, split.projectedIncome))}% spent, ${formatMoney(split.projectedIncome - split.projectedSpent, ycur, { whole: true })} saved`) : null),
        freq === 'weekly' ? h('p', { class: 'tiny muted', style: { margin: 0, lineHeight: '1.45' } }, "Weekly bars spread income and fixed costs like rent evenly over each month's days, so paydays and rent days don't distort the week.") : null)),
    fab(),
    navBar(app, 'transactions'),
  ];
}

export { monthsOfYear };
