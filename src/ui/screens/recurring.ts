import { compareMonth, monthName, monthShortYear, monthsOfYear, yearOf } from '../../core/dates.js';
import { COMMON_CURRENCIES, formatMoney, formatPlain, parseAmount, symbolFor } from '../../core/money.js';
import { recurringActiveIn, recurringAmountIn } from '../../core/model.js';
import type { Recurring } from '../../core/schema.js';
import { addRecurring, deleteRecurring, findRecurring, updateRecurring } from '../../data/actions.js';
import { App, fab, navBar, segmented, switchControl } from '../app.js';
import { h, icon, ICONS, type Child } from '../h.js';
import { tabs } from './transactions.js';

export function recurringTab(app: App): Child {
  const year = app.thisYear();
  const month = app.thisMonth();
  const doc = app.ledger.doc(year);
  const cur = app.ledger.currencyFor(year);
  const list = (doc?.recurring ?? []).filter((r) => !r.deleted);
  const active = list.filter((r) => compareMonth(r.startMonth, month) <= 0 && (!r.endMonth || compareMonth(r.endMonth, month) >= 0));
  const later = list.filter((r) => compareMonth(r.startMonth, month) > 0);
  const ended = list.filter((r) => r.endMonth && compareMonth(r.endMonth, month) < 0);
  // Payments that start next year and beyond live in later files.
  for (const y of app.ledger.years) if (y > year) for (const r of app.ledger.doc(y)!.recurring) if (!r.deleted && !list.some((x) => x.id === r.id) && !later.some((x) => x.id === r.id)) later.push(r);
  const thisMonthTotal = app.ledger.monthTotals(month).entries.filter((e) => e.source === 'rec' && e.type === 'expense' && e.amount !== null).reduce((s, e) => s + e.amount!, 0);

  const row = (r: Recurring) => {
    const c = app.ledger.category(r.categoryId);
    const rcur = r.currency || cur;
    const when = compareMonth(r.startMonth, month) > 0 ? `starts ${monthShortYear(r.startMonth)}` : r.endMonth && compareMonth(r.endMonth, month) < 0 ? `ended ${monthShortYear(r.endMonth)}` : r.endMonth ? `until ${monthShortYear(r.endMonth)}` : `since ${monthShortYear(r.startMonth)}`;
    const yearCount = monthsOfYear(year).filter((m) => recurringActiveIn(r, m)).reduce((s, m) => s + recurringAmountIn(r, m), 0);
    return h('a', { class: 'entry', href: `#/recurring/${encodeURIComponent(r.id)}?year=${Math.max(year, yearOf(r.startMonth) > year ? yearOf(r.startMonth) : year)}` },
      h('span', { class: 'row-main' },
        h('span', { class: 'row-title' }, r.description || c?.name || 'Recurring payment'),
        h('span', { class: 'row-sub' }, `${c?.name ?? 'Uncategorised'} · ${when} · ${r.paymentMethod}`)),
      h('span', { style: { textAlign: 'right' } },
        h('span', { class: `amount ${c?.type === 'income' ? 'income' : ''}`, style: { display: 'block' } }, formatMoney(r.amount, rcur)),
        h('span', { class: 'tiny muted' }, `${formatMoney(yearCount, rcur, { whole: true })} in ${year}`)));
  };
  const group = (title: string, items: Recurring[]) => items.length ? h('section', null, h('h3', { style: { margin: '0 0 6px' } }, title), h('div', { class: 'list-card' }, items.map(row))) : null;

  return [
    h('main', { class: 'screen' },
      h('h1', null, 'Transactions'),
      tabs('recurring'),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } },
        h('p', { class: 'small muted', style: { margin: 0 } }, 'Counted automatically each month, and shown in the list on their dates'),
        h('a', { class: 'btn', href: `#/recurring/new?year=${year}` }, icon(ICONS.plus, 16), 'Add')),
      h('section', { class: 'card tint', 'aria-label': 'This month', style: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } },
        h('div', null, h('p', { class: 'tiny', style: { margin: 0, color: 'var(--on-tint)' } }, 'This month'), h('p', { class: 'mid-number', style: { fontSize: '1.375rem' } }, formatMoney(thisMonthTotal, cur))),
        h('p', { class: 'small', style: { margin: 0, color: 'var(--on-tint)', textAlign: 'right' } }, `${active.length} active`, h('br'), `${later.length} starting later`)),
      !list.length && !later.length ? h('p', { class: 'empty' }, 'No recurring payments yet. Add rent, a loan, subscriptions or your salary once and they are counted every month.') : null,
      group('Active', active), group('Starting later', later), group('Ended', ended)),
    fab(),
    navBar(app, 'transactions'),
  ];
}

