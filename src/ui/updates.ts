// Keeps the installed app up to date. The service worker serves the app's files from the phone, so a new version
// only arrives when the browser checks sw.js and the waiting worker takes over. Phones mostly resume the app from
// the background rather than reopening it, which never triggers a check, so this checks on every resume and every
// half hour, and swaps a downloaded version in at a moment that loses nothing: straight away at start-up, when the
// app goes to the background (unless an entry is half-typed), or when "Update now" is tapped.
import type { App } from './app.js';

let reg: ServiceWorkerRegistration | null = null;
let ready: (r: ServiceWorkerRegistration | null) => void = () => {};
const regReady = new Promise<ServiceWorkerRegistration | null>((r) => { ready = r; });
let app: App | null = null;

const busy = () => !!app && (app.route.name === 'add' || app.route.name === 'edit' || !!document.querySelector('.sheet-backdrop'));

function apply() {
  reg?.waiting?.postMessage('skipWaiting');
}

function offer() {
  if (!app || !reg?.waiting) return;
  if (document.hidden && !busy()) { apply(); return; }
  app.toast('A new version is ready', { label: 'Update now', run: apply }, 30000);
}

export async function startUpdates(a: App) {
  app = a;
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) { ready(null); return; }
  try {
    reg = (await navigator.serviceWorker.register('./sw.js')) ?? null;
  } catch (e) {
    console.warn('Service worker not registered', e);
    ready(null);
    return;
  }
  ready(reg);
  if (!reg) return;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  // Downloaded last time but never switched on: switch it on now, before anything is typed.
  if (reg.waiting && navigator.serviceWorker.controller) { apply(); return; }
  reg.addEventListener('updatefound', () => {
    const worker = reg!.installing;
    worker?.addEventListener('statechange', () => { if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(); });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (reg?.waiting && !busy()) apply(); }
    else void reg?.update().catch(() => {});
  });
  setInterval(() => { if (!document.hidden) void reg?.update().catch(() => {}); }, 30 * 60_000);
}

/** Asks the website whether there is a newer version (the browser's own check, which skips the saved files).
 *  'newer' means it has been downloaded and is waiting; 'latest' means this phone has the current one. */
export async function checkForUpdate(): Promise<'newer' | 'latest' | 'offline' | 'unavailable'> {
  const r = await Promise.race([regReady, new Promise<null>((d) => setTimeout(() => d(null), 5000))]);
  if (!r) return 'unavailable';
  if (!navigator.onLine) return 'offline';
  try { await r.update(); } catch { return 'offline'; }
  const w = r.installing;
  if (w) {
    await new Promise<void>((done) => {
      const t = setTimeout(done, 15000);
      w.addEventListener('statechange', () => { if (w.state !== 'installing') { clearTimeout(t); done(); } });
    });
  }
  return r.waiting ? 'newer' : 'latest';
}

/** Settings › Update app now. Throws away the app files saved on the phone (entries and settings live elsewhere and
 *  are kept) and reloads, so every file comes fresh from the website. Needs a connection, or the app could not reopen. */
export async function forceUpdate(): Promise<'offline' | 'reloading'> {
  const status = await checkForUpdate();
  if (status === 'offline' || !navigator.onLine) return 'offline';
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    await Promise.all(regs.map((x) => x.unregister()));
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('expense-tracker-')).map((k) => caches.delete(k)));
  } catch (e) {
    console.warn('Could not clear the saved app files', e);
  }
  location.reload();
  return 'reloading';
}

/** The build this phone is running: the name of its saved-files store, and the version.json saved in it. */
export async function runningBuild(): Promise<{ version: string; builtAt: string } | null> {
  try {
    const keys = (await caches.keys()).filter((k) => k.startsWith('expense-tracker-'));
    if (!keys.length) return null;
    // Oldest first: while a new version waits, the older store is the one still running.
    const key = keys[0];
    const res = await (await caches.open(key)).match('./version.json', { ignoreSearch: true });
    const info = res ? await res.json() : null;
    return { version: key.slice('expense-tracker-'.length), builtAt: info?.builtAt ?? '' };
  } catch {
    return null;
  }
}
