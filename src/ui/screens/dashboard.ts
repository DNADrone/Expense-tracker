import { compareMonth, daysInMonth, INCEPTION_MONTH, monthName, monthOf, monthShort, monthsOfYear, yearOf } from '../../core/dates.js';
import { formatMoney, percent } from '../../core/money.js';
import { projectMonth, projectYear } from '../../core/projections.js';
import { savingsEffect } from '../../core/savings.js';
import { categoryState, monthWarnings } from '../../core/warnings.js';
import { monthLine } from '../../core/chartdata.js';
import { App, fab, navBar } from '../app.js';
import { h, icon, ICONS } from '../h.js';
import { incomeSpendBars, lineLegend, spendingLineChart } from '../charts.js';
import { loadSampleData } from '../sample.js';

const statusPill = (status: 'under' | 'within5' | 'over') =>
  status === 'over' ? h('span', { class: 'pill danger' }, 'Over budget') : status === 'within5' ? h('span', { class: 'pill warn' }, 'Within 5%') : h('span', { class: 'pill good' }, 'Under budget');

export function dashboard(app: App) {
  const ledger = app.ledger;
  const years = ledger.years;
  const selYear = (app.ui.dashYear as number | undefined) ?? app.thisYear();
  const month = selYear === app.thisYear() ? app.thisMonth() : (selYear < app.thisYear() ? `${selYear}-12` : `${selYear}-01`);
  const cur = ledger.currencyFor(selYear);
  const money = (v: number, whole = false) => formatMoney(v, cur, { whole });
  const prefs = app.repo.prefs;

  if (!years.length) return [welcome(app), fab(), navBar(app, 'home')];

  const totals = ledger.monthTotals(month);
  const budget = ledger.monthBudget(month);
  const incomeBasis = Math.max(totals.scheduledIncome, totals.income);
  const alarm = totals.spent > incomeBasis && (incomeBasis > 0 || ledger.isPast(month));
  const warnings = monthWarnings(ledger, month, { warnAt: prefs.warnAt, warnEarly: prefs.warnEarly })
    .filter((w) => app.repo.device.dismissed[w.key] !== month);
  const status = app.statusLine();

  const header = h('header', { class: alarm ? 'page-head alarm-band' : 'page-head' },
    h('div', null,
      h('p', { class: 'eyebrow' }, 'Dashboard'),
      h('h1', null, monthName(month)),
      // Save status sits under the title, so it lines up the same with or without the alarm pill.
      h('p', { class: 'save-status under-title ' + (alarm ? 'quiet' : status.cls) }, status.cls === '' ? icon(ICONS.check, 13, { 'stroke-width': 2.4 }) : null, status.text)),
    (alarm || years.length > 1) ? h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' } },
      alarm ? h('span', { class: 'pill solid-danger' }, 'Spending above income') : null,
      years.length > 1 ? h('select', { class: 'input small', style: { width: 'auto', minHeight: '32px' }, 'aria-label': 'Year', onchange: (e: Event) => { app.ui.dashYear = Number((e.target as HTMLSelectElement).value); app.render(); } },
        years.map((y) => h('option', { value: y, selected: y === selYear }, String(y)))) : null) : null);

  return [
    h('main', { class: alarm ? 'screen alarm' : 'screen' },
      header,
      notices(app),
      warnings.length ? warningCard(app, warnings, month) : null,
      monthCard(app, month, totals, budget, alarm, money),
      projectionCard(app, month, alarm, money),
      alarm ? savingsCard(app, month, money) : null,
      yearCard(app, selYear, money),
      incomeCard(app, selYear, money),
      categoriesCard(app, month, money)),
    fab(),
    navBar(app, 'home'),
  ];
}