interface RecDraft {
  id: string | null; year: number; description: string; categoryId: string; amountText: string; currency: string;
  startMonth: string; endMonth: string | null; noEnd: boolean; dayOfMonth: number; paymentMethod: string; countsNextMonth: boolean;
}

export function recurringEditScreen(app: App): Child {
  const id = app.route.parts[1] === 'new' ? null : app.route.parts[1];
  const year = Number(app.route.params.get('year')) || app.thisYear();
  const primary = app.ledger.currencyFor(year);
  let d = app.draft.rec as RecDraft | undefined;
  if (!d) {
    const r = id ? findRecurring(app.repo, id, year) ?? [...app.repo.docs.values()].flatMap((x) => x.recurring).find((x) => x.id === id && !x.deleted) ?? null : null;
    if (id && !r) return h('main', { class: 'screen' }, h('p', { class: 'empty' }, 'That recurring payment no longer exists.'), h('a', { class: 'btn', href: '#/transactions/recurring' }, 'Back'));
    const firstExpense = app.ledger.categoriesFor(year, { type: 'expense' })[0];
    d = app.draft.rec = r ? {
      id: r.id, year, description: r.description, categoryId: r.categoryId, amountText: formatPlain(r.amount, r.currency || primary), currency: r.currency || primary,
      startMonth: r.startMonth, endMonth: r.endMonth, noEnd: !r.endMonth, dayOfMonth: r.dayOfMonth || 1, paymentMethod: r.paymentMethod, countsNextMonth: !!r.countsNextMonth,
    } : {
      id: null, year, description: '', categoryId: firstExpense?.id ?? '', amountText: '', currency: primary, startMonth: app.thisMonth(), endMonth: null, noEnd: true,
      dayOfMonth: 1, paymentMethod: 'Direct debit', countsNextMonth: false,
    };
  }
  const draft = d;
  const set = (p: Partial<RecDraft>, rerender = true) => { Object.assign(draft, p); if (rerender) app.render(); };
  const cats = app.ledger.categoriesFor(year, { includeArchived: false });
  const cat = app.ledger.category(draft.categoryId);
  const endInfo = !draft.noEnd && draft.endMonth ? `Counted up to and including ${monthName(draft.endMonth)}, then moved to Ended. Months already counted don't change.` : 'Counted every month until you set an end month.';

  const save = async () => {
    const amount = parseAmount(draft.amountText, draft.currency);
    if (amount === null || amount <= 0) { app.toast('Enter the monthly amount'); return; }
    if (!draft.categoryId) { app.toast('Choose a category'); return; }
    if (!draft.noEnd && draft.endMonth && compareMonth(draft.endMonth, draft.startMonth) < 0) { app.toast('The end month is before the start month'); return; }
    const input = {
      description: draft.description.trim(), categoryId: draft.categoryId, amount, currency: draft.currency === primary ? null : draft.currency,
      startMonth: draft.startMonth, endMonth: draft.noEnd ? null : draft.endMonth, dayOfMonth: Math.min(28, Math.max(1, draft.dayOfMonth)),
      paymentMethod: draft.paymentMethod, countsNextMonth: cat?.type === 'income' ? draft.countsNextMonth : false,
    };
    await app.act(async () => {
      if (draft.id) await updateRecurring(app.repo, draft.id, Math.min(year, yearOf(draft.startMonth)), input);
      else await addRecurring(app.repo, input, app.repo.docs.has(yearOf(input.startMonth)) ? Math.min(year, yearOf(input.startMonth)) : year);
    });
    app.toast(draft.id ? 'Recurring payment updated' : 'Recurring payment added');
    app.go('#/transactions/recurring');
  };

  const remove = async () => {
    const ok = await app.confirm('Delete this payment?', 'Deleting also removes it from past months, so totals for those months change. To stop it from now on, set an end month instead.', 'Delete payment', { danger: true });
    if (!ok) return;
    await app.act(() => deleteRecurring(app.repo, draft.id!));
    app.toast('Recurring payment deleted');
    app.go('#/transactions/recurring');
  };

  return [
    h('main', { class: 'screen no-nav' },
      h('header', { class: 'top-bar' },
        h('a', { class: 'icon-btn', href: '#/transactions/recurring', 'aria-label': 'Close' }, icon(ICONS.close, 22)),
        h('h1', null, draft.id ? 'Edit recurring payment' : 'New recurring payment'),
        h('span', { style: { width: '44px' } })),
      h('div', { class: 'field' }, h('label', { for: 'rdesc' }, 'Name'),
        h('input', { id: 'rdesc', class: 'input', value: draft.description, placeholder: cat?.name ?? 'e.g. Rent', 'data-k': 'rdesc', oninput: (e: Event) => { draft.description = (e.target as HTMLInputElement).value; } })),
      h('div', { class: 'field' }, h('label', { for: 'rcat' }, 'Category'),
        h('select', { id: 'rcat', class: 'input', onchange: (e: Event) => set({ categoryId: (e.target as HTMLSelectElement).value }) },
          h('optgroup', { label: 'Expenses' }, cats.filter((c) => c.type === 'expense').map((c) => h('option', { value: c.id, selected: c.id === draft.categoryId }, c.name))),
          h('optgroup', { label: 'Income' }, cats.filter((c) => c.type === 'income').map((c) => h('option', { value: c.id, selected: c.id === draft.categoryId }, c.name))))),
      h('div', { class: 'field' }, h('label', { for: 'ramt' }, 'Monthly amount'),
        h('div', { style: { display: 'flex', gap: '8px' } },
          h('select', { class: 'input', style: { width: 'auto' }, 'aria-label': 'Currency', onchange: (e: Event) => set({ currency: (e.target as HTMLSelectElement).value }) },
            [primary, ...COMMON_CURRENCIES.filter((c) => c !== primary)].map((c) => h('option', { value: c, selected: c === draft.currency }, `${symbolFor(c).trim()} ${c}`))),
          h('input', { id: 'ramt', class: 'input', inputmode: 'decimal', value: draft.amountText, 'data-k': 'ramt', placeholder: '0.00', oninput: (e: Event) => { draft.amountText = (e.target as HTMLInputElement).value; } })),
        draft.currency !== primary ? h('span', { class: 'tiny muted' }, `Converted to ${primary} each month at the rate for the first working day of the month.`) : null),
      h('div', { class: 'grid2' },
        h('div', { class: 'field' }, h('label', { for: 'rstart' }, 'Starts'),
          h('input', { id: 'rstart', class: 'input', type: 'month', value: draft.startMonth, onchange: (e: Event) => set({ startMonth: (e.target as HTMLInputElement).value || draft.startMonth }) })),
        h('div', { class: 'field' }, h('label', { for: 'rday' }, 'Day of the month'),
          h('input', { id: 'rday', class: 'input', type: 'number', min: 1, max: 28, value: draft.dayOfMonth, onchange: (e: Event) => set({ dayOfMonth: Number((e.target as HTMLInputElement).value) || 1 }, false) }))),
      h('section', { class: 'card', 'aria-labelledby': 'end-h' },
        h('h2', { id: 'end-h' }, 'Ends'),
        segmented('Ends', [{ value: 'none', label: 'No end date' }, { value: 'month', label: 'Ends in a month' }], draft.noEnd ? 'none' : 'month', (v) => set({ noEnd: v === 'none', endMonth: v === 'month' ? (draft.endMonth ?? app.thisMonth()) : draft.endMonth })),
        !draft.noEnd ? h('div', { class: 'field' }, h('label', { for: 'rend' }, 'Last month it applies'),
          h('input', { id: 'rend', class: 'input', type: 'month', value: draft.endMonth ?? app.thisMonth(), onchange: (e: Event) => set({ endMonth: (e.target as HTMLInputElement).value || null }) })) : null,
        h('p', { class: 'small muted', style: { margin: 0 } }, endInfo)),
      h('div', { class: 'field' }, h('label', { for: 'rpay' }, 'Paid by'),
        h('select', { id: 'rpay', class: 'input', onchange: (e: Event) => set({ paymentMethod: (e.target as HTMLSelectElement).value }, false) },
          ['Direct debit', 'Standing order', 'Card', 'Bank transfer', 'Cash'].map((m) => h('option', { value: m, selected: m === draft.paymentMethod }, m)))),
      cat?.type === 'income' ? h('div', { class: 'check-row' },
        h('span', null, h('span', { style: { display: 'block', fontWeight: '500' } }, 'Counts towards next month'), h('span', { class: 'tiny muted' }, 'For pay that arrives near the end of the month')),
        switchControl('Counts towards next month', draft.countsNextMonth, (v) => set({ countsNextMonth: v }))) : null,
      draft.id ? h('button', { class: 'btn block danger', type: 'button', onclick: remove }, icon(ICONS.trash, 18), 'Delete payment') : null,
      draft.id ? h('p', { class: 'tiny muted', style: { margin: 0, textAlign: 'center' } }, 'Deleting removes it from past months too. Setting an end month is usually better.') : null),
    h('div', { class: 'footer-action' }, h('button', { class: 'btn block', type: 'button', onclick: save }, draft.id ? 'Save changes' : 'Add recurring payment')),
  ];
}
