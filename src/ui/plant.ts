// All Time: the savings plant (a leaf per month, sized by what you saved) and the stamps.

import { compareMonth, INCEPTION_MONTH, monthName, monthsOfYear } from '../core/dates.js';
import { formatMoney } from '../core/money.js';
import { stamps, type StampIcon } from '../core/stamps.js';
import type { App } from './app.js';
import { h, type Child } from './h.js';
import { svgFrom } from './art.js';
import { blend, isDark } from './theme.js';

const GROW_MS = 3600;

interface Leaf { i: number; v: number | null; kind: 'leaf' | 'bud' | 'none'; }

function elapsedSince(app: App): number | null {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  if (app.ui.plantAnimAt === undefined) app.ui.plantAnimAt = Date.now();
  const e = Date.now() - (app.ui.plantAnimAt as number);
  return e < GROW_MS ? e : null;
}

export function plantCard(app: App): Child {
  const ledger = app.ledger;
  const years = ledger.years.filter((y) => y >= Number(INCEPTION_MONTH.slice(0, 4)));
  if (!years.length) return null;
  const year = (app.ui.plantYear as number | undefined) ?? (years.includes(app.thisYear()) ? app.thisYear() : years[years.length - 1]);
  const cur = ledger.currencyFor(year);
  const money = (v: number) => formatMoney(v, cur, { whole: true });
  const goal = ledger.doc(year)?.savingsGoal ?? null;
  const now = app.thisMonth();
  const dark = isDark(app.repo.prefs, app.systemDark);
  const css = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const accent = /^#[0-9A-Fa-f]{6}$/.test(css) ? css : '#C2570C';

  const leaves: Leaf[] = monthsOfYear(year).map((m, i) => {
    const cmp = compareMonth(m, now);
    if (compareMonth(m, INCEPTION_MONTH) < 0 || cmp > 0) return { i, v: null, kind: 'none' };
    const t = ledger.monthTotals(m);
    if (cmp === 0) return { i, v: Math.max(t.scheduledIncome, t.income) - t.spent, kind: 'bud' };
    if (!t.income && !t.spent) return { i, v: null, kind: 'none' };
    return { i, v: t.income - t.spent, kind: 'leaf' };
  });
  const real = leaves.filter((l) => l.kind === 'leaf') as (Leaf & { v: number })[];
  const bud = leaves.find((l) => l.kind === 'bud') ?? null;
  const maxPos = Math.max(1, ...real.map((l) => l.v));
  const best = real.filter((l) => l.v > 0).sort((a, b) => b.v - a.v)[0] ?? null;
  const lastNeg = [...real].reverse().find((l) => l.v < 0) ?? null;
  const goalMet = goal ? real.filter((l) => l.v >= goal).length : 0;
  const butterfly = goal ? goalMet >= 3 : real.filter((l) => l.v > 0).length >= 3;
  const topIndex = bud ? bud.i : Math.max(0, ...real.map((l) => l.i));
  const def = bud ? bud.i : topIndex;
  const sel = typeof app.ui.plantSel === 'number' && app.ui.plantSelYear === year ? (app.ui.plantSel as number) : def;
  const bloom = !!app.ui.plantBloom && !!bud;
  const elapsed = elapsedSince(app);
  const anim = elapsed !== null;
  const d = (ms: number) => `animation-delay: ${Math.round(ms - (elapsed ?? 0))}ms`;

  // Leaves
  const grads = ['url(#fp-g0)', 'url(#fp-g1)', 'url(#fp-g2)'];
  let fall = '', spark = '';
  const leafSvg = real.map((l) => {
    const y = 296 - l.i * 21;
    const right = l.i % 2 === 1;
    const x = 159 + (right ? 2 : -2);
    const s = l.v < 0 ? 0.8 : 0.62 + (0.6 * l.v) / maxPos;
    const angle = l.v < 0 ? (right ? 62 : 118) : right ? -26 : 206;
    const rad = (angle * Math.PI) / 180;
    const tipX = x + 46 * s * Math.cos(rad), tipY = y + 46 * s * Math.sin(rad);
    if (lastNeg && l.i === lastNeg.i) fall = `translate(${tipX.toFixed(1)} ${tipY.toFixed(1)})`;
    if (best && l.i === best.i) spark = `translate(${(tipX + 4).toFixed(1)} ${(tipY - 4).toFixed(1)})`;
    const glow = l.i === sel ? 'filter: drop-shadow(0 0 5px #FFE08A) drop-shadow(0 0 2px #FFE08A)' : '';
    const dew = goal && l.v >= goal ? `<g><circle class="fp-dew" cx="30" cy="-4" r="2.4" fill="#BFE8FF"/><circle cx="29.3" cy="-4.8" r=".8" fill="#FFFFFF"/></g>` : '';
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s.toFixed(2)})" data-m="${l.i}" style="cursor: pointer">
      <g class="fp-flutter" style="animation-delay: ${(-l.i * 0.37).toFixed(2)}s">
        <g class="${anim ? 'fp-grow-a' : ''}" style="${d(550 + l.i * 130)}"><g style="${glow}">
          <path d="M0 0 C12 -15 34 -15 46 0 C34 15 12 15 0 0 Z" fill="${l.v < 0 ? 'url(#fp-dead)' : grads[l.i % 3]}"/>
          <path d="M3 0 H42 M14 0 L22 -6.5 M25 0 L32 -5.5 M14 0 L22 6.5 M25 0 L32 5.5" fill="none" stroke="${l.v < 0 ? '#5E4428' : 'rgba(255,255,255,.45)'}" stroke-width="1.1" stroke-linecap="round"/>
          ${dew}</g></g></g></g>`;
  }).join('');

  // Stem, drawn up to this month (scaled from the full-year path)
  const topY = bud ? 296 - bud.i * 21 - 3 : 296 - topIndex * 21 - 12;
  const f = Math.max(0.12, (304 - (topY + 8)) / 234);
  const stem = `<g transform="translate(0 304) scale(1 ${f.toFixed(3)}) translate(0 -304)"><path class="${anim ? 'fp-stem-a' : ''}" style="${d(0)}" pathLength="1" vector-effect="non-scaling-stroke" d="M159 304 C148 262 172 222 159 182 C148 146 168 112 159 70" fill="none" stroke="url(#fp-stem)" stroke-width="7" stroke-linecap="round"/></g>`;

  // This month: a bud with a progress ring towards the goal (or the bloom preview)
  let budSvg = '';
  if (bud) {
    const target = goal ?? null;
    const prog = target ? Math.max(0, Math.min(1, (bud.v ?? 0) / target)) : 0;
    const good = dark ? '#8FD3A8' : '#22603D';
    const petal = dark ? '#F4A6C8' : '#EC7FAE';
    budSvg = `<g transform="translate(159 ${topY})" data-m="${bud.i}" style="cursor: pointer">${bloom
      ? [0, 60, 120, 180, 240, 300].map((a, k) => `<g class="${anim ? 'fp-petal-a' : ''}" style="${d(k * 80)}"><ellipse cx="0" cy="-13" rx="8" ry="13" fill="${petal}" transform="rotate(${a})"/></g>`).join('') + '<circle r="7" fill="#F8C95A"/><circle r="3" fill="#E39B2D"/>'
      : `${target ? `<circle r="17" fill="none" stroke="var(--divider)" stroke-width="3"/><circle r="17" fill="none" stroke="${good}" stroke-width="3" pathLength="100" stroke-dasharray="${Math.round(prog * 100)} 100" stroke-linecap="round" transform="rotate(-90)"/>` : ''}
        <g class="fp-breathe"><path d="M0 12 C-9 4 -8 -8 0 -14 C8 -8 9 4 0 12 Z" fill="${dark ? '#4FA36B' : '#5AA872'}"/><path d="M0 12 C-4 4 -3 -6 0 -12" fill="none" stroke="#2F6B3F" stroke-width="1.4"/></g>`}</g>`;
  }

  const potDark = blend(accent, '#000000', 0.3);
  const win1 = dark ? '#1B1830' : '#FFF4E4', win2 = dark ? '#2C2546' : '#FCE3C8';
  const frame = dark ? '#3A3048' : '#FFFFFF';
  const sky = dark
    ? `<circle cx="246" cy="52" r="15" fill="#F6E7B0"/><circle cx="254" cy="46" r="13" fill="${win1}"/>${[[196, 34, 1.6, 0], [64, 48, 1.3, 0.7], [108, 24, 1.2, 1.4], [276, 120, 1.4, 2], [50, 118, 1.1, 0.3]].map(([x, y, r, dl]) => `<circle class="fp-twinkle" cx="${x}" cy="${y}" r="${r}" fill="#F6E7B0" style="animation-delay: ${dl}s"/>`).join('')}`
    : `<g class="fp-rays"><path d="M248 36 V20 M248 92 V76 M220 56 H204 M292 56 H276 M228 36 L218 26 M268 76 L278 86 M268 36 L278 26 M228 76 L218 86" stroke="#F5B942" stroke-width="3" stroke-linecap="round"/></g><circle cx="248" cy="56" r="16" fill="#F8C95A"/>`;
  const can = dark ? '#9AA7B5' : '#7D8A98';
  const svg = `<svg width="318" height="380" viewBox="0 0 318 380" aria-hidden="true">
    <defs>
      <linearGradient id="fp-win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${win1}"/><stop offset="1" stop-color="${win2}"/></linearGradient>
      <linearGradient id="fp-g0" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2F7A4A"/><stop offset="1" stop-color="#7CCB8E"/></linearGradient>
      <linearGradient id="fp-g1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3E8F5A"/><stop offset="1" stop-color="#9AD9A2"/></linearGradient>
      <linearGradient id="fp-g2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#276B3F"/><stop offset="1" stop-color="#5DB577"/></linearGradient>
      <linearGradient id="fp-dead" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7A5A36"/><stop offset="1" stop-color="#C89B62"/></linearGradient>
      <linearGradient id="fp-stem" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#2F6B3F"/><stop offset="1" stop-color="#6DBA7E"/></linearGradient>
      <linearGradient id="fp-pot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${potDark}"/><stop offset=".45" stop-color="${accent}"/><stop offset="1" stop-color="${potDark}"/></linearGradient>
    </defs>
    <rect x="22" y="8" width="274" height="300" rx="14" fill="url(#fp-win)"/>
    <path d="M159 8 V308 M22 150 H296" stroke="${frame}" stroke-width="6"/>
    <rect x="22" y="8" width="274" height="300" rx="14" fill="none" stroke="${frame}" stroke-width="8"/>
    ${sky}
    <rect x="6" y="306" width="306" height="16" rx="4" fill="${dark ? '#4A3B30' : '#E9D7C2'}"/>
    <rect x="6" y="320" width="306" height="6" rx="3" fill="${dark ? '#33281F' : '#D7C0A6'}"/>
    <ellipse cx="159" cy="318" rx="66" ry="5" fill="#000000" opacity=".18"/>
    ${anim ? `<g class="fp-can-a" style="${d(0)}"><g transform="translate(46 60) rotate(28)"><path d="M0 10 H34 V34 Q34 40 28 40 H6 Q0 40 0 34 Z" fill="${can}"/><path d="M34 16 L56 4 L58 8 L36 22" fill="${can}"/><path d="M4 10 Q17 -6 30 10" fill="none" stroke="${can}" stroke-width="4"/></g>
      <circle class="fp-drop" cx="102" cy="100" r="2.2" fill="#7CC6F2"/><circle class="fp-drop" cx="110" cy="104" r="2" fill="#7CC6F2" style="animation-delay: .25s"/><circle class="fp-drop" cx="98" cy="106" r="1.8" fill="#7CC6F2" style="animation-delay: .5s"/></g>` : ''}
    <g class="fp-sway">
      ${stem}
      ${leafSvg}
      ${fall ? `<g transform="${fall}"><g class="fp-fall"><path d="M0 0 C8 -9 22 -9 30 0 C22 9 8 9 0 0 Z" fill="url(#fp-dead)"/></g></g>` : ''}
      ${spark ? `<g transform="${spark}"><path class="fp-spark" d="M0 -7 L1.6 -1.6 L7 0 L1.6 1.6 L0 7 L-1.6 1.6 L-7 0 L-1.6 -1.6 Z" fill="#FFE08A"/><path class="fp-spark" d="M12 -14 L13 -11 L16 -10 L13 -9 L12 -6 L11 -9 L8 -10 L11 -11 Z" fill="#FFF4C2" style="animation-delay: .6s"/><path class="fp-spark" d="M-10 10 L-9 13 L-6 14 L-9 15 L-10 18 L-11 15 L-14 14 L-11 13 Z" fill="#FFF4C2" style="animation-delay: 1.2s"/></g>` : ''}
      ${budSvg}
    </g>
    ${butterfly ? `<g class="fp-fly"><g class="fp-wing"><path d="M0 0 C-12 -16 -22 -4 -12 4 C-8 8 -3 5 0 0 Z" fill="${dark ? '#F2B36B' : '#F08A3C'}"/><path d="M0 0 C-9 8 -12 16 -4 14 C-1 12 0 6 0 0 Z" fill="${dark ? '#F7D27A' : '#F5B942'}"/></g><g class="fp-wing2"><path d="M0 0 C12 -16 22 -4 12 4 C8 8 3 5 0 0 Z" fill="${dark ? '#F2B36B' : '#F08A3C'}"/><path d="M0 0 C9 8 12 16 4 14 C1 12 0 6 0 0 Z" fill="${dark ? '#F7D27A' : '#F5B942'}"/></g><path d="M0 -6 V10" stroke="#2A211A" stroke-width="2" stroke-linecap="round"/></g>` : ''}
    <path d="M104 318 H214 L203 370 H115 Z" fill="url(#fp-pot)"/>
    <text x="159" y="364" font-size="11" font-weight="700" fill="#FFFFFF" text-anchor="middle" font-family="inherit">${year}</text>
    <rect x="98" y="308" width="122" height="16" rx="6" fill="${dark ? blend(accent, '#FFFFFF', 0.45) : blend(accent, '#000000', 0.15)}"/>
    <ellipse cx="159" cy="310" rx="54" ry="4" fill="${dark ? '#3A2A20' : '#6B4A2E'}"/>
    <circle cx="140" cy="309" r="1.6" fill="${dark ? '#7A6A5C' : '#BFA98F'}"/><circle cx="176" cy="310" r="1.3" fill="${dark ? '#7A6A5C' : '#BFA98F'}"/><circle cx="190" cy="309" r="1" fill="${dark ? '#7A6A5C' : '#BFA98F'}"/>
  </svg>`;

  const pick = (i: number) => { app.ui.plantSel = i; app.ui.plantSelYear = year; app.render(); };
  const art = svgFrom(svg);
  art.addEventListener('click', (e) => { const g = (e.target as Element).closest('[data-m]'); if (g) pick(Number(g.getAttribute('data-m'))); });

  const s = leaves[sel];
  const name = `${monthName(monthsOfYear(year)[sel])}`;
  const detail = s.kind === 'none' ? (compareMonth(monthsOfYear(year)[sel], now) > 0 ? 'Still to come' : 'No entries')
    : s.kind === 'bud' ? (bloom ? (goal ? `${money(goal)} goal met` : 'In bloom') : goal ? `${money(Math.max(0, s.v ?? 0))} of ${money(goal)} so far` : `${money(s.v ?? 0)} left over so far`)
      : (s.v ?? 0) < 0 ? `${money(-(s.v ?? 0))} taken from savings` : `${money(s.v ?? 0)} saved`;
  const neg = s.kind !== 'none' && (s.v ?? 0) < 0;
  const leafCount = real.length;
  const note = [
    'Bigger leaves are months you saved more',
    goal ? `; dew means you met your ${money(goal)} goal` : '',
    lastNeg ? `. ${monthName(monthsOfYear(year)[lastNeg.i]).split(' ')[0]} droops and drops: that month took ${money(-lastNeg.v)} from savings` : '',
    best ? `. Sparkles mark your best month` : '',
    butterfly ? '. A butterfly visits once you have met your goal 3 times.' : goal ? `. A butterfly visits once you have met your goal 3 times (${goalMet} so far).` : '.',
  ].join('');

  return h('section', { class: 'card', 'aria-labelledby': 'plant-h' },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
      h('h2', { id: 'plant-h' }, 'Your savings plant'),
      years.length > 1 ? h('select', { class: 'input small', style: { width: 'auto', minHeight: '32px' }, 'aria-label': 'Year', onchange: (e: Event) => { app.ui.plantYear = Number((e.target as HTMLSelectElement).value); app.ui.plantAnimAt = Date.now(); app.ui.plantBloom = false; app.render(); } },
        years.map((y) => h('option', { value: y, selected: y === year }, String(y)))) : h('span', { class: 'tiny muted' }, 'A leaf for every month')),
    h('div', { class: 'plant-wrap', role: 'img', 'aria-label': `A plant on a window sill with ${leafCount} leaf${leafCount === 1 ? '' : 'ves'}, one per month in ${year}.${lastNeg ? ' A brown leaf droops for a month that took from savings.' : ''}${bud ? ' This month is a bud that blooms when the savings goal is met.' : ''}` }, art),
    h('div', { class: 'month-chips', role: 'group', 'aria-label': 'Month' },
      leaves.map((l) => h('button', { type: 'button', class: l.kind === 'none' ? 'none' : (l.v ?? 0) < 0 ? 'neg' : '', 'aria-pressed': l.i === sel ? 'true' : 'false', onclick: () => pick(l.i) }, monthName(monthsOfYear(year)[l.i]).slice(0, 3)))),
    h('div', { class: 'detail-strip', style: { background: neg ? 'var(--danger-bg)' : s.kind === 'none' ? 'var(--segment)' : 'var(--good-bg)' } },
      h('span', null, name), h('span', { style: { fontWeight: '600', color: neg ? 'var(--danger)' : s.kind === 'none' ? 'var(--muted)' : 'var(--good)' } }, detail)),
    h('div', { class: 'plant-btns' },
      h('button', { type: 'button', onclick: () => { app.ui.plantAnimAt = Date.now(); app.render(); } },
        svgFrom('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h11v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M15 12l5-4M6 10a4.5 4.5 0 0 1 8 0"/></svg>'), 'Watch it grow'),
      bud ? h('button', { type: 'button', 'aria-pressed': bloom ? 'true' : 'false', onclick: () => { app.ui.plantBloom = !bloom; app.ui.plantSel = bud.i; app.ui.plantSelYear = year; app.ui.plantAnimAt = Date.now(); app.render(); } },
        svgFrom('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="10" r="2.5"/><path d="M12 12.5V21M12 17c-2-2-5-2-6-1M12 17c2-2 5-2 6-1"/><path d="M12 7.5C11 4 12 3 12 3s1 1 0 4.5M14.4 9.2c2-2 3.6-2 3.6-2s0 2-3.6 2M9.6 9.2c-2-2-3.6-2-3.6-2s0 2 3.6 2"/></svg>'),
        bloom ? 'Back to the bud' : 'Preview the bloom') : h('span')),
    h('p', { class: 'tiny muted', style: { margin: 0 } }, note));
}

const STAMP_SVG: Record<StampIcon, string> = {
  check: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L19 7"/></svg>',
  flame: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 .2 2 1 3 2.2 3.4C10.6 8.6 11 5 12 2z" fill="currentColor"/></svg>',
  coin: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" stroke-linecap="round"/></svg>',
  goal: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  piggy: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11a7 6 0 0 1 13-2h2v4h-2a7 6 0 0 1-3 3v3h-3v-2h-2v2H7v-3a6 6 0 0 1-2-5z"/><circle cx="15" cy="10" r=".8" fill="currentColor"/></svg>',
  calendar: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
};
const LOCK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

export function stampsCard(app: App): Child {
  const ledger = app.ledger;
  if (!ledger.years.length) return null;
  const cur = ledger.currencyFor(app.thisYear());
  const list = stamps(ledger, (v) => formatMoney(v, cur, { whole: true }));
  const dark = isDark(app.repo.prefs, app.systemDark);
  const ink: Record<StampIcon, string> = {
    check: 'var(--good)', coin: 'var(--accent-text)', flame: dark ? '#FF9B66' : '#C2410C', goal: dark ? '#C9A2F0' : '#6D28D9', piggy: dark ? '#7FC4E8' : '#1D6FA5', calendar: dark ? '#E7C36A' : '#8A6100',
  };
  const tilt = [-8, 6, -4, 9, -6, 5];
  const got = list.filter((s) => s.earned).length;
  return h('section', { class: 'card', 'aria-labelledby': 'stamps-h' },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
      h('h2', { id: 'stamps-h' }, 'Stamps'), h('span', { class: 'tiny muted' }, `${got} of ${list.length} collected`)),
    h('div', { class: 'stamps' }, list.map((s, i) => h('div', {
      class: s.earned ? 'stamp' : 'stamp locked', role: 'img', 'aria-label': `${s.earned ? 'Collected' : 'Not yet'}: ${s.big ? s.big + ' ' : ''}${s.title}, ${s.sub}`,
      style: s.earned ? { color: ink[s.icon], transform: `rotate(${tilt[i % tilt.length]}deg)` } : null,
    }, s.earned && s.big ? h('span', { class: 'big' }, s.big) : svgFrom(s.earned ? STAMP_SVG[s.icon] : LOCK),
      h('span', { class: 't' }, s.title), h('span', { class: 's' }, s.sub)))));
}