function welcome(app: App) {
  const canSync = !!app.auth?.configured;
  return h('main', { class: 'screen' },
    h('header', null, h('p', { class: 'eyebrow' }, 'Expense Tracker'), h('h1', null, 'Welcome')),
    h('section', { class: 'card' },
      h('h2', null, 'Start tracking'),
      h('p', { class: 'small muted', style: { margin: 0 } }, compareMonth(app.thisMonth(), INCEPTION_MONTH) < 0
        ? 'All Time starts on 1 January 2027. You can try the app now; entries you add before then are kept in their own year.'
        : 'Add your first expense or income with the + button. Everything is saved on this phone straight away.'),
      canSync && !app.auth!.signedIn ? h('button', { class: 'btn block', type: 'button', onclick: () => app.auth!.signIn() }, icon(ICONS.cloud), 'Sign in to OneDrive') : null,
      canSync && app.auth!.signedIn ? h('p', { class: 'small muted', style: { margin: 0 } }, 'Signed in. Any years already in your OneDrive will appear here after the first sync.') : null,
      !canSync ? h('p', { class: 'small muted', style: { margin: 0 } }, 'OneDrive saving is not set up yet (see README: add your Microsoft client ID to config.json). The app works on this phone in the meantime.') : null,
      h('a', { class: 'btn block secondary', href: '#/add' }, icon(ICONS.plus), 'Add the first entry'),
      h('button', { class: 'link-btn', type: 'button', onclick: async () => { await app.act(async () => { const asOf = await loadSampleData(app.repo, app.today()); if (asOf !== app.today()) sessionStorage.setItem('et.today', asOf); }); } }, 'Explore with sample data')));
}

