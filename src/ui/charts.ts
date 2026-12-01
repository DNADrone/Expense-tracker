// Hand-drawn SVG charts (no chart library).

import { formatMoney } from '../core/money.js';
import { s, h } from './h.js';

export interface LineChartInput {
  D: number;
  cumulative: number[];
  projectedEnd: number | null;
  budget: number;
  income?: number | null;
  currency: string;
  monthShort: string;
  todayDay: number | null;
  /** Colour of the spending line (a CSS colour or variable). */
  spentColor?: string;
  spentTint?: string;
  label: string;
}

const W = 318, H = 140, X0 = 38, X1 = 314, Y0 = 10, Y1 = 112;

function niceMax(v: number): number {
  if (v <= 0) return 100000;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * pow >= v) return m * pow;
  return 10 * pow;
}

const short = (v: number, cur: string) => {
  const major = v / 100;
  const sym = formatMoney(0, cur).replace(/[0-9.,\s]/g, '');
  return major >= 1000 ? `${sym}${(major / 1000).toLocaleString('en-GB', { maximumFractionDigits: 1 })}k` : `${sym}${Math.round(major)}`;
};

export function spendingLineChart(c: LineChartInput): SVGElement {
  const last = c.cumulative[c.cumulative.length - 1] ?? 0;
  const top = niceMax(Math.max(last, c.projectedEnd ?? 0, c.budget, c.income ?? 0) * 1.08);
  const x = (day: number) => X0 + ((day - 1) / Math.max(1, c.D - 1)) * (X1 - X0);
  const y = (v: number) => Y1 - (v / top) * (Y1 - Y0);
  const color = c.spentColor ?? 'var(--accent)';
  const tint = c.spentTint ?? 'var(--accent-tint)';
  const pts = c.cumulative.map((v, i) => `${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`);
  const kids: SVGElement[] = [];
  for (const f of [0, 0.5, 1]) {
    kids.push(s('line', { x1: X0, x2: X1, y1: y(top * f), y2: y(top * f), stroke: f === 0 ? 'var(--input-border)' : 'var(--divider)' }));
    kids.push(s('text', { x: 0, y: y(top * f) + 4, 'font-size': 10, fill: 'var(--muted)' }, short(top * f, c.currency)));
  }
  if (c.budget > 0) {
    kids.push(s('line', { x1: X0, x2: X1, y1: y(c.budget), y2: y(c.budget), stroke: '#9C8F84', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
  }
  if (c.income) {
    kids.push(s('line', { x1: X0, x2: X1, y1: y(c.income), y2: y(c.income), stroke: 'var(--danger)', 'stroke-width': 1.5, 'stroke-dasharray': '6 3' }));
  }
  if (pts.length) {
    const lastX = x(c.cumulative.length);
    kids.push(s('polygon', { points: `${pts.join(' ')} ${lastX.toFixed(1)},${Y1} ${X0},${Y1}`, fill: tint }));
    kids.push(s('polyline', { points: pts.join(' '), fill: 'none', stroke: color, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    if (c.projectedEnd !== null && c.cumulative.length < c.D) {
      kids.push(s('line', { x1: lastX, y1: y(last), x2: X1, y2: y(c.projectedEnd), stroke: 'var(--accent-soft)', 'stroke-width': 2.5, 'stroke-dasharray': '5 4', 'stroke-linecap': 'round' }));
      kids.push(s('circle', { cx: X1 - 2, cy: y(c.projectedEnd), r: 4, fill: 'var(--card)', stroke: 'var(--accent-soft)', 'stroke-width': 2 }));
      kids.push(s('text', { x: X1 - 2, y: y(c.projectedEnd) + (y(c.projectedEnd) < 26 ? 16 : -9), 'font-size': 10, 'font-weight': 600, fill: 'var(--text)', 'text-anchor': 'end' }, short(c.projectedEnd, c.currency)));
    }
    kids.push(s('circle', { cx: lastX, cy: y(last), r: 4.5, fill: color }));
    const labelAbove = y(last) > 26;
    kids.push(s('text', { x: Math.min(Math.max(lastX, X0 + 14), X1 - 40), y: y(last) + (labelAbove ? -9 : 16), 'font-size': 10, 'font-weight': 600, fill: 'var(--text)', 'text-anchor': 'middle' }, short(last, c.currency)));
  }
  kids.push(s('text', { x: X0, y: 130, 'font-size': 10, fill: 'var(--muted)' }, `1 ${c.monthShort}`));
  if (c.todayDay && c.todayDay < c.D) kids.push(s('text', { x: Math.min(Math.max(x(c.todayDay), 90), X1 - 70), y: 130, 'font-size': 10, fill: 'var(--muted)', 'text-anchor': 'middle' }, `Today, ${c.todayDay} ${c.monthShort}`));
  kids.push(s('text', { x: X1, y: 130, 'font-size': 10, fill: 'var(--muted)', 'text-anchor': 'end' }, `${c.D} ${c.monthShort}`));
  return s('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': c.label }, kids);
}

export function lineLegend(opts: { projected: boolean; budget: boolean; income: boolean; spentColor?: string; budgetLabel?: string }): HTMLElement {
  const line = (stroke: string, dash?: string, w = 2.5) => s('svg', { width: 18, height: 6, 'aria-hidden': 'true' }, s('line', { x1: 0, y1: 3, x2: 18, y2: 3, stroke, 'stroke-width': w, 'stroke-dasharray': dash ?? null }));
  return h('div', { class: 'legend' },
    h('span', null, line(opts.spentColor ?? 'var(--accent)'), 'Spent'),
    opts.projected ? h('span', null, line('var(--accent-soft)', '4 3'), 'Projected') : null,
    opts.budget ? h('span', null, line('#9C8F84', '3 3', 1.5), opts.budgetLabel ?? 'Budget + recurring') : null,
    opts.income ? h('span', null, line('var(--danger)', '6 3', 1.5), 'Income') : null);
}

/** Monthly income and spending side by side. */
export function incomeSpendBars(months: { label: string; income: number; spent: number }[]): HTMLElement {
  const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.spent)));
  return h('div', null,
    h('div', { class: 'pair-bars', role: 'img', 'aria-label': months.map((m) => `${m.label}: income ${Math.round(m.income / 100)}, spent ${Math.round(m.spent / 100)}`).join('; ') },
      months.map((m) => h('div', null,
        h('i', { style: { height: `${Math.round((m.income / max) * 86)}px`, background: '#E8833A' } }),
        h('i', { style: { height: `${Math.round((m.spent / max) * 86)}px`, background: m.spent > m.income && m.income > 0 ? 'var(--danger)' : '#B4386A' } })))),
    h('div', { class: 'pair-labels', 'aria-hidden': 'true' }, months.map((m) => h('span', null, m.label))));
}
