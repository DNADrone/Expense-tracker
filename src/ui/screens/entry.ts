import { addMonths, dateLong, dayOfMonth, monthName, monthOf, yearOf } from '../../core/dates.js';
import { COMMON_CURRENCIES, convertMinor, formatMoney, formatPlain, parseAmount, symbolFor } from '../../core/money.js';
import { RATE_SOURCE } from '../../core/currency.js';
import type { Category, CategoryType } from '../../core/schema.js';
import { crossingMessage } from '../../core/warnings.js';
import { Ledger } from '../../core/model.js';
import { celebrateExpense, celebrateIncome } from '../celebrate.js';
import type { Transaction } from '../../core/schema.js';
import { addTransaction, deleteTransaction, findTransaction, undoDelete, updateCategory, updateTransaction, type TransactionInput } from '../../data/actions.js';
import { App, segmented } from '../app.js';
import { h, icon, ICONS } from '../h.js';

interface Draft {
  kind: CategoryType;
  amountText: string;
  currency: string;
  date: string;
  categoryId: string;
  paymentMethod: string;
  fixed: boolean;
  note: string;
  countsNext: boolean;
  rule: boolean;
  rate: { rate: number; date: string } | null;
  ownRate: string | null;
  rateError: string | null;
  converting: boolean;
  editingId: string | null;
  saving: boolean;
}

function primaryFor(app: App, date: string): string { return app.ledger.currencyFor(yearOf(date)); }

function categoriesFor(app: App, kind: CategoryType, date: string): Category[] {
  return app.ledger.categoriesFor(yearOf(date), { type: kind }).length ? app.ledger.categoriesFor(yearOf(date), { type: kind }) : app.ledger.categoriesFor(app.thisYear(), { type: kind });
}

function initDraft(app: App): Draft {
  const editId = app.route.name === 'edit' ? app.route.parts[1] : null;
  if (editId) {
    const found = findTransaction(app.repo, editId);
    if (found) {
      const t = found.t;
      const c = app.ledger.category(t.categoryId);
      const primary = primaryFor(app, t.date);
      const orig = t.original;
      return {
        kind: c?.type ?? 'expense', amountText: orig ? formatPlain(orig.amount, orig.currency) : t.amount !== null ? formatPlain(t.amount, primary) : '',
        currency: orig?.currency ?? primary, date: t.date, categoryId: t.categoryId, paymentMethod: t.paymentMethod, fixed: t.fixed, note: t.description,
        countsNext: !!t.countsIn && t.countsIn !== monthOf(t.date), rule: !!c?.nextMonthFromDay,
        rate: orig?.rate ? { rate: orig.rate, date: orig.rateDate ?? t.date } : null, ownRate: orig?.rate && orig.source !== RATE_SOURCE ? String(orig.rate) : null,
        rateError: null, converting: false, editingId: editId, saving: false,
      };
    }
  }
  const kind: CategoryType = app.route.params.get('type') === 'income' ? 'income' : 'expense';
  return freshDraft(app, kind, app.route.params.get('date') || app.today());
}

function freshDraft(app: App, kind: CategoryType, date: string): Draft {
  const cats = categoriesFor(app, kind, date);
  const recent = app.repo.device.recentCategories.find((id) => cats.some((c) => c.id === id));
  // No recent pick yet: prefer an everyday category (Groceries) over ones that recurring payments already cover (Rent).
  const doc = app.ledger.doc(Number(date.slice(0, 4)));
  const covered = new Set((doc?.recurring ?? []).filter((r) => !r.deleted).map((r) => r.categoryId));
  const everyday = cats.find((c) => c.id === 'cat_groceries') ?? cats.find((c) => !covered.has(c.id));
  const categoryId = recent ?? everyday?.id ?? cats[0]?.id ?? '';
  const cat = cats.find((c) => c.id === categoryId);
  return {
    kind, amountText: '', currency: primaryFor(app, date), date, categoryId,
    paymentMethod: kind === 'income' ? app.repo.device.lastIncomePaymentMethod : app.repo.device.lastPaymentMethod,
    fixed: false, note: '', countsNext: !!(cat?.nextMonthFromDay && dayOfMonth(date) >= cat.nextMonthFromDay), rule: !!cat?.nextMonthFromDay,
    rate: null, ownRate: null, rateError: null, converting: false, editingId: null, saving: false,
  };
}