function notices(app: App) {
  const out = [];
  const d = app.repo.device;
  if (d.rolloverNotice) out.push(h('div', { class: 'banner info' }, icon(ICONS.check), h('div', { style: { flex: 1 } }, d.rolloverNotice),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Dismiss', onclick: () => app.act(() => app.repo.setDevice({ rolloverNotice: null })) }, icon(ICONS.close, 18))));
  if (app.engine.status.state === 'signed-out' && app.auth?.configured) out.push(h('div', { class: 'banner warn' }, icon(ICONS.cloud),
    h('div', { style: { flex: 1 } }, h('strong', null, 'Sign in to keep saving to OneDrive'), 'Your changes are safe on this phone until then.'),
    h('button', { class: 'btn', type: 'button', onclick: () => app.auth!.signIn() }, 'Sign in')));
  const waiting = app.ledger.monthTotals(app.thisMonth()).needsRate;
  if (waiting) out.push(h('div', { class: 'banner info' }, icon(ICONS.alert), h('div', null, `${waiting} entr${waiting > 1 ? 'ies are' : 'y is'} waiting for an exchange rate and left out of totals until online.`)));
  return out;
}

function warningCard(app: App, warnings: ReturnType<typeof monthWarnings>, month: string) {
  const expanded = !!app.ui.warnExpanded;
  const [top, ...rest] = warnings;
  const one = (w: typeof top, small = false) => h('div', { class: `banner ${w.severity === 'red' ? 'danger' : 'warn'}`, role: w.severity === 'red' ? 'alert' : 'status' },
    icon(w.severity === 'red' ? ICONS.alert : ICONS.warn, small ? 18 : 20),
    h('div', { style: { flex: 1 } }, small ? [h('strong', { style: { display: 'inline' } }, w.title), ' · ', w.detail] : [h('strong', null, w.title), w.detail]),
    w.categoryId ? h('a', { class: 'icon-btn', href: `#/transactions?category=${encodeURIComponent(w.categoryId)}`, 'aria-label': `See ${w.title} entries` }, icon(ICONS.next, 18)) : null,
    !small ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Dismiss this warning', onclick: () => app.act(() => app.repo.setDevice({ dismissed: { ...app.repo.device.dismissed, [w.key]: month } })) }, icon(ICONS.close, 18)) : null);
  return h('section', { class: 'warnings', 'aria-label': 'Warnings', style: { background: top.severity === 'red' ? 'var(--danger-bg)' : 'var(--warn-bg)' } },
    one(top),
    expanded ? h('div', { class: 'extra' }, rest.map((w) => one(w, true))) : null,
    rest.length ? h('div', { class: 'more' },
      h('span', null, expanded ? `All ${warnings.length} warnings this month` : `+${rest.length} more: ${rest.slice(0, 2).map((w) => w.short).join(', ')}`),
      h('button', { class: 'link-btn', type: 'button', 'aria-expanded': expanded ? 'true' : 'false', onclick: () => { app.ui.warnExpanded = !expanded; app.render(); } }, expanded ? 'Show less' : 'Show all')) : null);
}

function monthCard(app: App, month: string, totals: ReturnType<App['ledger']['monthTotals']>, budget: number, alarm: boolean, money: (v: number, w?: boolean) => string) {
  const used = totals.spent;
  const pct = budget ? Math.round(percent(used, budget)) : null;
  const saved = totals.income - totals.spent;
  const rate = totals.income ? (saved / totals.income) * 100 : null;
  const over = budget ? Math.max(0, used - budget) : 0;
  return h('section', { class: alarm ? 'card alarm-border' : 'card', 'aria-label': 'This month' },
    h('div', null,
      h('div', { class: 'row-sub', style: { display: 'flex', justifyContent: 'space-between' } },
        h('span', null, app.ledger.isCurrent(month) ? 'Spent this month' : 'Spent'),
        pct !== null ? h('span', { style: pct > 100 ? { color: 'var(--danger)', fontWeight: '600' } : {} }, `${pct}% of ${money(budget, true)} budget`) : h('a', { href: '#/budget' }, 'Set a budget')),
      h('p', { class: 'big-number' }, money(totals.spent))),
    budget ? h('div', { class: 'track thick', role: 'img', 'aria-label': `${pct}% of budget used` },
      over ? [h('span', { style: { flex: String(budget) } }), h('span', { class: 'danger', style: { flex: String(over) } })]
        : h('span', { style: { width: `${Math.min(100, pct ?? 0)}%` } })) : null,
    budget && totals.recurringTotal ? h('p', { class: 'tiny muted', style: { margin: '-4px 0 0' } }, `Budget includes ${money(totals.recurringTotal, true)} of recurring payments`) : null,
    h('div', { class: 'stat-grid' },
      stat('Income', money(totals.income, true), false, totals.scheduledIncome > totals.income ? `${money(totals.scheduledIncome - totals.income, true)} due` : null),
      stat('Saved', money(saved), saved < 0),
      stat('Savings rate', rate === null ? '–' : `${rate.toFixed(1)}%`, saved < 0)));
}

function stat(label: string, value: string, bad = false, sub: string | null = null) {
  return h('div', null, h('p', { class: 'stat-label' }, label), h('p', { class: 'stat-value', style: bad ? { color: 'var(--danger)' } : {} }, value),
    sub ? h('p', { class: 'tiny muted', style: { margin: '2px 0 0' } }, sub) : null);
}

function yearCard(app: App, year: number, money: (v: number, w?: boolean) => string) {
  let income = 0, spent = 0;
  for (const m of monthsOfYear(year)) {
    if (compareMonth(m, app.thisMonth()) > 0) break;
    const t = app.ledger.monthTotals(m); income += t.income; spent += t.spent;
  }
  const saved = income - spent;
  const goal = app.ledger.doc(year)?.savingsGoal;
  return h('section', { class: 'card', 'aria-label': `${year} so far` },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } }, h('h2', null, `${year} so far`),
      goal ? h('span', { class: 'small muted' }, `Goal ${money(goal, true)} a month`) : null),
    h('div', { class: 'stat-grid', style: { borderTop: '0', paddingTop: '0' } },
      stat('Income', money(income, true)), stat('Spent', money(spent, true)),
      stat('Saved', money(saved, true), saved < 0, income ? `${Math.round((saved / income) * 100)}% of income` : null)));
}

