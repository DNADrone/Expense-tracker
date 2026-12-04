// Home: the playful dashboard. The same cards show in normal and alarm mode; alarm mode (spending above income)
// only changes the look: red header band, red data colours, a cracked jar. See app.alarmFor().

import { compareMonth, daysInMonth, INCEPTION_MONTH, monthName, monthOf, monthShort, monthsOfYear, yearOf } from '../../core/dates.js';
import { formatMoney } from '../../core/money.js';
import { projectMonth, projectYear } from '../../core/projections.js';
import { savingsEffect } from '../../core/savings.js';
import { monthWarnings } from '../../core/warnings.js';
import { monthLine } from '../../core/chartdata.js';
import { monthDays, paceFor, underPaceStreak } from '../../core/daily.js';
import type { DashView } from '../../core/schema.js';
import { App, fab, navBar } from '../app.js';
import { h, icon, ICONS } from '../h.js';
import { lineLegend, spendingLineChart } from '../charts.js';
import { loadSampleData } from '../sample.js';
import { calmJar, catIcon, crackedJar, gauge, LOW_SAVINGS_BADGE, nightSky, svgFrom, WARNING_SIGN } from '../art.js';
import { paceArt, paceVariantFor } from '../pace.js';
import { blend, isDark } from '../theme.js';

type Money = (v: number, whole?: boolean) => string;
const JAR_MS = 3300;

const statusPill = (status: 'under' | 'within5' | 'over') =>
  status === 'over' ? h('span', { class: 'pill danger' }, 'Over budget') : status === 'within5' ? h('span', { class: 'pill warn' }, 'Within 5%') : h('span', { class: 'pill good' }, 'Under budget');

export function dashboard(app: App) {
  const ledger = app.ledger;
  const years = ledger.years;
  // The dashboard is about the current month and year only; past years live on the All Time screen.
  const selYear = app.thisYear();
  const month = app.thisMonth();
  const cur = ledger.currencyFor(selYear);
  const money: Money = (v, whole = false) => formatMoney(v, cur, { whole });
  const prefs = app.repo.prefs;

  if (!years.length) return [welcome(app), fab(), navBar(app, 'home')];

  const alarm = app.alarmFor(month).on;
  app.ui.pageAlarm = alarm;
  const warnings = monthWarnings(ledger, month, { warnAt: prefs.warnAt, warnEarly: prefs.warnEarly })
    .filter((w) => app.repo.device.dismissed[w.key] !== month);

  return [
    h('main', { class: 'screen' },
      hero(app, month, selYear, alarm),
      notices(app),
      warnings.length ? warningCard(app, warnings, month) : null,
      jarCard(app, month, alarm, money),
      viewsCard(app, month, alarm, money),
      calendarCard(app, month, money),
      tilesCard(app, month, money)),
    fab(),
    navBar(app, 'home'),
  ];
}

// ---------- Header ----------

function timeOfDay(): { greet: string; part: 'morning' | 'afternoon' | 'evening' | 'night' } {
  const hr = new Date().getHours();
  if (hr >= 5 && hr < 12) return { greet: 'Good morning', part: 'morning' };
  if (hr >= 12 && hr < 17) return { greet: 'Good afternoon', part: 'afternoon' };
  if (hr >= 17 && hr < 22) return { greet: 'Good evening', part: 'evening' };
  return { greet: 'Hello, night owl', part: 'night' };
}