export function entryScreen(app: App) {
  const d = (app.draft.entry as Draft | undefined) ?? (app.draft.entry = initDraft(app));
  const editing = !!d.editingId;
  if (editing && !findTransaction(app.repo, d.editingId!)) return h('main', { class: 'screen' }, h('p', { class: 'empty' }, 'That entry no longer exists.'), h('a', { class: 'btn', href: '#/transactions' }, 'Back to transactions'));
  const primary = primaryFor(app, d.date);
  const cats = categoriesFor(app, d.kind, d.date);
  const cat = cats.find((c) => c.id === d.categoryId) ?? app.ledger.category(d.categoryId);
  const foreign = d.currency !== primary;
  const amount = parseAmount(d.amountText, d.currency);
  const effectiveRate = d.ownRate ? Number(d.ownRate) : d.rate?.rate ?? null;
  const converted = foreign && amount !== null && effectiveRate && effectiveRate > 0 ? convertMinor(amount, d.currency, primary, effectiveRate) : null;
  const set = (patch: Partial<Draft>, rerender = true) => { Object.assign(d, patch); if (rerender) app.render(); };
  const nextMonth = addMonths(monthOf(d.date), 1);
  const recent = app.repo.device.recentCategories.map((id) => cats.find((c) => c.id === id)).filter((c): c is Category => !!c).slice(0, 3);
  const sorted = [...cats].sort((a, b) => a.name.localeCompare(b.name));
  const title = editing ? (d.kind === 'income' ? 'Edit income' : 'Edit expense') : (d.kind === 'income' ? 'Add income' : 'Add expense');

  const fetchRate = async () => {
    const amount = parseAmount(d.amountText, d.currency);
    if (amount === null) { set({ rateError: 'Enter an amount first' }); return; }
    set({ converting: true, rateError: null });
    try { const r = await app.rates.get(d.currency, primary, d.date); set({ rate: { rate: r.rate, date: r.date }, ownRate: null, converting: false }); app.invalidate(); }
    catch (e) { set({ rateError: (e as Error).message, converting: false }); }
  };

  const save = async () => {
    if (d.saving) return;
    const amount = parseAmount(d.amountText, d.currency);
    const effectiveRate = d.ownRate ? Number(d.ownRate) : d.rate?.rate ?? null;
    if (amount === null || amount <= 0) { set({ rateError: null }); app.toast('Enter an amount'); return; }
    if (!d.categoryId) { app.toast('Choose a category'); return; }
    set({ saving: true }, false);
    let amt: number | null = amount;
    let original = null;
    if (foreign) {
      let rate = effectiveRate;
      let rateDate = d.ownRate ? d.date : d.rate?.date ?? null;
      if (!rate) {
        try { const r = await app.rates.get(d.currency, primary, d.date); rate = r.rate; rateDate = r.date; } catch { rate = null; }
      }
      amt = rate ? convertMinor(amount, d.currency, primary, rate) : null;
      original = { amount, currency: d.currency, rate: rate ?? null, rateDate: rate ? rateDate : null, source: rate ? (d.ownRate ? 'Entered by hand' : RATE_SOURCE) : null };
    }
    const input: TransactionInput = {
      date: d.date, countsIn: d.kind === 'income' && d.countsNext ? nextMonth : null, description: d.note, categoryId: d.categoryId,
      amount: amt, paymentMethod: d.paymentMethod, fixed: d.kind === 'income' ? false : d.fixed, original,
    };
    const before = new Ledger(new Map(app.repo.docs), app.today(), app.rates.lookup);
    let added: Transaction | null = null;
    await app.act(async () => {
      if (d.editingId) await updateTransaction(app.repo, d.editingId, input); else added = await addTransaction(app.repo, input);
      if (d.kind === 'income' && cat) {
        const want = d.rule ? (cat.nextMonthFromDay || Math.min(dayOfMonth(d.date), 28)) : null;
        if ((cat.nextMonthFromDay ?? null) !== want) await updateCategory(app.repo, yearOf(d.date), cat.id, { nextMonthFromDay: want });
      }
    });
    const msg = d.kind === 'expense' ? crossingMessage(before, app.ledger, input.countsIn || monthOf(input.date), input.categoryId, app.repo.prefs.warnAt) : null;
    app.back('#/');
    // A new entry plays a little animation picked from its category (with Undo); edits get the usual toast.
    if (added && amt !== null && d.kind === 'expense') celebrateExpense(app, added, msg);
    else if (added && amt !== null && d.kind === 'income') celebrateIncome(app, added);
    else app.toast(msg ?? (amt === null ? 'Saved. It will be converted when you are online.' : editing ? 'Changes saved' : 'Saved'));
  };

  const remove = async () => {
    const id = d.editingId!;
    await app.act(() => deleteTransaction(app.repo, id));
    app.toast('Entry deleted', { label: 'Undo', run: () => { void app.act(() => undoDelete(app.repo, id)); } });
    app.back('#/transactions');
  };

  return [
    h('main', { class: 'screen no-nav' },
      h('header', { class: 'top-bar' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => app.back('#/') }, icon(ICONS.close, 22)),
        h('h1', null, title),
        editing ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Delete this entry', onclick: remove }, icon(ICONS.trash, 20)) : h('span', { style: { width: '44px' } })),
      !editing ? segmented('Entry type', [{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }], d.kind, (k) => {
        const fresh = freshDraft(app, k, d.date);
        set({ ...fresh, amountText: d.amountText, currency: d.currency, note: d.note, date: d.date });
      }) : null,

      h('section', { class: 'card', 'aria-label': 'Amount' },
        h('label', { for: 'amount', class: 'small muted' }, 'Amount'),
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
          h('select', { class: 'input', style: { width: 'auto', fontWeight: '600' }, 'aria-label': 'Currency', onchange: (e: Event) => set({ currency: (e.target as HTMLSelectElement).value, rate: null, ownRate: null, rateError: null }) },
            [primary, ...COMMON_CURRENCIES.filter((c) => c !== primary)].map((c) => h('option', { value: c, selected: c === d.currency }, `${symbolFor(c).trim()} ${c}`))),
          h('input', { id: 'amount', class: 'input big', inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00', value: d.amountText, 'data-k': 'amount',
            style: d.kind === 'income' ? { color: 'var(--good)' } : {},
            oninput: (e: Event) => { const v = (e.target as HTMLInputElement).value; const hadRate = !!d.rate; d.amountText = v; if (foreign && hadRate) app.render(); } })),
        foreign ? h('div', { class: 'convert-box' },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
            h('span', null, converted !== null ? [h('strong', null, formatMoney(converted, primary)), ` in ${primary}`] : `Convert to ${symbolFor(primary).trim()}`),
            h('button', { class: 'btn', type: 'button', style: { minHeight: '36px' }, disabled: d.converting, onclick: fetchRate }, d.converting ? 'Converting…' : d.rate ? 'Refresh' : 'Convert')),
          d.rate && !d.ownRate ? h('span', null, `Rate ${d.rate.rate} from ${dateLong(d.rate.date)}${d.rate.date !== d.date ? ` (the latest before ${dateLong(d.date)})` : ''}`) : null,
          d.rateError ? h('span', { style: { color: 'var(--danger)' } }, d.rateError) : null,
          d.ownRate !== null
            ? h('label', { class: 'small', style: { display: 'flex', alignItems: 'center', gap: '8px' } }, `1 ${d.currency} =`,
              h('input', { class: 'input small', inputmode: 'decimal', value: d.ownRate, 'data-k': 'ownRate', 'aria-label': 'Your own rate', oninput: (e: Event) => { d.ownRate = (e.target as HTMLInputElement).value; } }), primary,
              h('button', { class: 'link-btn', type: 'button', onclick: () => set({}) }, 'Apply'))
            : h('button', { class: 'link-btn', type: 'button', style: { alignSelf: 'flex-start', padding: 0 }, onclick: () => set({ ownRate: d.rate ? String(d.rate.rate) : '' }) }, 'Use my own rate'),
          !d.rate && !d.ownRate ? h('span', null, 'Offline? Save anyway: it will be converted at that day’s rate when you’re back online.') : null) : null),

      h('div', { class: 'grid2' },
        h('div', { class: 'field' }, h('label', { for: 'date' }, d.kind === 'income' ? 'Date paid' : 'Date'),
          h('input', { id: 'date', class: 'input', type: 'date', value: d.date, 'data-k': 'date', required: true, onchange: (e: Event) => {
            const v = (e.target as HTMLInputElement).value || app.today();
            const c = cats.find((x) => x.id === d.categoryId);
            set({ date: v, rate: null, countsNext: d.kind === 'income' && !!c?.nextMonthFromDay && dayOfMonth(v) >= c.nextMonthFromDay ? true : d.countsNext });
          } })),
        h('div', { class: 'field' }, h('label', { for: 'category' }, d.kind === 'income' ? 'Income type' : 'Category'),
          h('select', { id: 'category', class: 'input', onchange: (e: Event) => {
            const v = (e.target as HTMLSelectElement).value;
            if (v === '__new') { app.go(`#/categories?new=${d.kind}`); return; }
            const c = cats.find((x) => x.id === v);
            set({ categoryId: v, rule: !!c?.nextMonthFromDay, countsNext: d.kind === 'income' && !!c?.nextMonthFromDay && dayOfMonth(d.date) >= c.nextMonthFromDay });
          } },
            recent.length > 2 && d.kind === 'expense' ? [
              h('optgroup', { label: 'Recent' }, recent.map((c) => h('option', { value: c.id, selected: c.id === d.categoryId }, c.name))),
              h('optgroup', { label: 'All categories' }, sorted.map((c) => h('option', { value: c.id, selected: c.id === d.categoryId && !recent.some((r) => r.id === c.id) }, c.name))),
            ] : sorted.map((c) => h('option', { value: c.id, selected: c.id === d.categoryId }, c.name)),
            cat && !cats.some((c) => c.id === cat.id) ? h('option', { value: cat.id, selected: true }, `${cat.name} (archived)`) : null,
            h('option', { value: '__new' }, '+ New category…')))),

      h('fieldset', { style: { border: 0, margin: 0, padding: 0 } },
        h('legend', { class: 'small muted', style: { marginBottom: '8px', padding: 0 } }, d.kind === 'income' ? 'Received by' : 'Paid by'),
        segmented(d.kind === 'income' ? 'Received by' : 'Paid by', ['Card', 'Cash', 'Bank transfer'].map((m) => ({ value: m, label: m })), ['Card', 'Cash', 'Bank transfer'].includes(d.paymentMethod) ? d.paymentMethod : 'Bank transfer', (m) => set({ paymentMethod: m }))),

      d.kind === 'expense' ? h('label', { class: 'check-row' },
        h('span', null, h('span', { style: { display: 'block', fontWeight: '500' } }, 'One-off or fixed bill'),
          h('span', { class: 'tiny muted', style: { display: 'block', marginTop: '2px', lineHeight: '1.4' } }, 'e.g. insurance or a course fee. Not used to predict the rest of the month')),
        h('input', { type: 'checkbox', checked: d.fixed, onchange: (e: Event) => set({ fixed: (e.target as HTMLInputElement).checked }, false) })) : null,

      d.kind === 'income' ? h('section', { class: 'card', 'aria-labelledby': 'counts-h' },
        h('h2', { id: 'counts-h' }, 'Counts towards'),
        segmented('Counts towards', [{ value: 'same', label: monthName(monthOf(d.date)) }, { value: 'next', label: monthName(nextMonth) }], d.countsNext ? 'next' : 'same', (v) => set({ countsNext: v === 'next' })),
        h('p', { class: 'small', style: { margin: 0, lineHeight: '1.45', ...(d.countsNext ? { background: 'var(--accent-tint)', color: 'var(--on-tint)', borderRadius: '10px', padding: '8px 10px' } : { color: 'var(--muted)' }) } },
          d.countsNext ? `Paid on ${dateLong(d.date)}, counted as ${monthName(nextMonth).split(' ')[0]}'s income. The date stays ${dateLong(d.date)}.` : `Counted in ${monthName(monthOf(d.date)).split(' ')[0]}, the month it was paid.`),
        cat ? h('label', { class: 'small', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', borderTop: '1px solid var(--divider)', paddingTop: '10px' } },
          h('span', null, `Always count ${cat.name} paid from the ${ordinal(cat.nextMonthFromDay || Math.min(dayOfMonth(d.date), 28))} towards the next month`),
          h('input', { type: 'checkbox', checked: d.rule, style: { width: '22px', height: '22px', flexShrink: '0', accentColor: 'var(--accent-text)' }, onchange: (e: Event) => set({ rule: (e.target as HTMLInputElement).checked, countsNext: (e.target as HTMLInputElement).checked ? true : d.countsNext }) })) : null) : null,

      h('div', { class: 'field' }, h('label', { for: 'note' }, 'Note (optional)'),
        h('input', { id: 'note', class: 'input', placeholder: cat ? `Shown as “${cat.name}” if left empty` : 'Add a note', value: d.note, 'data-k': 'note', maxlength: 120, oninput: (e: Event) => { d.note = (e.target as HTMLInputElement).value; } }))),
    h('div', { class: 'footer-action' },
      h('button', { class: 'btn block', type: 'button', onclick: save, disabled: d.saving }, editing ? 'Save changes' : d.kind === 'income' ? 'Save income' : 'Save expense')),
  ];
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