function projectionCard(app: App, month: string, alarm: boolean, money: (v: number, w?: boolean) => string) {
  const ledger = app.ledger;
  const year = yearOf(month);
  const line = monthLine(ledger, month);
  const p = projectMonth(ledger, month);
  const y = projectYear(ledger, year);
  const totals = ledger.monthTotals(month);
  const incomeBasis = Math.max(totals.scheduledIncome, totals.income);
  const isCur = ledger.isCurrent(month);
  const today = Number(app.today().slice(8, 10));
  return h('section', { class: 'card', 'aria-label': 'This month against projection' },
    h('h2', null, isCur ? `${monthName(month).split(' ')[0]} so far vs projection` : `${monthName(month)} spending`),
    lineLegend({ projected: isCur && p.available, budget: line.budget > 0, income: alarm, spentColor: alarm ? 'var(--danger)' : undefined }),
    spendingLineChart({
      D: line.D, cumulative: line.cumulative, projectedEnd: isCur && p.available ? p.monthEnd : null, budget: line.budget, income: alarm ? incomeBasis : null,
      currency: ledger.currencyFor(year), monthShort: monthShort(month), todayDay: isCur ? today : null,
      spentColor: alarm ? 'var(--danger)' : undefined, spentTint: alarm ? 'var(--danger-bg)' : undefined,
      label: `Spending in ${monthName(month)}: ${money(totals.spent)} so far${isCur && p.available ? `, projected ${money(p.monthEnd)} by ${daysInMonth(month)} ${monthShort(month)}` : ''}`,
    }),
    isCur && !p.available ? h('p', { class: 'small muted', style: { margin: 0 } }, 'Projections appear once there are 7 days of data this year.') : null,
    isCur && p.available ? h('div', { class: 'stat-grid two', style: { paddingTop: '10px' } },
      h('div', null, h('p', { class: 'stat-label' }, 'Month-end projection'), h('p', { class: 'mid-number', style: { marginBottom: '5px' } }, money(p.monthEnd, true)),
        alarm && p.monthEnd > incomeBasis ? h('span', { class: 'pill danger' }, `${money(p.monthEnd - incomeBasis, true)} over income`) : statusPill(p.status)),
      h('div', null, h('p', { class: 'stat-label' }, 'Year-end projection'), h('p', { class: 'mid-number', style: { marginBottom: '5px' } }, money(y.yearEnd, true)),
        statusPill(y.status),
        y.high > y.low ? h('p', { class: 'tiny muted', style: { margin: '4px 0 0' } }, `Range ${money(y.low, true)}–${money(y.high, true)}`) : null)) : null);
}

function savingsCard(app: App, month: string, money: (v: number, w?: boolean) => string) {
  const e = savingsEffect(app.ledger, month);
  if (!e) return null;
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  return h('section', { class: 'card', 'aria-labelledby': 'sav-h' },
    h('h2', { id: 'sav-h' }, 'Effect on your savings'),
    h('div', { class: 'small', style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
      h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', { class: 'muted' }, `Savings on 1 ${monthShort(month)}`), h('strong', null, money(e.start, true))),
      h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', { class: 'muted' }, 'Taken this month'), h('strong', { style: { color: 'var(--danger)' } }, '−' + money(e.taken, true))),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--divider)', paddingTop: '6px' } }, h('span', null, 'Savings now'), h('strong', null, money(e.now, true)))),
    e.start > 0 ? h('div', { class: 'track thick', role: 'img', 'aria-label': `${pct(e.shareOfAll)} of savings used this month` },
      h('span', { class: 'good', style: { flex: String(Math.max(0, e.now)) } }), h('span', { class: 'danger', style: { flex: String(e.taken) } })) : null,
    h('p', { class: 'small', style: { margin: 0, lineHeight: '1.45' } },
      e.start > 0 ? ['This month has used ', h('strong', null, pct(e.shareOfAll)), ' of your savings'] : 'This month is being paid for from savings',
      e.shareOfYear !== null ? [', or ', h('strong', null, pct(e.shareOfYear)), ` of the ${money(e.savedThisYear, true)} you saved earlier this year`] : null, '.'),
    e.projectedTaken !== null ? h('p', { class: 'small', style: { margin: 0, background: 'var(--warn-bg)', borderRadius: '10px', padding: '8px 10px' } },
      `On track for ${money(e.projectedTaken + Math.max(app.ledger.monthTotals(month).scheduledIncome, app.ledger.monthTotals(month).income), true)} by month-end, which would take ${money(e.projectedTaken, true)}${e.projectedShare !== null ? ` (${pct(e.projectedShare)})` : ''} from your savings.`) : null,
    e.includesOpening ? h('p', { class: 'tiny muted', style: { margin: 0 } }, 'Includes savings from before 2027, set in Settings.') : h('p', { class: 'tiny muted', style: { margin: 0 } }, h('a', { href: '#/settings' }, 'Add savings from before 2027'), ' to include them.'));
}

