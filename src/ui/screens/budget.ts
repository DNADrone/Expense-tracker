import { daysInMonth, monthName } from '../../core/dates.js';
import { formatMoney, formatPlain, parseAmount, percent } from '../../core/money.js';
import { categoryState } from '../../core/warnings.js';
import { ensureYear, setYearSettings, updateCategory } from '../../data/actions.js';
import { App, fab, navBar, switchControl } from '../app.js';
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
  const setByYou = ledger.totalBudget(year);
  const budget = ledger.monthBudget(month);
  const used = totals.spent;
  const pct = budget ? percent(used, budget) : 0;
  const spentBy = ledger.budgetSpentByCategory(month);
  // Recurring payments this month per category (paid or still to come): added to the month's budget automatically.
  const recurringBy = new Map<string, number>();
  for (const e of totals.entries) if (e.type === 'expense' && e.source === 'rec' && e.amount !== null) recurringBy.set(e.categoryId, (recurringBy.get(e.categoryId) ?? 0) + e.amount);
  const all = ledger.categoriesFor(year, { type: 'expense' });
  const isOn = (c: { monthlyBudget: number | null }) => c.monthlyBudget !== null && c.monthlyBudget !== undefined;
  const sortBy = (a: typeof all[number], b: typeof all[number]) => (spentBy.get(b.id) ?? 0) - (spentBy.get(a.id) ?? 0) || (b.monthlyBudget ?? 0) - (a.monthlyBudget ?? 0) || a.name.localeCompare(b.name);
  const budgeted = all.filter(isOn).sort(sortBy);
  const notBudgeted = all.filter((c) => !isOn(c)).sort((a, b) => (recurringBy.has(a.id) ? 1 : 0) - (recurringBy.has(b.id) ? 1 : 0) || sortBy(a, b));
  const showOff = !!app.ui.budgetAll;
  const daysLeft = daysInMonth(month) - Number(app.today().slice(8, 10));
  const saved = totals.income - totals.spent;

  const budgetInput = (value: number | null, label: string, onSave: (v: number | null) => Promise<void>, placeholder = 'No budget') =>
    h('input', { class: 'input small', inputmode: 'decimal', value: value ? formatPlain(value, cur) : '', placeholder, 'aria-label': label, 'data-k': 'b-' + label,
      onchange: (e: Event) => {
        const text = (e.target as HTMLInputElement).value;
        const v = text.trim() ? parseAmount(text, cur) : null;
        if (text.trim() && (v === null || v < 0)) { app.toast('Enter an amount'); return; }
        void app.act(() => onSave(v));
      } });
  const setOn = (id: string, on: boolean) => app.act(async () => {
    await updateCategory(app.repo, year, id, { monthlyBudget: on ? 0 : null });
    if (on) app.ui.focusBudget = id;
  });
  const recurringNote = (id: string) => recurringBy.get(id) ? h('span', null, `+ ${money(recurringBy.get(id)!)} recurring, budgeted automatically`) : null;

  const budgetedRow = (c: typeof all[number]) => {
    const spent = spentBy.get(c.id) ?? 0;
    const st = categoryState(spent, c.monthlyBudget, app.repo.prefs.warnAt);
    const p = c.monthlyBudget ? Math.min(100, percent(spent, c.monthlyBudget)) : 0;
    const input = budgetInput(c.monthlyBudget || null, `${c.name} monthly budget`, (v) => updateCategory(app.repo, year, c.id, { monthlyBudget: v ?? 0 }), 'Amount');
    if (app.ui.focusBudget === c.id) { delete app.ui.focusBudget; queueMicrotask(() => (input as HTMLInputElement).focus()); }
    return h('div', { style: { padding: '10px 0', display: 'flex', flexDirection: 'column', gap: '6px' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9375rem', fontWeight: '500' } },
        switchControl(`Budget ${c.name}`, true, (v) => { void setOn(c.id, v); }),
        h('span', { style: { flex: '1', minWidth: '0' } }, c.name), input),
      c.monthlyBudget ? h('div', { class: 'track', style: { height: '6px' } }, h('span', { class: st === 'over' ? 'danger' : st === 'close' ? 'warn' : '', style: { width: `${p}%` } })) : null,
      h('div', { class: 'tiny muted', style: { display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
        h('span', null, `${money(spent)} spent this month`), recurringNote(c.id),
        !c.monthlyBudget ? h('span', null, 'Enter an amount')
          : st === 'over' ? h('span', { style: { color: 'var(--danger)', fontWeight: '600' } }, `+${money(spent - c.monthlyBudget)} over`)
            : h('span', { style: st === 'close' ? { color: 'var(--warn)', fontWeight: '600' } : {} }, `${Math.round(percent(spent, c.monthlyBudget))}%`)));
  };
  const offRow = (c: typeof all[number]) => {
    const rec = recurringBy.get(c.id);
    const spent = spentBy.get(c.id) ?? 0;
    return h('div', { style: { padding: '10px 0', display: 'flex', alignItems: 'center', gap: '10px' } },
      switchControl(`Budget ${c.name}`, false, (v) => { void setOn(c.id, v); }),
      h('div', { style: { flex: '1', minWidth: '0' } },
        h('p', { style: { margin: 0, fontSize: '0.9375rem', fontWeight: '500' } }, c.name),
        h('p', { class: 'tiny muted', style: { margin: 0 } }, rec ? `${money(rec)} recurring this month · included in the budget automatically` : spent ? `${money(spent)} spent this month, no budget of its own` : 'No budget of its own')));
  };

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
          ? `${money(used)} spent · ${used > budget ? `${money(used - budget)} over` : `${money(budget - used)} left`} · ${daysLeft} day${daysLeft === 1 ? '' : 's'} to go`
          : 'Switch on the categories you want to budget for, and give each an amount.'),
        budget ? h('div', { class: 'tiny muted', style: { display: 'flex', flexDirection: 'column', gap: '2px', borderTop: '1px solid var(--divider)', paddingTop: '8px' } },
          h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', null, 'Budgets you set'), h('span', { class: 'amount' }, money(setByYou))),
          h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', null, 'Recurring payments, added automatically'), h('span', { class: 'amount' }, money(totals.recurringTotal)))) : null),
      h('section', { class: 'card tight', 'aria-labelledby': 'cat-h' },
        h('h2', { id: 'cat-h', style: { padding: '12px 0 4px' } }, 'Budgeted categories'),
        budgeted.length ? h('div', { class: 'divided' }, budgeted.map(budgetedRow))
          : h('p', { class: 'small muted', style: { margin: '0 0 12px' } }, 'None yet. Switch one on below.')),
      h('section', { class: 'card tight', 'aria-labelledby': 'off-h' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0 4px' } },
          h('h2', { id: 'off-h', style: { margin: 0 } }, 'Not budgeted'), h('span', { class: 'small muted' }, String(notBudgeted.length))),
        h('p', { class: 'tiny muted', style: { margin: '0 0 4px' } }, "Rent, loans and bills don't need a budget: their recurring payments are added to the month's budget automatically. Spending here still counts."),
        h('div', { class: 'divided' }, (showOff ? notBudgeted : notBudgeted.slice(0, 6)).map(offRow))),
      notBudgeted.length > 6 ? h('button', { class: 'link-btn', type: 'button', style: { alignSelf: 'center' }, onclick: () => { app.ui.budgetAll = !showOff; app.render(); } }, showOff ? 'Show fewer' : `Show all ${notBudgeted.length}`) : null,
      h('section', { class: 'card', 'aria-label': 'Savings goal' },
        h('label', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', fontSize: '0.9375rem', fontWeight: '500' } }, 'Savings goal a month',
          budgetInput(doc.savingsGoal, 'Monthly savings goal', (v) => setYearSettings(app.repo, year, { savingsGoal: v }))),
        doc.savingsGoal ? h('p', { class: 'small', style: { margin: 0, color: saved >= doc.savingsGoal ? 'var(--good)' : 'var(--muted)' } },
          saved >= doc.savingsGoal ? `On track: ${money(saved)} left over so far this month` : `${money(Math.max(0, saved))} left over so far this month`) : null)),
    fab(),
    navBar(app, 'budget'),
  ];
}
