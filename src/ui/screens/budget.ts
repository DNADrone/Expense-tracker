import { daysInMonth, monthName } from '../../core/dates.js';
import { formatMoney, formatPlain, parseAmount, percent } from '../../core/money.js';
import { categoryState } from '../../core/warnings.js';
import { ensureYear, setYearSettings, updateCategory } from '../../data/actions.js';
import { App, fab, navBar } from '../app.js';
import { h, type Child } from '../h.js';

export function budgetScreen(app: App): Child {
  const ledger = app.ledger;
  const year = app.thisYear();
  const month = app.thisMonth();
  const cur = ledger.currencyFor(year);
  const money = (v: number, whole = false) => formatMoney(v, cur, { whole });
  const doc = ledger.doc(year);
  if (!doc) {
    return [h('main', { class: 'screen' }, h('h1', null, 'Budget'),
      h('section', { class: 'card' }, h('p', { class: 'small muted', style: { margin: 0 } }, `There is no file for ${year} yet.`),
        h('button', { class: 'btn', type: 'button', onclick: () => app.act(() => ensureYear(app.repo, year)) }, `Start ${year}`))), fab(), navBar(app, 'budget')];
  }
  const totals = ledger.monthTotals(month);
  const budget = ledger.totalBudget(year);
  const pct = budget ? percent(totals.spent, budget) : 0;
  const spentBy = new Map<string, { amount: number; fixedOnly: boolean }>();
  for (const e of totals.entries) {
    if (e.type !== 'expense' || e.amount === null || e.scheduled) continue;
    const s = spentBy.get(e.categoryId) ?? { amount: 0, fixedOnly: true };
    s.amount += e.amount; s.fixedOnly = s.fixedOnly && e.fixed; spentBy.set(e.categoryId, s);
  }
  const cats = ledger.categoriesFor(year, { type: 'expense' })
    .sort((a, b) => (spentBy.get(b.id)?.amount ?? 0) - (spentBy.get(a.id)?.amount ?? 0) || (b.monthlyBudget ?? 0) - (a.monthlyBudget ?? 0) || a.name.localeCompare(b.name));
  const showAll = !!app.ui.budgetAll;
  const shown = showAll ? cats : cats.slice(0, 8);
  const daysLeft = daysInMonth(month) - Number(app.today().slice(8, 10));
  const saved = totals.income - totals.spent;

  const budgetInput = (value: number | null, label: string, onSave: (v: number | null) => Promise<void>) =>
    h('input', { class: 'input small', inputmode: 'decimal', value: value ? formatPlain(value, cur) : '', placeholder: 'No budget', 'aria-label': label, 'data-k': 'b-' + label,
      onchange: (e: Event) => {
        const text = (e.target as HTMLInputElement).value;
        const v = text.trim() ? parseAmount(text, cur) : null;
        if (text.trim() && (v === null || v < 0)) { app.toast('Enter an amount'); return; }
        void app.act(() => onSave(v));
      } });

  return [
    h('main', { class: 'screen' },
      h('header', { class: 'page-head' },
        h('div', null, h('p', { class: 'eyebrow' }, monthName(month)), h('h1', null, 'Budget')),
        h('a', { class: 'link-btn', href: '#/categories' }, 'Manage categories')),
      h('section', { class: 'card', 'aria-label': 'Month total' },
        h('div', { class: 'small muted', style: { display: 'flex', justifyContent: 'space-between' } }, h('span', null, 'Monthly budget'), h('span', null, budget ? `${Math.round(pct)}% used` : '')),
        h('p', { class: 'big-number', style: { fontSize: '1.75rem' } }, budget ? money(budget, true) : 'Not set', budget ? h('span', { class: 'small muted', style: { fontWeight: '500' } }, ' a month') : null),
        budget ? h('div', { class: 'track thick' }, h('span', { class: pct > 100 ? 'danger' : pct >= app.repo.prefs.warnAt ? 'warn' : '', style: { width: `${Math.min(100, pct)}%` } })) : null,
        h('p', { class: 'small muted', style: { margin: 0 } }, budget
          ? `${money(totals.spent)} spent · ${totals.spent > budget ? `${money(totals.spent - budget)} over` : `${money(budget - totals.spent)} left`} · ${daysLeft} day${daysLeft === 1 ? '' : 's'} to go`
          : 'Set a monthly budget for each category below. The total is the sum of them.')),
      h('section', { class: 'card tight', 'aria-labelledby': 'cat-h' },
        h('h2', { id: 'cat-h', style: { padding: '12px 0 4px' } }, 'By category'),
        h('div', { class: 'divided' }, shown.map((c) => {
          const s = spentBy.get(c.id);
          const spent = s?.amount ?? 0;
          const st = categoryState(spent, c.monthlyBudget, app.repo.prefs.warnAt, s?.fixedOnly);
          const p = c.monthlyBudget ? Math.min(100, percent(spent, c.monthlyBudget)) : 0;
          return h('div', { style: { padding: '10px 0', display: 'flex', flexDirection: 'column', gap: '6px' } },
            h('label', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', fontSize: '0.9375rem', fontWeight: '500' } }, c.name,
              budgetInput(c.monthlyBudget, `${c.name} monthly budget`, (v) => updateCategory(app.repo, year, c.id, { monthlyBudget: v }))),
            c.monthlyBudget ? h('div', { class: 'track', style: { height: '6px' } }, h('span', { class: st === 'over' ? 'danger' : st === 'close' ? 'warn' : st === 'paid' ? 'paid' : '', style: { width: `${p}%` } })) : null,
            h('div', { class: 'tiny muted', style: { display: 'flex', justifyContent: 'space-between' } },
              h('span', null, `${money(spent)} spent this month`),
              st === 'over' ? h('span', { style: { color: 'var(--danger)', fontWeight: '600' } }, `+${money(spent - c.monthlyBudget!)} over`)
                : st === 'close' ? h('span', { style: { color: 'var(--warn)', fontWeight: '600' } }, `${Math.round(percent(spent, c.monthlyBudget!))}%`)
                  : st === 'paid' ? h('span', null, 'Fixed · paid') : c.monthlyBudget ? h('span', null, `${Math.round(percent(spent, c.monthlyBudget))}%`) : null));
        }))),
      cats.length > 8 ? h('button', { class: 'link-btn', type: 'button', style: { alignSelf: 'center' }, onclick: () => { app.ui.budgetAll = !showAll; app.render(); } }, showAll ? 'Show fewer' : `Show all ${cats.length} categories`) : null,
      h('section', { class: 'card', 'aria-label': 'Savings goal' },
        h('label', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', fontSize: '0.9375rem', fontWeight: '500' } }, 'Savings goal a month',
          budgetInput(doc.savingsGoal, 'Monthly savings goal', (v) => setYearSettings(app.repo, year, { savingsGoal: v }))),
        doc.savingsGoal ? h('p', { class: 'small', style: { margin: 0, color: saved >= doc.savingsGoal ? 'var(--good)' : 'var(--muted)' } },
          saved >= doc.savingsGoal ? `On track: ${money(saved)} left over so far this month` : `${money(Math.max(0, saved))} left over so far this month`) : null)),
    fab(),
    navBar(app, 'budget'),
  ];
}