function incomeCard(app: App, year: number, money: (v: number, w?: boolean) => string) {
  const months = monthsOfYear(year).filter((m) => compareMonth(m, app.thisMonth()) <= 0 && compareMonth(m, INCEPTION_MONTH) >= 0);
  if (!months.length) return null;
  const shown = months.slice(-8).map((m) => { const t = app.ledger.monthTotals(m); return { label: monthShort(m), income: t.income, spent: t.spent }; });
  void money;
  return h('section', { class: 'card', 'aria-label': 'Income and spending by month' },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('h2', null, 'Income and spending'),
      h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: '#E8833A' } }), 'Income'), h('span', null, h('i', { style: { background: '#B4386A' } }), 'Spent'))),
    incomeSpendBars(shown));
}

function categoriesCard(app: App, month: string, money: (v: number, w?: boolean) => string) {
  const ledger = app.ledger;
  const cats = ledger.byCategory(month).filter((c) => c.type === 'expense');
  if (!cats.length) return h('section', { class: 'card' }, h('h2', null, 'Top categories'), h('p', { class: 'small muted', style: { margin: 0 } }, 'Nothing spent yet this month.'));
  const expanded = !!app.ui.allCats;
  const shown = expanded ? cats : cats.slice(0, 5);
  const top = cats[0].amount || 1;
  const year = yearOf(month);
  const budgets = new Map(ledger.categoriesFor(year, { includeArchived: true }).map((c) => [c.id, c.monthlyBudget]));
  const counted = ledger.budgetSpentByCategory(month);
  return h('section', { class: 'card', 'aria-label': 'Spending by category' },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '-6px -8px -6px 0' } },
      h('h2', null, expanded ? 'All categories' : 'Top categories'),
      cats.length > 5 ? h('button', { class: 'link-btn', type: 'button', 'aria-expanded': expanded ? 'true' : 'false', onclick: () => { app.ui.allCats = !expanded; app.render(); } },
        expanded ? 'Show less' : `Show all ${cats.length}`, icon(ICONS.down, 18, { style: expanded ? 'transform: rotate(180deg)' : null })) : null),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '9px' } },
      shown.map((c) => {
        const st = categoryState(counted.get(c.categoryId) ?? 0, budgets.get(c.categoryId) ?? null, app.repo.prefs.warnAt);
        return h('div', null,
          h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' } }, h('span', null, c.name), h('span', { class: 'amount' }, money(c.amount))),
          h('div', { class: 'track', style: { marginTop: '4px', height: '6px' } }, h('span', { class: st === 'over' ? 'danger' : st === 'close' ? 'warn' : '', style: { width: `${Math.max(2, Math.round((c.amount / top) * 100))}%` } })));
      })));
}

export { monthOf };
