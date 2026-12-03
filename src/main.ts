// Start-up: load the phone's copy, finish any sign-in redirect, start syncing, and draw the first screen.

import { showVisitor, startVisitors } from './ui/visitors.js';
import { hasSampleData } from './ui/sample.js';
import { openStore } from './data/kv.js';
import { Repo } from './data/repo.js';
import { Auth } from './sync/auth.js';
import { GraphDrive } from './sync/drive.js';
import { SyncEngine } from './sync/engine.js';
import { resolvePendingRates } from './core/currency.js';
import { App, type AppConfig } from './ui/app.js';
import { dashboard } from './ui/screens/dashboard.js';
import { entryScreen } from './ui/screens/entry.js';
import { transactionsScreen } from './ui/screens/transactions.js';
import { recurringEditScreen } from './ui/screens/recurring.js';
import { allTimeScreen } from './ui/screens/alltime.js';
import { budgetScreen } from './ui/screens/budget.js';
import { categoriesScreen } from './ui/screens/categories.js';
import { settingsScreen, backupsScreen, currencyScreen } from './ui/screens/settings.js';
import { appearanceScreen } from './ui/screens/appearance.js';
import { h } from './ui/h.js';

async function loadConfig(): Promise<AppConfig> {
  const redirectUri = location.origin + location.pathname;
  try {
    const res = await fetch('./config.json', { cache: 'no-store' });
    const json = await res.json();
    return { clientId: String(json.clientId ?? ''), redirectUri: json.redirectUri || redirectUri };
  } catch { return { clientId: '', redirectUri }; }
}

/** Some embedded views refuse web storage outright; give the app an in-memory stand-in so it still runs. */
function ensureStorage(name: 'localStorage' | 'sessionStorage') {
  try { const s = window[name]; s.setItem('et.probe', '1'); s.removeItem('et.probe'); return; } catch { /* refused */ }
  const data = new Map<string, string>();
  const mem = {
    get length() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, String(v)); },
    removeItem: (k: string) => { data.delete(k); },
    clear: () => data.clear(),
  };
  try { Object.defineProperty(window, name, { value: mem, configurable: true }); } catch (e) { console.warn(`Could not replace ${name}`, e); }
}

async function start() {
  const root = document.getElementById('app')!;
  ensureStorage('localStorage');
  ensureStorage('sessionStorage');
  const framed = (() => { try { return window.top !== window.self; } catch { return true; } })();
  // ?today=2027-03-18 pins "today" for demos and screenshots (kept for this tab only).
  const pin = new URLSearchParams(location.search).get('today');
  if (pin && /^\d{4}-\d{2}-\d{2}$/.test(pin)) { sessionStorage.setItem('et.today', pin); history.replaceState(null, '', location.pathname + location.hash); }

  const config = await loadConfig();
  const store = await openStore();
  const repo = new Repo(store.kv);
  await repo.load();
  // Sample data lives in 2027; before then, show it as of 18 Mar 2027 so the screens have something in them.
  if (!sessionStorage.getItem('et.today') && hasSampleData(repo) && new Date().getFullYear() < 2027) sessionStorage.setItem('et.today', '2027-03-18');

  const auth = new Auth({ clientId: config.clientId, redirectUri: config.redirectUri });
  let returnTo: string | null = null;
  if (auth.configured) {
    try { returnTo = await auth.handleRedirect(); } catch (e) { console.error(e); }
  }
  const drive = auth.configured && auth.signedIn ? new GraphDrive(() => auth.getToken()) : null;
  let app: App;
  const engine = new SyncEngine(repo, drive, {
    onStatus: () => { if (app && (app.route.name === 'home' || app.route.name === 'settings')) app.render(); },
    onNotice: (text) => app?.toast(text, undefined, 8000),
  });
  if (auth.configured && !auth.signedIn) engine.status.state = 'signed-out';
  app = new App(root, repo, engine, auth.configured ? auth : null, config);

  const media = matchMedia('(prefers-color-scheme: dark)');
  app.systemDark = media.matches;
  media.addEventListener('change', (e) => { app.systemDark = e.matches; app.render(); });

  app.register('home', dashboard);
  app.register('add', entryScreen);
  app.register('edit', entryScreen);
  app.register('transactions', transactionsScreen);
  app.register('recurring', recurringEditScreen);
  app.register('alltime', allTimeScreen);
  app.register('budget', budgetScreen);
  app.register('categories', categoriesScreen);
  app.register('settings', settingsScreen);
  app.register('backups', backupsScreen);
  app.register('currency', currencyScreen);
  app.register('appearance', appearanceScreen);

  window.addEventListener('hashchange', () => app.onRoute());
  if (returnTo && returnTo !== location.hash) location.hash = returnTo;
  app.onRoute();
  startVisitors(app);
  (window as unknown as { etVisitor: (n?: string) => boolean }).etVisitor = (n?: string) => showVisitor(app, n);
  if (auth.lastError) app.toast(auth.lastError, { label: 'Sign in', run: () => auth.signIn() }, 10000);

  // Saves run on open, when the app is hidden or closed, when the phone comes back online, and ~30 s after changes.
  const sync = () => engine.syncNow().then(() => { app.invalidate(); app.render(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void engine.syncNow(); else void sync(); });
  window.addEventListener('online', () => { void convertPending(); void sync(); });
  void sync();

  // Entries saved offline get their exchange rate as soon as there's a connection.
  const convertPending = async () => {
    for (const [year, doc] of repo.docs) {
      if (!doc.transactions.some((t) => t.amount === null && t.original && !t.deleted)) continue;
      const { doc: updated, converted } = await resolvePendingRates(doc, app.rates, new Date().toISOString());
      if (converted) { await repo.change(year, () => updated); app.toast(`${converted} entr${converted > 1 ? 'ies' : 'y'} converted with that day's rate`); engine.schedule(); }
    }
  };
  if (navigator.onLine) void convertPending();
  if (!store.persistent) app.toast("This browser view can't keep data: anything you enter will be gone when you close it", undefined, 12000);
  else if (framed) app.toast('Preview inside Claude: no install, OneDrive, exchange rates or downloads here. Data stays on this device.', undefined, 10000);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) app.toast('A new version is ready', { label: 'Update now', run: () => { worker.postMessage('skipWaiting'); } }, 15000);
        });
      });
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
    } catch (e) { console.warn('Service worker not registered', e); }
  }
}

start().catch((e) => {
  console.error(e);
  document.getElementById('app')!.replaceChildren(h('main', { class: 'screen' }, h('h1', null, 'The app could not start'), h('p', null, String(e?.message ?? e))));
});