function hero(app: App, month: string, selYear: number, alarm: boolean) {
  const dark = isDark(app.repo.prefs, app.systemDark);
  const css = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const accent = /^#[0-9A-Fa-f]{6}$/.test(css) ? css : '#C2570C';
  const { greet, part } = timeOfDay();
  const base = dark
    ? { morning: '#2E2A22', afternoon: '#1F2A38', evening: '#33232A', night: '#211D33' }[part]
    : { morning: '#FFF0D2', afternoon: '#DDEEFF', evening: '#FFE3CF', night: '#E2DDF5' }[part];
  const sky = /^#[0-9A-Fa-f]{6}$/.test(accent) ? blend(base, accent, 0.12) : base;
  const night = part === 'evening' || part === 'night';
  const glow = dark ? '#F6E7B0' : '#F2C46B';
  const art = night ? nightSky(glow, sky)
    : `<svg width="140" height="90" viewBox="0 0 140 90" aria-hidden="true"><g class="fd-star"><circle cx="106" cy="34" r="15" fill="${glow}"/></g>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const r = (a * Math.PI) / 180; return `<line x1="${(106 + 21 * Math.cos(r)).toFixed(1)}" y1="${(34 + 21 * Math.sin(r)).toFixed(1)}" x2="${(106 + 27 * Math.cos(r)).toFixed(1)}" y2="${(34 + 27 * Math.sin(r)).toFixed(1)}" stroke="${glow}" stroke-width="2.4" stroke-linecap="round"/>`;
    }).join('')}</svg>`;
  const status = app.statusLine();
  const isCur = app.ledger.isCurrent(month);
  const streak = isCur ? underPaceStreak(app.ledger, app.today()) : null;
  const lit = !!streak && streak.days > 0;
  const flame = h('span', { style: { display: 'inline-flex' } }, svgFrom(`<svg class="${lit ? 'fd-flame' : ''}" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 .2 2 1 3 2.2 3.4C10.6 8.6 11 5 12 2z" fill="${lit ? (dark ? '#FF8A4C' : '#E8590C') : '#8E8279'}"/><path d="M12 13c1.4 1.4 3 2.4 3 4.4a3 3 0 0 1-6 0c0-1.6 1-2.6 3-4.4z" fill="${lit ? '#FFD27A' : '#BDB3AC'}"/></svg>`));
  const streakText = !streak ? null : streak.days > 0 ? `${streak.days}-day streak under pace`
    : streak.brokeOn ? `Streak lost on ${Number(streak.brokeOn.slice(8, 10))} ${monthShort(monthOf(streak.brokeOn))}` : null;

  return h('header', { class: 'hero', style: alarm ? null : { '--sky': sky } },
    alarm ? null : h('div', { class: 'sky-art' }, svgFrom(art)),
    h('div', { class: 'hero-top' },
      h('div', null,
        h('p', { class: 'eyebrow', style: { margin: 0 } }, isCur ? greet : 'Dashboard'),
        h('h1', { style: { margin: '2px 0 0' } }, monthName(month))),
      h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' } },
        alarm ? h('span', { class: 'alarm-pill', role: 'status' }, h('span', { class: 'pulse fa-dot', 'aria-hidden': 'true' }), 'Spending above income') : null)),
    h('div', { class: 'hero-row' },
      streakText ? h('span', { class: 'streak' }, flame, streakText) : null,
      h('span', { class: 'save-status ' + (alarm ? 'quiet' : status.cls), style: { margin: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' } },
        status.cls === '' ? icon(ICONS.check, 13, { 'stroke-width': 2.6 }) : null, status.text)),
    alarm ? [h('div', { class: 'hero-alarm-pad' }), h('div', { class: 'tape fa-tape hero-tape', 'aria-hidden': 'true' })] : null);
}

// ---------- Savings jar ----------

function jarElapsed(app: App): number | null {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  if (app.ui.jarAnimAt === undefined) app.ui.jarAnimAt = Date.now();
  const e = Date.now() - (app.ui.jarAnimAt as number);
  return e < JAR_MS ? e : null;
}

function countUp(app: App, id: string, fmt: (v: number) => string) {
  const start = app.ui.jarAnimAt as number;
  if (app.ui.countFor === start) return;
  app.ui.countFor = start;
  const dur = 1400;
  const step = () => {
    const t = Math.min(1, (Date.now() - start) / dur);
    const el = document.getElementById(id);
    // The target is read from the element each frame, so a re-render with new numbers mid-count stays right.
    if (el) el.textContent = fmt(Math.round(Number(el.dataset.target) * (1 - Math.pow(1 - t, 3))));
    if (t < 1 && app.ui.countFor === start) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function jarCard(app: App, month: string, alarm: boolean, money: Money) {
  const ledger = app.ledger;
  const t = ledger.monthTotals(month);
  const income = Math.max(t.scheduledIncome, t.income);
  const left = income - t.spent;
  const goal = ledger.doc(yearOf(month))?.savingsGoal ?? null;
  const dark = isDark(app.repo.prefs, app.systemDark);
  const elapsed = jarElapsed(app);
  const isCur = ledger.isCurrent(month);
  if (elapsed !== null && elapsed < 1400) countUp(app, 'jar-amt', (v) => money(v));
  const shown = elapsed !== null && elapsed < 1400 ? Math.round(left * (1 - Math.pow(1 - elapsed / 1400, 3))) : left;
  // Low-savings warning (Settings): the month-end projection leaves less than the chosen share of income.
  const prefs = app.repo.prefs;
  const proj = !alarm && prefs.lowWarn && isCur && income > 0 ? projectMonth(ledger, month) : null;
  const projLeft = proj && proj.available ? income - proj.monthEnd : null;
  const low = projLeft !== null && projLeft < (income * prefs.lowWarnPct) / 100;
  const svg = alarm
    ? crackedJar({ goal: goal && income ? goal / income : null, dark, elapsed })
    : calmJar({ level: income ? left / income : 0, goal: goal && income ? goal / income : null, dark, elapsed, label: monthShort(month), low: low ? { projLevel: projLeft! / income } : null });
  const sub = alarm ? `${money(-left, true)} more than income`
    : income ? `${((left / income) * 100).toFixed(1)}% of income` : 'No income yet this month';
  const reached = goal !== null && left >= goal;
  const goalPill = goal ? h('p', { class: `goal-pill ${reached ? 'ok' : low ? 'low' : 'short'}` },
    svgFrom(`<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5 V13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M3.8 1.8 L12.5 4.8 L3.8 7.8 Z" fill="${reached ? '#F5C04A' : 'none'}" stroke="#B9822A" stroke-width=".9" stroke-linejoin="round"/></svg>`),
    reached ? `Goal ${money(goal, true)} reached · ${money(left - goal)} extra` : `Goal ${money(goal, true)} · ${money(goal - left)} short`) : null;
  const aria = alarm ? `Cracked savings jar, draining: ${money(-left)} coming out of savings. Tap to replay`
    : `Savings jar ${income ? Math.round(Math.max(0, left / income) * 100) + '% full' : 'nearly empty'}: ${money(left)} left over${low ? `; at this pace only ${money(projLeft!)} by month-end` : ''}. Tap to replay`;
  const lowBadge = low ? h('span', { class: 'low-badge li-urgent', role: 'img', 'aria-label': `Savings running low: at this pace ${projLeft! < 0 ? `you'll spend ${money(-projLeft!)} more than your income` : `only ${money(projLeft!)} will be left over`} by ${daysInMonth(month)} ${monthShort(month)}` },
    h('span', { class: 'low-warn li-warnglow', 'aria-hidden': 'true' }, svgFrom(WARNING_SIGN)), svgFrom(LOW_SAVINGS_BADGE)) : null;
  const e = alarm ? savingsEffect(ledger, month) : null;
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  return h('section', { class: 'card', 'aria-label': 'Savings jar', style: low ? { position: 'relative' } : null },
    lowBadge,
    h('div', { class: 'jar-card' },
      h('button', { class: 'jar-btn', type: 'button', 'aria-label': aria, onclick: () => { app.ui.jarAnimAt = Date.now(); app.ui.countFor = null; app.render(); } }, svgFrom(svg)),
      h('div', { class: 'lines', style: low ? { paddingRight: '34px' } : null },
        h('p', { class: 'small muted', style: { margin: 0 } }, isCur ? 'Left over this month' : `Left over in ${monthShort(month)}`),
        h('p', { class: 'jar-amount', id: 'jar-amt', 'data-target': String(left) }, money(shown)),
        h('p', { class: 'small muted', style: { margin: 0 } }, sub),
        low ? h('p', { class: 'small', style: { margin: 0, fontWeight: '600', color: 'var(--warn)' } },
          projLeft! < 0 ? `On track to overspend by ${money(-projLeft!, true)} by ${daysInMonth(month)} ${monthShort(month)}` : `On track to leave only ${money(projLeft!, true)} by ${daysInMonth(month)} ${monthShort(month)}`) : null,
        goalPill,
        t.recurringTotal && ledger.monthBudget(month) ? h('p', { class: 'tiny muted', style: { margin: '4px 0 0' } }, `Budget includes ${money(t.recurringTotal, true)} of recurring payments`) : null,
        t.scheduledIncome > t.income ? h('p', { class: 'tiny muted', style: { margin: 0 } }, `Includes ${money(t.scheduledIncome - t.income, true)} of income still to come`) : null)),
    e ? h('div', { class: 'small', style: { display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid var(--divider)', paddingTop: '10px' } },
      h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', { class: 'muted' }, `Savings on 1 ${monthShort(month)}`), h('strong', null, money(e.start, true))),
      h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', { class: 'muted' }, 'Taken this month'), h('strong', { style: { color: 'var(--danger)' } }, '−' + money(e.taken, true))),
      h('div', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', null, 'Savings now'), h('strong', null, money(e.now, true))),
      h('p', { style: { margin: '2px 0 0', lineHeight: '1.45' } },
        e.start > 0 ? ['This month has used ', h('strong', null, pct(e.shareOfAll)), ' of your savings'] : 'This month is being paid for from savings',
        e.shareOfYear !== null ? [', or ', h('strong', null, pct(e.shareOfYear)), ` of the ${money(e.savedThisYear, true)} saved earlier this year`] : null, '.'),
      e.projectedTaken !== null ? h('p', { style: { margin: 0, background: 'var(--warn-bg)', borderRadius: '10px', padding: '8px 10px' } },
        `On track to take ${money(e.projectedTaken, true)}${e.projectedShare !== null ? ` (${pct(e.projectedShare)})` : ''} from your savings by month-end.`) : null,
      e.includesOpening ? null : h('p', { class: 'tiny muted', style: { margin: 0 } }, h('a', { href: '#/settings' }, 'Add savings from before 2027'), ' to include them.')) : null);
}

// ---------- This month: Gauge | Month | Year | Categories ----------

function viewsCard(app: App, month: string, alarm: boolean, money: Money) {
  const view = app.repo.prefs.dashView;
  const year = yearOf(month);
  const title = view === 'year' ? `${year}, month by month` : view === 'cats' ? 'Spending by category' : app.ledger.isCurrent(month) ? 'This month' : monthName(month);
  const tabs: [DashView, string][] = [['gauge', 'Gauge'], ['chart', 'Month'], ['year', 'Year'], ['cats', 'Categories']];
  const body = view === 'chart' ? monthView(app, month, alarm, money) : view === 'year' ? yearView(app, month, money) : view === 'cats' ? catsView(app, month, money) : gaugeView(app, month, money);
  return h('section', { class: 'card', 'aria-labelledby': 'dash-view-h' },
    h('h2', { id: 'dash-view-h' }, title),
    h('div', { class: 'views', role: 'group', 'aria-label': 'Show' },
      tabs.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': view === id ? 'true' : 'false', onclick: () => { if (view !== id) void app.act(() => app.repo.setPrefs({ dashView: id })); } }, label))),
    body);
}

function gaugeView(app: App, month: string, money: Money) {
  const p = paceFor(app.ledger, month);
  if (!p.budget) return h('div', { class: 'small muted' }, 'No budget set for this month. ', h('a', { href: '#/budget' }, 'Set a budget'), ' to see the gauge.');
  const used = p.spent / p.budget;
  const pct = Math.round(used * 100);
  const isCur = app.ledger.isCurrent(month);
  const paceFrac = isCur ? p.fraction : 1;
  const ahead = isCur ? p.ahead : p.spent - p.budget;
  const pill = ahead > 0
    ? h('span', { class: `pill ${used > 1 ? 'danger' : 'warn'}`, style: { fontSize: '0.8125rem', padding: '4px 11px' } }, isCur ? `${money(ahead, true)} ahead of pace` : `${money(ahead, true)} over budget`)
    : h('span', { class: 'pill good', style: { fontSize: '0.8125rem', padding: '4px 11px' } }, isCur ? `${money(-ahead, true)} under pace` : `${money(-ahead, true)} under budget`);
  // Since yesterday: did today push spending further ahead of the even pace, or pull it back?
  const md = monthDays(app.ledger, month);
  const d = isCur ? md.upTo : 0;
  const trend = d >= 2 ? (md.cumulative[d] - md.expected[d]) - (md.cumulative[d - 1] - md.expected[d - 1]) : null;
  const slowed = trend !== null && trend <= 0;
  const elapsed = jarElapsed(app);
  const variant = paceVariantFor(app.today());
  const badge = trend === null ? null : h('span', {
    class: `pace-badge ${slowed ? 'slowed' : 'sped'}${elapsed !== null ? ' pv-in' : ''}`, role: 'img',
    'aria-label': slowed ? `Since yesterday your spending pace has slowed, ${money(-trend, true)} closer to the even pace` : `Since yesterday your spending pace has sped up, ${money(trend, true)} further ahead of the even pace`,
  }, svgFrom(paceArt(variant, slowed)));
  return h('div', { class: 'gauge-wrap' },
    h('p', { class: 'small muted', style: { margin: 0, alignSelf: 'stretch' } }, `${money(p.spent, true)} of ${money(p.budget, true)} budget`),
    badge,
    h('div', { role: 'img', 'aria-label': `${pct}% of the budget used${isCur ? `; at an even pace you would have used ${Math.round(paceFrac * 100)}%` : ''}` },
      svgFrom(gauge({ used, pace: paceFrac, pctLabel: `${pct}%`, sub: 'of budget used', over: used > 1, usedYesterday: d >= 2 ? md.cumulative[d - 1] / p.budget : null, sweep: elapsed }))),
    pill,
    isCur ? h('p', { class: 'small muted', style: { margin: '4px 0 0', textAlign: 'center' } }, "The tick is where you'd be if you spent evenly, with recurring payments on their days. Ahead of it means slow down a little.") : null);
}

function monthView(app: App, month: string, alarm: boolean, money: Money) {
  const ledger = app.ledger;
  const year = yearOf(month);
  const line = monthLine(ledger, month);
  const p = projectMonth(ledger, month);
  const y = projectYear(ledger, year);
  const totals = ledger.monthTotals(month);
  const incomeBasis = Math.max(totals.scheduledIncome, totals.income);
  const isCur = ledger.isCurrent(month);
  const today = Number(app.today().slice(8, 10));
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    lineLegend({ projected: isCur && p.available, budget: line.budget > 0, income: alarm, spentColor: 'var(--data)' }),
    spendingLineChart({
      D: line.D, cumulative: line.cumulative, projectedEnd: isCur && p.available ? p.monthEnd : null, budget: line.budget, income: alarm ? incomeBasis : null,
      currency: ledger.currencyFor(year), monthShort: monthShort(month), todayDay: isCur ? today : null,
      spentColor: 'var(--data)', spentTint: 'var(--data-tint)',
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

function yearView(app: App, month: string, money: Money) {
  const ledger = app.ledger;
  const year = yearOf(month);
  const y = projectYear(ledger, year);
  const now = app.thisMonth();
  const rows = monthsOfYear(year).map((m, i) => {
    const t = ledger.monthTotals(m);
    const cmp = compareMonth(m, now);
    const before = compareMonth(m, INCEPTION_MONTH) < 0 && !t.spent && !t.income;
    const proj = y.months[i];
    const actual = cmp > 0 ? 0 : t.spent;
    const projected = cmp > 0 ? proj.spent : cmp === 0 && y.available ? Math.max(0, proj.spent - t.spent) : 0;
    const income = cmp > 0 ? t.scheduledIncome : Math.max(t.income, cmp === 0 ? t.scheduledIncome : 0);
    return { m, cmp, before, actual, projected, income };
  });
  const max = Math.max(1, ...rows.map((r) => Math.max(r.actual + r.projected, r.income)));
  const H = 124;
  const px = (v: number) => `${Math.round((v / max) * H)}px`;
  const def = monthsOfYear(year).indexOf(compareMonth(now, `${year}-12`) > 0 ? `${year}-12` : compareMonth(now, `${year}-01`) < 0 ? `${year}-01` : now);
  const sel = typeof app.ui.yearSel === 'number' && app.ui.yearSelYear === year ? (app.ui.yearSel as number) : def;
  const r = rows[sel];
  const detail = r.cmp > 0 ? `Projected ${money(r.projected, true)}${r.income ? ` of ${money(r.income, true)} income` : ''}`
    : r.cmp === 0 ? `${money(r.actual, true)} so far${r.projected ? `, ${money(r.actual + r.projected, true)} projected` : ''}`
      : `${money(r.actual, true)} spent${r.income ? ` of ${money(r.income, true)} · saved ${money(r.income - r.actual, true)}` : ''}`;
  let earned = 0, spentSoFar = 0, incomeYear = 0;
  for (const row of rows) { if (row.cmp <= 0) { earned += row.income; spentSoFar += row.actual; } incomeYear += row.income; }
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
    h('div', { class: 'legend' },
      h('span', null, h('i', { style: { background: 'var(--income-col)' } }), 'Income'),
      h('span', null, h('i', { style: { background: 'var(--data)' } }), 'Spent'),
      h('span', null, h('i', { class: 'striped' }), 'Projected')),
    h('div', { class: 'ybars' },
      rows.map((row, i) => {
        const tot = row.actual + row.projected;
        const actH = Math.round((row.actual / max) * H);
        const bg = row.projected && row.actual ? { background: `linear-gradient(to top, var(--data) 0 ${actH}px, transparent ${actH}px), repeating-linear-gradient(-45deg, var(--data-soft) 0 3px, transparent 3px 6px)`, boxShadow: 'inset 0 0 0 1px var(--data-soft)' } : null;
        return h('button', { type: 'button', 'aria-pressed': i === sel ? 'true' : 'false', 'aria-label': `${monthName(row.m)}: spent ${money(tot, true)}${row.cmp > 0 ? ' projected' : ''}`, onclick: () => { app.ui.yearSel = i; app.ui.yearSelYear = year; app.render(); } },
          h('span', { class: row.cmp > 0 ? 'inc proj' : 'inc', style: { height: px(row.income) } }),
          h('span', { class: row.cmp > 0 || (!row.actual && row.projected) ? 'sp striped' : 'sp', style: { height: px(tot), ...(bg ?? {}) } }));
      })),
    h('div', { class: 'ylabels', 'aria-hidden': 'true' }, rows.map((row, i) => h('span', { style: i === sel ? { fontWeight: '700', color: 'var(--text)' } : null }, monthShort(row.m)[0]))),
    h('div', { class: 'detail-strip' }, h('span', null, monthName(r.m)), h('span', null, detail)),
    h('p', { class: 'small muted', style: { margin: 0 } },
      `${year} so far: ${money(spentSoFar, true)} spent of ${money(earned, true)} earned.`,
      y.available ? ` Projected for the year: ${money(y.yearEnd, true)} spent${incomeYear ? `, ${money(incomeYear - y.yearEnd, true)} saved` : ''}.` : ''));
}

const CAT_COLOURS = ['var(--accent)', '#3E9B62', '#E8833A', '#B4386A', '#2B8CBF', '#8B5CF6', '#D4A72C', '#8E8279', '#4F7A8A', '#C0504D'];

function catsView(app: App, month: string, money: Money) {
  const ledger = app.ledger;
  const year = yearOf(month);
  const scope = app.repo.prefs.catScope;
  const sums = new Map<string, { id: string; name: string; v: number }>();
  const months = scope === 'month' ? [month] : monthsOfYear(year).filter((m) => compareMonth(m, month) <= 0);
  for (const m of months) for (const c of ledger.byCategory(m)) {
    if (c.type !== 'expense') continue;
    const o = sums.get(c.categoryId) ?? { id: c.categoryId, name: c.name, v: 0 };
    o.v += c.amount; sums.set(c.categoryId, o);
  }
  const all = [...sums.values()].filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const cats = all.length > 9 ? [...all.slice(0, 8), { id: '__rest', name: `${all.length - 8} more`, v: all.slice(8).reduce((s, x) => s + x.v, 0) }] : all;
  const colour = new Map(cats.map((c, i) => [c.id, CAT_COLOURS[i % CAT_COLOURS.length]]));
  const total = cats.reduce((s, x) => s + x.v, 0);
  const csel = app.ui.catSel as string | undefined;
  const selCat = cats.find((c) => c.id === csel);
  const scopes = h('div', { class: 'chips', role: 'group', 'aria-label': 'Period' },
    ([['month', ledger.isCurrent(month) ? 'This month' : monthShort(month)], ['year', `${year} so far`]] as const).map(([id, label]) =>
      h('button', { type: 'button', 'aria-pressed': scope === id ? 'true' : 'false', onclick: () => { app.ui.catSel = undefined; if (scope !== id) void app.act(() => app.repo.setPrefs({ catScope: id })); } }, label)));
  if (!total) return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, scopes, h('p', { class: 'small muted', style: { margin: 0 } }, 'Nothing spent yet.'));
  let run = 0;
  const stops = cats.map((x) => {
    const from = (run / total) * 100; run += x.v; const to = (run / total) * 100;
    const col = colour.get(x.id)!;
    const c = csel && csel !== x.id ? `color-mix(in srgb, ${col} 35%, var(--card))` : col;
    const gap = cats.length > 1 ? 0.4 : 0;
    return `${c} ${from.toFixed(2)}% ${(to - gap).toFixed(2)}%, var(--card) ${(to - gap).toFixed(2)}% ${to.toFixed(2)}%`;
  });
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    scopes,
    h('div', { class: 'donut-row' },
      h('div', { class: 'donut', role: 'img', 'aria-label': 'Spending by category: ' + cats.map((x) => `${x.name} ${Math.round((x.v / total) * 100)}%`).join(', '), style: { background: `conic-gradient(${stops.join(', ')})` } },
        h('div', { class: 'hole' },
          h('span', { class: 'tiny muted' }, selCat ? selCat.name : scope === 'month' ? monthShort(month) : `${year} so far`),
          h('strong', { style: { fontSize: '1.0625rem', fontVariantNumeric: 'tabular-nums' } }, money(selCat ? selCat.v : total, true)),
          h('span', { class: 'tiny muted' }, selCat ? `${Math.round((selCat.v / total) * 100)}% of spending` : `${all.length} categor${all.length === 1 ? 'y' : 'ies'}`))),
      h('p', { class: 'small muted', style: { margin: 0, flex: '1', minWidth: '0' } }, `${cats[0].name} is the biggest${scope === 'month' ? ' this month' : ' so far'}. Tap a category to pick it out.`)),
    h('div', null, cats.map((x) => {
      const on = csel === x.id;
      return h('button', { class: 'cat-row', type: 'button', 'aria-pressed': on ? 'true' : 'false', style: csel && !on ? { opacity: '.55' } : null, onclick: () => { app.ui.catSel = on ? undefined : x.id; app.render(); } },
        h('span', { class: 'dot', style: { background: colour.get(x.id)! } }),
        h('span', { style: { flex: '1', minWidth: '0' } },
          h('span', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '0.875rem' } },
            h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, x.name),
            h('span', { class: 'amount' }, money(x.v, true), h('span', { class: 'muted', style: { fontWeight: '400' } }, ` · ${Math.round((x.v / total) * 100)}%`))),
          h('span', { style: { display: 'block', height: '6px', marginTop: '5px', background: 'var(--divider)', borderRadius: '3px', overflow: 'hidden' } },
            h('span', { style: { display: 'block', height: '100%', borderRadius: '3px', width: `${((x.v / cats[0].v) * 100).toFixed(1)}%`, background: colour.get(x.id)! } }))));
    })));
}

// ---------- Calendar ----------

const HOUSE = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9H3z"/></svg>';
const COIN = (r: number) => `<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="${r}" fill="#E8A33A" stroke="#B9761A" stroke-width="2"/></svg>`;

function calendarCard(app: App, month: string, money: Money) {
  const md = monthDays(app.ledger, month);
  if (!md.upTo) return null;
  const first = new Date(`${month}-01T12:00:00`).getDay(); // 0 = Sunday
  const lead = (first + 6) % 7;
  const flex = md.budget ? Math.max(1, (md.budget - md.days.filter((d) => d.recurring).reduce((s, d) => s + d.spent, 0)) / md.D) : 0;
  const ordinary = md.days.filter((d) => !d.future && d.spent > 0).map((d) => d.spent).sort((a, b) => a - b);
  const typical = flex || (ordinary.length ? ordinary[Math.floor(ordinary.length / 2)] : 1);
  const level = (v: number) => (v <= 0 ? 0 : v < typical * 0.5 ? 1 : v < typical ? 2 : v < typical * 2 ? 3 : 4);
  const selDay = typeof app.ui.calDay === 'number' && app.ui.calMonth === month && (app.ui.calDay as number) <= md.upTo ? (app.ui.calDay as number) : md.upTo;
  const sel = md.days[selDay - 1];
  const name = (d: number) => `${d} ${monthShort(month)}`;
  const cells = [
    ...Array.from({ length: lead }, () => h('button', { type: 'button', class: 'blank', disabled: true, 'aria-hidden': 'true', tabindex: '-1' })),
    ...md.days.map((d) => h('button', {
      type: 'button', class: d.future ? 'future' : `l${level(d.spent)}`, disabled: d.future, 'aria-pressed': d.day === selDay ? 'true' : 'false',
      'aria-label': d.future ? `${name(d.day)}, still to come` : `${name(d.day)}, ${money(d.spent)} spent${d.recurring ? ', recurring payment' : ''}${d.payday ? ', payday' : ''}`,
      onclick: () => { app.ui.calDay = d.day; app.ui.calMonth = month; app.render(); },
    }, h('span', null, String(d.day)),
      d.payday ? h('span', { class: 'mark', style: { top: '2px', right: '2px' } }, svgFrom(COIN(9))) : d.recurring ? h('span', { class: 'mark' }, svgFrom(HOUSE)) : null)),
  ];
  const detail = `${money(sel.spent)}${sel.top.length ? ' · ' + sel.top.map((x) => x.description).join(', ') : ''}`;
  return h('section', { class: 'card', 'aria-labelledby': 'cal-h' },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
      h('h2', { id: 'cal-h' }, `${monthShort(month)}, day by day`), h('span', { class: 'tiny muted' }, 'Tap a day')),
    h('div', { class: 'cal-head', 'aria-hidden': 'true' }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => h('span', null, x))),
    h('div', { class: 'cal' }, cells),
    h('div', { class: 'detail-strip' }, h('span', null, selDay === md.upTo && app.ledger.isCurrent(month) ? `Today, ${name(selDay)}` : name(selDay)),
      h('span', { style: { textAlign: 'right', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, detail)),
    h('div', { class: 'cal-legend' },
      h('span', null, 'Less'),
      [0, 1, 2, 3, 4].map((l) => h('i', { class: `l${l}`, style: { background: ['var(--divider)', 'color-mix(in srgb, var(--data) 16%, var(--card))', 'color-mix(in srgb, var(--data) 34%, var(--card))', 'color-mix(in srgb, var(--data) 60%, var(--card))', 'var(--data)'][l] } })),
      h('span', null, 'More'),
      h('span', { style: { marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '4px' } }, svgFrom(HOUSE), 'Recurring'),
      h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, svgFrom(COIN(10)), 'Payday')));
}

// ---------- Top categories ----------

function tilesCard(app: App, month: string, money: Money) {
  const cats = app.ledger.byCategory(month).filter((c) => c.type === 'expense' && c.amount > 0).sort((a, b) => b.amount - a.amount);
  return h('section', { class: 'card', 'aria-label': 'Top categories' },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } }, h('h2', null, 'Top categories'),
      cats.length > 6 ? h('a', { class: 'small', href: '#/transactions' }, `All ${cats.length}`) : null),
    cats.length ? h('div', { class: 'tiles' }, cats.slice(0, 6).map((c) =>
      h('a', { class: 'tile', href: `#/transactions?category=${encodeURIComponent(c.categoryId)}`, style: { color: 'inherit', textDecoration: 'none' } },
        h('span', { class: 'ic' }, catIcon(c.name)),
        h('span', { style: { minWidth: '0' } }, h('span', { class: 'name' }, c.name), h('span', { class: 'amt' }, money(c.amount))))))
      : h('p', { class: 'small muted', style: { margin: 0 } }, 'Nothing spent yet this month.'));
}

// ---------- Unchanged pieces ----------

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
      !canSync ? h('p', { class: 'small muted', style: { margin: 0 } }, 'Everything stays on this phone. Use Backups in Settings to keep a copy somewhere safe.') : null,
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

export { monthOf };
