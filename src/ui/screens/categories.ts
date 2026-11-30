import { monthOf } from '../../core/dates.js';
import { formatMoney, formatPlain, parseAmount } from '../../core/money.js';
import type { Category, CategoryType } from '../../core/schema.js';
import { addCategory, categoryInUse, deleteCategory, updateCategory } from '../../data/actions.js';
import { App, segmented, topBar } from '../app.js';
import { h, icon, ICONS, type Child } from '../h.js';

interface NewDraft { name: string; budget: string; type: CategoryType; }

export function categoriesScreen(app: App): Child {
  const year = app.thisYear();
  const cur = app.ledger.currencyFor(year);
  const all = app.ledger.categoriesFor(year, { includeArchived: true });
  const d: NewDraft = (app.draft.newCat as NewDraft | undefined) ?? (app.draft.newCat = { name: '', budget: '', type: (app.route.params.get('new') === 'income' ? 'income' : 'expense') as CategoryType }) as NewDraft;
  const isNew = (c: Category) => app.repo.device.newCategories[c.id] === monthOf(app.today());

  const add = async () => {
    const name = d.name.trim();
    if (!name) { app.toast('Give the category a name'); return; }
    if (all.some((c) => !c.deleted && c.name.toLowerCase() === name.toLowerCase())) { app.toast('There is already a category with that name'); return; }
    const budget = d.budget.trim() ? parseAmount(d.budget, cur) : null;
    await app.act(() => addCategory(app.repo, year, name, d.type as CategoryType, budget));
    app.draft.newCat = { name: '', budget: '', type: d.type };
    app.toast(`${name} added`);
    app.render();
  };

  const edit = (c: Category) => {
    let name = c.name, budget = c.monthlyBudget ? formatPlain(c.monthlyBudget, cur) : '';
    const inUse = categoryInUse(app.repo, c.id);
    app.sheet((close) => [
      h('h2', null, c.name),
      h('div', { class: 'field' }, h('label', { for: 'cname' }, 'Name'), h('input', { id: 'cname', class: 'input', value: name, oninput: (e: Event) => { name = (e.target as HTMLInputElement).value; } })),
      c.type === 'expense' ? h('div', { class: 'field' }, h('label', { for: 'cbud' }, 'Monthly budget'), h('input', { id: 'cbud', class: 'input', inputmode: 'decimal', value: budget, placeholder: 'No budget', oninput: (e: Event) => { budget = (e.target as HTMLInputElement).value; } })) : null,
      c.type === 'income' && c.nextMonthFromDay ? h('p', { class: 'small muted', style: { margin: 0 } }, `Paid from the ${c.nextMonthFromDay}th counts towards the next month.`,
        h('button', { class: 'link-btn', type: 'button', onclick: async () => { close(); await app.act(() => updateCategory(app.repo, year, c.id, { nextMonthFromDay: null })); } }, 'Turn off')) : null,
      h('div', { class: 'actions' },
        h('button', { class: 'btn block', type: 'button', onclick: async () => {
          if (!name.trim()) { app.toast('Give the category a name'); return; }
          const b = budget.trim() ? parseAmount(budget, cur) : null;
          close(); await app.act(() => updateCategory(app.repo, year, c.id, { name: name.trim(), monthlyBudget: c.type === 'expense' ? b : c.monthlyBudget }));
        } }, 'Save'),
        h('button', { class: 'btn block secondary', type: 'button', onclick: async () => { close(); await app.act(() => updateCategory(app.repo, year, c.id, { archived: !c.archived })); app.toast(c.archived ? `${c.name} is back in the entry form` : `${c.name} archived. Its history is kept.`); } }, c.archived ? 'Unarchive' : 'Archive'),
        !inUse ? h('button', { class: 'btn block danger', type: 'button', onclick: async () => { close(); await app.act(() => deleteCategory(app.repo, year, c.id)); } }, 'Delete') : h('p', { class: 'tiny muted', style: { margin: 0, textAlign: 'center' } }, 'This category has entries, so it can be archived but not deleted.')),
    ], c.name);
  };

  const list = (type: CategoryType) => {
    const items = all.filter((c) => c.type === type).sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name));
    return h('section', null,
      h('h3', { style: { margin: '0 0 6px' } }, `${type === 'expense' ? 'Expense' : 'Income'} · ${items.filter((c) => !c.archived).length}`),
      h('div', { class: 'list-card' }, items.map((c) => h('button', { class: 'entry', type: 'button', onclick: () => edit(c) },
        h('span', { class: 'row-main' }, h('span', { class: 'row-title', style: c.archived ? { color: 'var(--muted)' } : {} }, c.name, isNew(c) ? [' ', h('span', { class: 'badge info' }, 'New')] : null, c.archived ? [' ', h('span', { class: 'badge' }, 'Archived')] : null)),
        h('span', { class: 'small muted' }, type === 'expense' ? (c.monthlyBudget ? `${formatMoney(c.monthlyBudget, cur, { whole: true })} a month` : 'No budget') : (c.nextMonthFromDay ? `Next month from the ${c.nextMonthFromDay}th` : ''))))));
  };

  return h('main', { class: 'screen' },
    topBar('Categories', '#/budget'),
    h('section', { class: 'card', 'aria-labelledby': 'new-h' },
      h('h2', { id: 'new-h' }, 'New category'),
      h('div', { class: 'field' }, h('label', { for: 'nname' }, 'Name'),
        h('input', { id: 'nname', class: 'input', value: d.name, placeholder: 'e.g. Pets', 'data-k': 'nname', maxlength: 40, oninput: (e: Event) => { d.name = (e.target as HTMLInputElement).value; } })),
      segmented('Type', [{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }], d.type, (t) => { d.type = t; app.render(); }),
      d.type === 'expense' ? h('div', { class: 'field' }, h('label', { for: 'nbud' }, 'Monthly budget (optional)'),
        h('input', { id: 'nbud', class: 'input', inputmode: 'decimal', value: d.budget, placeholder: 'No budget', 'data-k': 'nbud', oninput: (e: Event) => { d.budget = (e.target as HTMLInputElement).value; } })) : null,
      h('button', { class: 'btn', type: 'button', onclick: add }, icon(ICONS.plus, 16), 'Add category')),
    list('expense'), list('income'),
    h('p', { class: 'tiny muted', style: { margin: 0, lineHeight: '1.45' } }, 'Archived categories disappear from the entry form but keep their history. Rename freely: entries follow the category, not its name.'));
}
