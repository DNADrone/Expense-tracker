import { allTimeSummary } from '../../core/alltime.js';
import { dateLong, monthShortYear } from '../../core/dates.js';
import { formatMoney } from '../../core/money.js';
import { App, fab, navBar } from '../app.js';
import { h, type Child } from '../h.js';
import { plantCard, plantYears, stampsCard } from '../plant.js';

export function allTimeScreen(app: App): Child {
  const ledger = app.ledger;
  const sum = allTimeSummary(ledger);
  const cur = ledger.currencyFor(app.thisYear());
  const money = (v: number) => formatMoney(v, cur, { whole: true });
  const max = Math.max(1, ...sum.years.map((y) => Math.max(y.income, y.spent)));
  const q = ((app.ui.atSearch as string) ?? '').trim().toLowerCase();
  const results = q ? ledger.allTransactions().filter(({ t }) => [t.description, ledger.category(t.categoryId)?.name ?? '', t.notes].join(' ').toLowerCase().includes(q)).sort((a, b) => (a.t.date < b.t.date ? 1 : -1)).slice(0, 50) : [];
  const remoteOnly = app.repo.device.remoteYears.filter((y) => !ledger.years.includes(y));
  const lowest = sum.savings.length ? sum.savings.reduce((a, b) => (b.balance < a.balance ? b : a)) : null;
  const dips = sum.savings.filter((s) => s.change < 0);
  const py = plantYears(app);

  return [
    h('main', { class: 'screen' },
      h('header', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px' } },
        h('div', null, h('p', { class: 'eyebrow' }, 'Since 1 January 2027'), h('h1', null, 'All Time')),
        py ? h('label', { class: 'year-pick' }, 'Year',
          h('select', { class: 'input', onchange: (e: Event) => { app.ui.plantYear = Number((e.target as HTMLSelectElement).value); app.ui.plantAnimAt = Date.now(); app.ui.plantBloom = false; app.ui.plantSel = undefined; app.render(); } },
            py.years.map((y) => h('option', { value: y, selected: y === py.year }, String(y))))) : null),
      !sum.years.length ? h('p', { class: 'empty' }, 'All Time starts on 1 January 2027. Totals appear here once there are entries from then on.') : [
        plantCard(app),
        h('section', { class: 'card', 'aria-label': 'All-time totals' },
          h('div', { class: 'stat-grid', style: { borderTop: '0', paddingTop: '0' } },
            h('div', null, h('p', { class: 'stat-label' }, 'Income'), h('p', { class: 'stat-value' }, money(sum.total.income))),
            h('div', null, h('p', { class: 'stat-label' }, 'Spent'), h('p', { class: 'stat-value' }, money(sum.total.spent))),
            h('div', null, h('p', { class: 'stat-label' }, 'Saved'), h('p', { class: 'stat-value', style: sum.total.saved < 0 ? { color: 'var(--danger)' } : {} }, money(sum.total.saved)))),
          h('p', { class: 'small muted', style: { margin: 0 } }, `Average spending ${money(sum.total.avgMonthlySpend)} a month over ${sum.total.months} month${sum.total.months === 1 ? '' : 's'}.`)),
        stampsCard(app),
        h('section', { class: 'card', 'aria-label': 'Each year' },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('h2', null, 'By year'),
            h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: '#E8833A' } }), 'Income'), h('span', null, h('i', { style: { background: '#B4386A' } }), 'Spent'))),
          sum.years.map((y) => h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '6px' } },
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
              h('strong', null, String(y.year), !y.complete ? h('span', { class: 'tiny muted', style: { fontWeight: '400' } }, ` · ${y.months} month${y.months === 1 ? '' : 's'} so far`) : null),
              h('span', { class: 'small', style: { color: y.saved < 0 ? 'var(--danger)' : 'var(--good)', fontWeight: '600' } }, `${y.saved < 0 ? '' : '+'}${formatMoney(y.saved, y.currency, { whole: true })} saved`)),
            h('div', { class: 'track', style: { height: '10px', background: 'transparent' } }, h('span', { style: { width: `${(y.income / max) * 100}%`, background: '#E8833A' } })),
            h('div', { class: 'track', style: { height: '10px', background: 'transparent' } }, h('span', { style: { width: `${(y.spent / max) * 100}%`, background: '#B4386A' } })),
            h('p', { class: 'tiny muted', style: { margin: 0 } },
              `${formatMoney(y.income, y.currency, { whole: true })} in · ${formatMoney(y.spent, y.currency, { whole: true })} out · ${formatMoney(y.avgMonthlySpend, y.currency, { whole: true })} a month`,
              y.spendChange !== null ? ` · spending ${y.spendChange >= 0 ? '+' : ''}${Math.round(y.spendChange * 100)}% a month vs ${y.year - 1}` : '')))),
        sum.savings.length ? h('section', { class: 'card', 'aria-label': 'Savings balance' },
          h('h2', null, 'Savings balance'),
          h('p', { class: 'big-number', style: { fontSize: '1.5rem' } }, money(sum.savings[sum.savings.length - 1].balance)),
          savingsSpark(sum.savings),
          dips.length ? h('p', { class: 'small muted', style: { margin: 0 } }, `${dips.length} month${dips.length === 1 ? '' : 's'} ate into savings`,
            lowest ? `; the lowest point was ${money(lowest.balance)} in ${monthShortYear(lowest.month)}.` : '.') : h('p', { class: 'small muted', style: { margin: 0 } }, 'No month has eaten into savings so far.')) : null,
        sum.categories.length ? h('section', { class: 'card', 'aria-label': 'Spending by category across years' },
          h('h2', null, 'Categories across years'),
          h('div', { class: 'divided' }, sum.categories.slice(0, 12).map((c) => h('div', { class: 'row', style: { minHeight: '40px', padding: '8px 0' } },
            h('span', { class: 'small' }, c.name),
            h('span', { class: 'small muted', style: { textAlign: 'right' } }, sum.years.map((y) => `${y.year}: ${formatMoney(c.perYear[y.year] ?? 0, y.currency, { whole: true })}`).join(' · ')))))) : null,
      ],
      remoteOnly.length ? h('p', { class: 'tiny muted' }, `Still downloading ${remoteOnly.join(', ')} from OneDrive.`) : null,
      h('section', { class: 'card', 'aria-label': 'Search every year' },
        h('h2', null, 'Search every year'),
        h('input', { class: 'input', type: 'search', placeholder: 'e.g. Tesco, holiday', value: (app.ui.atSearch as string) ?? '', 'data-k': 'atsearch', oninput: (e: Event) => { app.ui.atSearch = (e.target as HTMLInputElement).value; app.render(); } }),
        q ? (results.length ? h('div', { class: 'divided' }, results.map(({ t, year }) => h('a', { class: 'row', href: `#/edit/${encodeURIComponent(t.id)}` },
          h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, t.description || ledger.category(t.categoryId)?.name || 'Entry'), h('span', { class: 'row-sub' }, `${dateLong(t.date)} · ${ledger.category(t.categoryId)?.name ?? ''}`)),
          h('span', { class: 'amount' }, t.amount === null ? 'Needs rate' : formatMoney(t.amount, ledger.currencyFor(year))))))
          : h('p', { class: 'small muted', style: { margin: 0 } }, 'Nothing found.')) : null)),
    fab(),
    navBar(app, 'alltime'),
  ];
}

function savingsSpark(points: { month: string; balance: number }[]) {
  const W = 318, H = 70;
  const min = Math.min(0, ...points.map((p) => p.balance)), max = Math.max(1, ...points.map((p) => p.balance));
  const x = (i: number) => (points.length === 1 ? W / 2 : (i / (points.length - 1)) * (W - 8) + 4);
  const y = (v: number) => H - 6 - ((v - min) / (max - min || 1)) * (H - 12);
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'chart'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Savings balance month by month');
  const line = document.createElementNS(svgNS, 'polyline');
  line.setAttribute('points', points.map((p, i) => `${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' '));
  line.setAttribute('fill', 'none'); line.setAttribute('stroke', 'var(--good)'); line.setAttribute('stroke-width', '2.5'); line.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(line);
  points.forEach((p, i) => {
    if (i === 0 || p.balance >= points[i - 1].balance) return;
    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('cx', x(i).toFixed(1)); dot.setAttribute('cy', y(p.balance).toFixed(1)); dot.setAttribute('r', '3.5'); dot.setAttribute('fill', 'var(--danger)');
    svg.appendChild(dot);
  });
  return svg;
}
