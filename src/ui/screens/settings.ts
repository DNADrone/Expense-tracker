import { dateLong, INCEPTION_DATE, isoDate, monthOf } from '../../core/dates.js';
import { COMMON_CURRENCIES, formatMoney, formatPlain, parseAmount, symbolFor } from '../../core/money.js';
import { reconvertYear } from '../../core/currency.js';
import { yearCsv } from '../../core/csv.js';
import { serialiseYearFile, APP_VERSION } from '../../core/schema.js';
import { Ledger } from '../../core/model.js';
import { ensureYear, setYearSettings } from '../../data/actions.js';
import { exportYearWorkbook } from '../../export/xlsx.js';
import { App, navBar, segmented, switchControl, topBar, ago } from '../app.js';
import { h, icon, ICONS, type Child } from '../h.js';
import { ACCENT_PRESETS, FONTS } from '../theme.js';
import { checkForUpdate, forceUpdate, runningBuild } from '../updates.js';
import { hasSampleData, removeSampleData } from '../sample.js';

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function settingsScreen(app: App): Child {
  const prefs = app.repo.prefs;
  const year = app.thisYear();
  const ledger = app.ledger;
  const cur = ledger.currencyFor(year);
  const firstYear = Math.max(2027, ledger.years.find((y) => y >= 2027) ?? 2027);
  const opening = ledger.doc(firstYear)?.openingSavings ?? null;
  const auth = app.auth;
  const status = app.statusLine();
  const accent = ACCENT_PRESETS.find((p) => p.hex.toLowerCase() === prefs.accent.toLowerCase())?.name ?? 'Custom';
  const exportYear = (app.ui.exportYear as number | undefined) ?? (ledger.years.includes(year) ? year : ledger.years[ledger.years.length - 1] ?? year);
  const pinned = sessionStorage.getItem('et.today');

  const row = (title: Child, sub: Child, action: Child) => h('div', { class: 'row' }, h('div', { class: 'row-main' }, h('span', { style: { fontSize: '0.9375rem' } }, title), sub ? h('span', { class: 'row-sub' }, sub) : null), action);

  return [
    h('main', { class: 'screen' },
      h('h1', null, 'Settings'),
      pinned ? h('div', { class: 'banner info' }, icon(ICONS.alert), h('div', { style: { flex: 1 } }, `Showing the app as if today were ${dateLong(pinned)}.`),
        h('button', { class: 'link-btn', type: 'button', onclick: () => { sessionStorage.removeItem('et.today'); app.invalidate(); app.render(); } }, 'Use today')) : null,

      h('section', { class: 'card', 'aria-labelledby': 'warn-h', style: { gap: '10px' } },
        h('h2', { id: 'warn-h' }, 'Warnings and savings'),
        h('span', { class: 'small', id: 'warn-at' }, 'Warn me when a budget reaches'),
        segmented('Warning level', [70, 80, 90].map((v) => ({ value: String(v), label: `${v}%` })), String(prefs.warnAt), (v) => app.act(() => app.repo.setPrefs({ warnAt: Number(v) }))),
        h('div', { class: 'row', style: { borderTop: '1px solid var(--divider)' } },
          h('div', { class: 'row-main' }, h('span', null, 'Warn early'), h('span', { class: 'row-sub' }, 'When the month-end projection goes over')),
          switchControl('Warn early', prefs.warnEarly, (v) => app.act(() => app.repo.setPrefs({ warnEarly: v })))),
        h('div', { class: 'row', style: { borderTop: '1px solid var(--divider)' } },
          h('div', { class: 'row-main' }, h('span', null, 'Low-savings warning'), h('span', { class: 'row-sub' }, 'A small sign on the dashboard when the month-end projection leaves too little of your income')),
          switchControl('Low-savings warning', prefs.lowWarn, (v) => app.act(() => app.repo.setPrefs({ lowWarn: v })))),
        prefs.lowWarn ? [
          h('span', { class: 'small', id: 'low-at' }, 'Warn when the projection leaves less than'),
          segmented('Low-savings level', [5, 10, 15, 20, 25].map((v) => ({ value: String(v), label: `${v}%` })), String(prefs.lowWarnPct), (v) => app.act(() => app.repo.setPrefs({ lowWarnPct: Number(v) }))),
          (() => {
            const t = ledger.monthTotals(app.thisMonth());
            const income = Math.max(t.scheduledIncome, t.income);
            return income ? h('span', { class: 'tiny muted' }, `${prefs.lowWarnPct}% of this month's ${formatMoney(income, cur, { whole: true })} income is ${formatMoney(Math.round((income * prefs.lowWarnPct) / 100), cur, { whole: true })}. Below that, the warning shows.`) : null;
          })(),
        ] : null,
        h('label', { class: 'row', style: { borderTop: '1px solid var(--divider)' } },
          h('div', { class: 'row-main' }, h('span', null, 'Savings before 1 Jan 2027'), h('span', { class: 'row-sub' }, 'Optional. Added to what the app tracks')),
          h('input', { class: 'input small', inputmode: 'decimal', value: opening !== null ? formatPlain(opening, ledger.currencyFor(firstYear)) : '', placeholder: 'None', 'aria-label': 'Savings before 1 January 2027',
            onchange: (e: Event) => {
              const t = (e.target as HTMLInputElement).value.trim();
              const v = t ? parseAmount(t, cur) : null;
              if (t && v === null) { app.toast('Enter an amount'); return; }
              void app.act(async () => { await ensureYear(app.repo, firstYear); await setYearSettings(app.repo, firstYear, { openingSavings: v }); });
            } }))),

      h('section', { class: 'card tight', 'aria-label': 'Currency and storage' },
        row('Primary currency', `${symbolFor(cur).trim()} ${cur}`, h('a', { class: 'link-btn', href: '#/currency' }, 'Change')),
        auth?.configured
          ? row('OneDrive', auth.signedIn ? h('span', { style: { color: status.cls === '' ? 'var(--good)' : status.cls === 'waiting' ? 'var(--warn)' : 'var(--muted)' } }, `${auth.account?.username || auth.account?.name || 'Signed in'} · ${status.text}`) : 'Not signed in',
            auth.signedIn ? h('button', { class: 'btn secondary', type: 'button', style: { minHeight: '36px' }, onclick: async () => { await app.engine.syncNow(); app.render(); app.toast(app.statusLine().text); } }, 'Save now')
              : h('button', { class: 'btn', type: 'button', style: { minHeight: '36px' }, onclick: () => auth.signIn() }, 'Sign in'))
          : row('OneDrive', 'Not set up yet: add your Microsoft app ID to config.json (see README). Everything is saved on this phone.', null),
        auth?.configured ? row('Backups', `Every ${prefs.backupEveryDays} days · keep last ${prefs.backupsToKeep}`, h('a', { class: 'link-btn', href: '#/backups' }, 'Restore')) : null,
        auth?.signedIn ? row('Signed in', auth.account?.name ?? '', h('button', { class: 'link-btn', type: 'button', onclick: async () => {
          if (await app.confirm('Sign out of OneDrive?', 'Your data stays on this phone and in OneDrive. Changes made while signed out are saved when you sign in again.', 'Sign out')) { auth.signOut(); app.engine.status.state = 'signed-out'; app.render(); }
        } }, 'Sign out')) : null),

      h('a', { class: 'card', href: '#/appearance', style: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text)' }, 'aria-label': 'Appearance' },
        h('span', { style: { display: 'flex', alignItems: 'center', gap: '12px', minWidth: '0' } },
          h('span', { 'aria-hidden': 'true', style: { width: '40px', height: '40px', borderRadius: 'var(--radius-sm)', background: 'var(--accent-tint)', color: 'var(--accent-text)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: '0' } }, icon(ICONS.palette)),
          h('span', { class: 'row-main' }, h('span', { style: { fontWeight: '600' } }, 'Appearance'),
            h('span', { class: 'row-sub' }, `${accent} · ${prefs.theme === 'auto' ? 'Auto' : prefs.theme === 'dark' ? 'Dark' : 'Light'} · ${prefs.tone[0].toUpperCase() + prefs.tone.slice(1)} · ${FONTS[prefs.font].label}`))),
        icon(ICONS.next, 18)),

      h('section', { class: 'card', 'aria-labelledby': 'exp-h' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('h2', { id: 'exp-h' }, 'Export'),
          ledger.years.length > 1 ? h('select', { class: 'input small', style: { width: 'auto', minHeight: '32px' }, 'aria-label': 'Year to export', onchange: (e: Event) => { app.ui.exportYear = Number((e.target as HTMLSelectElement).value); app.render(); } },
            ledger.years.map((y) => h('option', { value: y, selected: y === exportYear }, String(y)))) : null),
        h('button', { class: 'btn block', type: 'button', disabled: !ledger.doc(exportYear), onclick: async () => {
          try {
            app.toast('Preparing the workbook…', undefined, 2000);
            const { bytes, notes } = await exportYearWorkbook(new Ledger(app.repo.docs, app.today(), app.rates.lookup), exportYear, './template/expenditure-tracker-v2.xlsx');
            download(`Expenditure Tracker ${exportYear}.xlsx`, bytes as BlobPart, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            app.toast(notes.length ? notes.join(' ') : 'Workbook downloaded', undefined, 7000);
          } catch (e) { app.toast('Export failed: ' + (e as Error).message); }
        } }, icon(ICONS.download, 18), 'Export to Excel (v2 layout)'),
        h('div', { class: 'grid2' },
          h('button', { class: 'btn secondary', type: 'button', disabled: !ledger.doc(exportYear), onclick: () => download(`expenses-${exportYear}.csv`, yearCsv(app.ledger, exportYear), 'text/csv') }, 'Export CSV'),
          h('button', { class: 'btn secondary', type: 'button', disabled: !ledger.doc(exportYear), onclick: () => download(`expenses-${exportYear}.json`, serialiseYearFile(app.repo.docs.get(exportYear)!), 'application/json') }, 'Download backup'))),

      hasSampleData(app.repo) ? h('section', { class: 'card' }, h('h2', null, 'Sample data'),
        h('p', { class: 'small muted', style: { margin: 0 } }, 'The sample entries and recurring payments can be removed in one go. Your own entries are kept.'),
        h('button', { class: 'btn secondary', type: 'button', onclick: async () => { await app.act(() => removeSampleData(app.repo)); sessionStorage.removeItem('et.today'); app.invalidate(); app.toast('Sample data removed'); app.render(); } }, 'Remove sample data')) : null,

      appVersionCard(app),

      h('p', { class: 'tiny muted', style: { textAlign: 'center', margin: '8px 0 0' } }, `Expense Tracker ${APP_VERSION} · data in OneDrive › Apps › Expense Tracker · All Time from ${dateLong(INCEPTION_DATE)}`)),
    navBar(app, 'settings'),
  ];
}

// ---------- Backups ----------

export function backupsScreen(app: App): Child {
  const list = app.ui.backups as { name: string; year: number; date: string }[] | undefined;
  const err = app.ui.backupsError as string | undefined;
  if (!list && !err && app.engine.drive) {
    app.ui.backups = undefined;
    app.engine.listBackups().then((l) => { app.ui.backups = l; app.render(); }).catch((e) => { app.ui.backupsError = (e as Error).message; app.render(); });
  }
  const label = (b: { date: string; name: string }) => /^v\d+$/.test(b.date) ? `Before upgrade (format ${b.date})` : b.name.includes('before-restore') ? `${dateLong(b.date)} · before a restore` : dateLong(b.date);
  return h('main', { class: 'screen' },
    topBar('Backups', '#/settings'),
    h('p', { class: 'small muted', style: { margin: 0 } }, 'Weekly copies of each year, kept in OneDrive › Apps › Expense Tracker › backups. Restoring first saves the current file as a backup, so a restore can be undone.'),
    !app.engine.drive ? h('p', { class: 'empty' }, 'Backups need OneDrive. Sign in from Settings.') :
      err ? h('div', { class: 'banner danger' }, icon(ICONS.alert), h('div', null, err)) :
        !list ? h('p', { class: 'empty' }, 'Loading…') :
          !list.length ? h('p', { class: 'empty' }, 'No backups yet. The first one is made in the first week with changes.') :
            h('div', { class: 'list-card' }, list.map((b) => h('div', { class: 'entry' },
              h('span', { class: 'row-main' }, h('span', { class: 'row-title' }, `${b.year} · ${label(b)}`), h('span', { class: 'row-sub' }, b.name)),
              h('button', { class: 'btn secondary', type: 'button', style: { minHeight: '36px' }, onclick: async () => {
                if (!(await app.confirm(`Restore ${b.year}?`, `${b.year} goes back to this copy on every device. Entries added since will be marked deleted. The current file is backed up first.`, 'Restore'))) return;
                try { await app.engine.restoreBackup(b.name); app.invalidate(); app.ui.backups = undefined; app.toast(`${b.year} restored`); app.go('#/'); }
                catch (e) { app.toast((e as Error).message); }
              } }, 'Restore')))));
}

// ---------- Primary currency ----------

export function currencyScreen(app: App): Child {
  const year = app.thisYear();
  const doc = app.repo.docs.get(year);
  const cur = app.ledger.currencyFor(year);
  const target = (app.ui.newCurrency as string | undefined) ?? COMMON_CURRENCIES.find((c) => c !== cur)!;
  const preview = app.ui.currencyPreview as { currency: string; spentBefore: number; spentAfter: number; budgetAfter: number; doc: unknown } | undefined;
  const busy = app.ui.currencyBusy as string | undefined;
  const run = async () => {
    if (!doc) return;
    app.ui.currencyBusy = 'Fetching exchange rates…'; app.render();
    try {
      const converted = await reconvertYear(doc, target, app.rates, new Date().toISOString());
      const before = new Ledger([doc], app.today()); const after = new Ledger([converted], app.today());
      let sb = 0, sa = 0;
      for (const m of before.yearMonths(year)) { if (m > monthOf(app.today())) break; sb += before.monthTotals(m).spent; sa += after.monthTotals(m).spent; }
      app.ui.currencyPreview = { currency: target, spentBefore: sb, spentAfter: sa, budgetAfter: after.totalBudget(year), doc: converted };
    } catch (e) { app.toast((e as Error).message); }
    app.ui.currencyBusy = undefined; app.render();
  };
  return h('main', { class: 'screen' },
    topBar('Primary currency', '#/settings'),
    h('p', { class: 'small muted', style: { margin: 0 } }, `${year} is kept in ${symbolFor(cur).trim()} ${cur}. Changing it re-converts this year: every entry at its own date's rate, and entries first typed in the new currency use their original amounts. Earlier years keep their currency; All Time converts them for display.`),
    h('div', { class: 'field' }, h('label', { for: 'newcur' }, 'New primary currency'),
      h('select', { id: 'newcur', class: 'input', onchange: (e: Event) => { app.ui.newCurrency = (e.target as HTMLSelectElement).value; app.ui.currencyPreview = undefined; app.render(); } },
        COMMON_CURRENCIES.filter((c) => c !== cur).map((c) => h('option', { value: c, selected: c === target }, `${symbolFor(c).trim()} ${c}`)))),
    !preview ? h('button', { class: 'btn block', type: 'button', disabled: !!busy || !doc, onclick: run }, busy ?? 'Preview the new totals') : [
      h('section', { class: 'card' }, h('h2', null, 'Preview'),
        h('p', { class: 'small', style: { margin: 0 } }, `Spent so far in ${year}: ${formatMoney(preview.spentBefore, cur)} → ${formatMoney(preview.spentAfter, preview.currency)}`),
        h('p', { class: 'small', style: { margin: 0 } }, `Monthly budget: ${formatMoney(preview.budgetAfter, preview.currency)}`)),
      h('button', { class: 'btn block', type: 'button', onclick: async () => {
        await app.act(() => app.repo.putYear(preview.doc as never, { dirty: true, changedSinceBackup: true }));
        app.ui.currencyPreview = undefined; app.toast(`${year} is now in ${preview.currency}`); app.go('#/settings');
      } }, `Switch ${year} to ${preview.currency}`),
    ]);
}

export { ago, isoDate };

const builtLabel = (b: { version: string; builtAt: string }) => {
  const d = new Date(b.builtAt);
  const when = isNaN(d.getTime()) ? '' : ` · ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
  return `${b.version.slice(0, 7)}${when}`;
};

/** App version: what this phone runs, whether the website has newer, and a button that reloads every app file fresh. */
function appVersionCard(app: App) {
  const mineEl = h('span', null, 'This phone: …');
  const webEl = h('span', null, ' · checking for updates…');
  void runningBuild().then((b) => { mineEl.textContent = `This phone: ${b ? builtLabel(b) : 'unknown'}`; });
  void checkForUpdate().then((r) => {
    webEl.textContent = r === 'latest' ? ' · up to date' : r === 'newer' ? ' · a newer version is ready: tap Update app now' : r === 'offline' ? " · offline, can't check" : '';
  });
  const btn = h('button', { class: 'btn secondary', type: 'button' }, 'Update app now') as HTMLButtonElement;
  btn.onclick = async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Updating…';
    if ((await forceUpdate()) === 'offline') {
      btn.disabled = false;
      btn.textContent = 'Update app now';
      app.toast('No connection. Try again when online.');
    }
  };
  return h('section', { class: 'card', 'aria-labelledby': 'ver-h' },
    h('h2', { id: 'ver-h' }, 'App version'),
    h('p', { class: 'small muted', style: { margin: 0 } }, mineEl, webEl),
    h('p', { class: 'tiny muted', style: { margin: 0 } }, 'Updates arrive on their own when the app is opened or brought back. If it seems stuck on an old version, this reloads every app file fresh from the website. Your entries and settings are kept.'),
    btn);
}
