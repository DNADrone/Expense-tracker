// The receipt that prints down after saving a new expense: what was saved, the category's month so far and budget
// left, with Undo and Done. Lives on document.body, outside the re-rendered screen.

import { formatMoney } from '../core/money.js';
import { monthOf, yearOf } from '../core/dates.js';
import { deleteTransaction } from '../data/actions.js';
import type { Transaction } from '../core/schema.js';
import type { App } from './app.js';
import { h } from './h.js';
import { catIcon, svgFrom } from './art.js';

const ZIGZAG = (() => { let d = 'M0 0 H302 V2'; for (let x = 302; x > 0; x -= 14) d += ` L${x - 7} 11 L${Math.max(0, x - 14)} 2`; return `<svg width="302" height="12" viewBox="0 0 302 12" preserveAspectRatio="none" aria-hidden="true" class="zig"><path d="${d} V0 Z" fill="var(--paper)"/></svg>`; })();

function barcode(seed: string): string {
  let x = 0; for (const ch of seed) x = (Math.imul(x, 31) + ch.charCodeAt(0)) >>> 0;
  let pos = 0, bars = '';
  while (pos < 206) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; const w = 1 + (x >>> 16) % 4; if ((x >>> 8) & 1) bars += `<rect x="${pos}" y="0" width="${w}" height="26"/>`; pos += w + 1.5; }
  return `<svg width="212" height="26" viewBox="0 0 212 26" aria-hidden="true"><g fill="var(--ink)">${bars}</g></svg>`;
}

export function showReceipt(app: App, t: Transaction, note: string | null) {
  document.querySelector('.receipt-wrap')?.remove();
  const ledger = app.ledger;
  const month = t.countsIn || monthOf(t.date);
  const year = yearOf(t.date);
  const cur = ledger.currencyFor(year);
  const money = (v: number) => formatMoney(v, cur);
  const cat = ledger.categoriesFor(year, { includeArchived: true }).find((c) => c.id === t.categoryId);
  const catName = cat?.name ?? 'Expense';
  const spentInCat = ledger.byCategory(month).find((c) => c.categoryId === t.categoryId)?.amount ?? t.amount ?? 0;
  const counted = ledger.budgetSpentByCategory(month).get(t.categoryId) ?? spentInCat;
  const budget = cat?.monthlyBudget ?? null;
  const left = budget !== null ? budget - counted : null;
  const when = new Date(`${t.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const time = t.date === app.today() ? ' · ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  const title = t.description || catName;

  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const undo = async () => { close(); await app.act(() => deleteTransaction(app.repo, t.id)); app.toast('Expense removed'); };

  const paper = h('div', { class: 'receipt', role: 'status', 'aria-label': `Expense saved: ${title}, ${catName}, ${money(t.amount ?? 0)}` },
    h('div', { class: 'body' },
      h('div', { class: 'ok' }, svgFrom('<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'), 'Saved'),
      h('div', { class: 'rule' }),
      h('div', { class: 'line big' }, h('span', { class: 'clip' }, title), h('span', null, money(t.amount ?? 0))),
      h('div', { class: 'line', style: { justifyContent: 'flex-start', gap: '6px' } }, catIcon(catName, 16), `${catName}${t.paymentMethod ? ' · ' + t.paymentMethod : ''}`),
      h('div', { class: 'line' }, when + time),
      h('div', { class: 'rule' }),
      h('div', { class: 'line' }, h('span', null, `${catName} this month`), h('span', null, money(spentInCat))),
      budget !== null && budget > 0 ? [
        h('div', { class: 'meter' }, h('div', { style: { width: `${Math.min(100, Math.round((counted / budget) * 100))}%` } })),
        h('div', { class: 'line' }, h('span', null, `Budget ${formatMoney(budget, cur, { whole: true })}`), h('strong', null, left! >= 0 ? `${money(left!)} left` : `${money(-left!)} over`)),
      ] : h('div', { class: 'line muted' }, 'No budget for this category'),
      note ? h('div', { class: 'line note' }, note) : null,
      h('div', { class: 'rule' }),
      h('p', { class: 'thanks' }, 'Thank you for keeping track'),
      h('div', { style: { display: 'flex', justifyContent: 'center' } }, svgFrom(barcode(t.id)))),
    svgFrom(ZIGZAG));

  const wrap = h('div', { class: 'receipt-wrap', onclick: (e: Event) => { if (e.target === wrap) close(); } },
    h('div', { class: 'slot', 'aria-hidden': 'true' }),
    h('div', { class: 'tray' }, paper),
    h('div', { class: 'receipt-actions' },
      h('button', { class: 'btn secondary', type: 'button', onclick: () => void undo() }, 'Undo'),
      h('button', { class: 'btn', type: 'button', onclick: close }, 'Done')));
  document.body.appendChild(wrap);
  document.addEventListener('keydown', onKey);
  (wrap.querySelector('.receipt-actions .btn:not(.secondary)') as HTMLElement | null)?.focus({ preventScroll: true });
}
