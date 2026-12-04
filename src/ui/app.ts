// The app shell: hash routing, rendering, the bottom bar, toasts and bottom sheets.

import { isoDate, monthOf, yearOf } from '../core/dates.js';
import { Ledger } from '../core/model.js';
import { monthWarnings } from '../core/warnings.js';
import { formatMoney } from '../core/money.js';
import { RateBook } from '../core/currency.js';
import type { Repo } from '../data/repo.js';
import type { SyncEngine, SyncStatus } from '../sync/engine.js';
import type { Auth } from '../sync/auth.js';
import { applyTheme } from './theme.js';
import { h, icon, ICONS, type Child } from './h.js';

export interface AppConfig { clientId: string; redirectUri: string; }

export interface Route { name: string; parts: string[]; params: URLSearchParams; path: string; }

export interface UIState {
  [key: string]: unknown;
}

export type Screen = (app: App) => Child;

export class App {
  ui: UIState = {};
  /** Form drafts keyed by route path; cleared when leaving the screen. */
  draft: Record<string, unknown> = {};
  route: Route = parseRoute('#/');
  private screens = new Map<string, Screen>();
  private lastPath = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private ledgerCache: { key: string; ledger: Ledger } | null = null;
  readonly rates: RateBook;
  systemDark = false;

  constructor(public root: HTMLElement, public repo: Repo, public engine: SyncEngine, public auth: Auth | null, public config: AppConfig) {
    this.rates = new RateBook(repo.rates, (m) => repo.saveRates(m));
    repo.onChange(() => { this.ledgerCache = null; });
  }

  register(name: string, screen: Screen) { this.screens.set(name, screen); }

  /** "Today" can be pinned with ?today=2027-03-18 for demos and tests. */
  today(): string {
    const pinned = sessionStorage.getItem('et.today');
    return pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned) ? pinned : isoDate(new Date());
  }
  thisMonth(): string { return monthOf(this.today()); }
  thisYear(): number { return yearOf(this.today()); }

  get ledger(): Ledger {
    const key = this.today() + ':' + Object.keys(this.repo.rates).length;
    if (!this.ledgerCache || this.ledgerCache.key !== key) this.ledgerCache = { key, ledger: new Ledger(this.repo.docs, this.today(), this.rates.lookup) };
    return this.ledgerCache.ledger;
  }

  invalidate() { this.ledgerCache = null; }

  currency(year = this.thisYear()): string { return this.ledger.currencyFor(year); }

  go(hash: string) { if (location.hash === hash) this.render(); else location.hash = hash; }
  back(fallback = '#/') { if (history.length > 1 && this.ui.cameFromApp) history.back(); else this.go(fallback); }

  onRoute() {
    this.route = parseRoute(location.hash);
    if (this.route.path !== this.lastPath) { this.draft = {}; this.ui.cameFromApp = !!this.lastPath; }
    this.render();
  }

  render() {
    applyTheme(this.repo.prefs, this.systemDark);
    const pathChanged = this.route.path !== this.lastPath;
    const focus = document.activeElement as HTMLElement | null;
    const focusKey = focus?.dataset?.k;
    const sel = focus instanceof HTMLInputElement && ['text', 'search', ''].includes(focus.type) ? [focus.selectionStart, focus.selectionEnd] : null;
    const scroll = window.scrollY;
    const screen = this.screens.get(this.route.name) ?? this.screens.get('home')!;
    let content: Child;
    this.ui.pageAlarm = undefined;
    try { content = screen(this); }
    catch (e) { console.error(e); content = h('div', { class: 'screen' }, h('div', { class: 'banner danger' }, icon(ICONS.alert), h('div', null, h('strong', null, 'Something went wrong on this screen'), String((e as Error).message)))); }
    // Alarm mode (spending above income this month) changes the look on every page: red tint and data colours, and
    // on pages other than Home a strip at the top that links back to Home. The dashboard decides for the month it shows.
    const nodes = flatten(content);
    const info = this.alarmFor(this.thisMonth());
    const alarm = this.route.name === 'home' && typeof this.ui.pageAlarm === 'boolean' ? (this.ui.pageAlarm as boolean) : info.on;
    document.body.classList.toggle('alarm-on', alarm);
    if (info.on && this.route.name !== 'home') {
      const main = nodes.find((n): n is HTMLElement => n instanceof HTMLElement && n.classList.contains('screen'));
      main?.prepend(alarmStrip(this, info.over));
    }
    this.root.replaceChildren(...nodes);
    if (pathChanged) { window.scrollTo(0, 0); this.lastPath = this.route.path; }
    else window.scrollTo(0, scroll);
    dispatchEvent(new CustomEvent('et:rendered', { detail: { pathChanged } }));
    if (focusKey) {
      const el = this.root.querySelector<HTMLElement>(`[data-k="${CSS.escape(focusKey)}"]`);
      if (el) { el.focus({ preventScroll: true }); if (sel && el instanceof HTMLInputElement) try { el.setSelectionRange(sel[0], sel[1]); } catch { /* not a text input */ } }
    }
  }

  toast(text: string, action?: { label: string; run: () => void }, ms = 5000) {
    document.querySelector('.snackbar')?.remove();
    // Shown at the top of the screen so it never covers the add button or the navigation; tap to dismiss.
    const bar = h('div', { class: 'snackbar', role: 'status' }, h('span', { style: { flex: '1', cursor: 'pointer' }, onclick: () => bar.remove() }, text),
      action ? h('button', { type: 'button', onclick: () => { bar.remove(); action.run(); } }, action.label) : null);
    document.body.appendChild(bar);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => bar.remove(), ms);
  }

  sheet(build: (close: () => void) => Child, label = 'Dialog'): void {
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
    const backdrop = h('div', { class: 'sheet-backdrop', onclick: (e: Event) => { if (e.target === backdrop) close(); } }, panel);
    panel.replaceChildren(...flatten(build(close)));
    document.body.appendChild(backdrop);
    document.addEventListener('keydown', onKey);
    (panel.querySelector('button, input, select') as HTMLElement | null)?.focus();
  }

  confirm(title: string, body: string, ok: string, opts: { danger?: boolean } = {}): Promise<boolean> {
    return new Promise((resolve) => {
      this.sheet((close) => [
        h('h2', null, title), h('p', { class: 'muted small', style: { margin: '0' } }, body),
        h('div', { class: 'actions' },
          h('button', { class: opts.danger ? 'btn block danger' : 'btn block', type: 'button', onclick: () => { close(); resolve(true); } }, ok),
          h('button', { class: 'btn block secondary', type: 'button', onclick: () => { close(); resolve(false); } }, 'Cancel')),
      ], title);
    });
  }

  /** Anything that changes data goes through here so the screen refreshes and a save is scheduled. */
  async act<T>(fn: () => Promise<T>): Promise<T | undefined> {
    try {
      const r = await fn();
      this.invalidate();
      this.engine.schedule();
      this.render();
      return r;
    } catch (e) {
      this.toast((e as Error).message || 'That did not work');
      return undefined;
    }
  }

  /** Spending above income in a month: spent > max(income received, income expected), once there is income or the month is over. */
  alarmFor(month: string): { on: boolean; over: number } {
    const t = this.ledger.monthTotals(month);
    const basis = Math.max(t.scheduledIncome, t.income);
    const on = t.spent > basis && (basis > 0 || this.ledger.isPast(month));
    return { on, over: on ? t.spent - basis : 0 };
  }

  statusLine(s: SyncStatus = this.engine.status): { text: string; cls: string } {
    const pending = this.repo.pendingCount();
    if (s.state === 'local') return { text: pending ? 'Saved on this phone' : 'Saved on this phone', cls: 'quiet' };
    if (s.state === 'saving') return { text: 'Saving to OneDrive…', cls: 'quiet' };
    if (s.state === 'offline') return { text: pending ? `${pending} change${pending > 1 ? 's' : ''} waiting · offline` : 'Offline', cls: pending ? 'waiting' : 'quiet' };
    if (s.state === 'signed-out') return { text: 'Sign in to save to OneDrive', cls: 'waiting' };
    if (s.state === 'error') return { text: "Couldn't save, will retry", cls: 'waiting' };
    if (pending) return { text: `${pending} change${pending > 1 ? 's' : ''} waiting`, cls: 'waiting' };
    return { text: s.lastSavedAt ? `Saved to OneDrive ${ago(s.lastSavedAt)}` : 'Saved to OneDrive', cls: '' };
  }

  budgetNeedsAttention(): boolean {
    const w = monthWarnings(this.ledger, this.thisMonth(), { warnAt: this.repo.prefs.warnAt, warnEarly: false });
    return w.some((x) => x.kind === 'categoryOver' || x.kind === 'categoryClose');
  }
}

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart, query = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || 'home', parts, params: new URLSearchParams(query), path: pathPart };
}

function flatten(c: Child): Node[] {
  const out: Node[] = [];
  const walk = (x: Child) => {
    if (x === null || x === undefined || x === false) return;
    if (Array.isArray(x)) { x.forEach(walk); return; }
    out.push(x instanceof Node ? x : document.createTextNode(String(x)));
  };
  walk(c);
  return out;
}

// ---------- Shared pieces ----------

function alarmStrip(app: App, over: number): HTMLElement {
  const money = formatMoney(over, app.currency(), { whole: true });
  return h('a', { class: 'alarm-strip', href: '#/', 'aria-label': `Spending above income this month, by ${money}. Go to Home` },
    h('div', { class: 'row' }, h('span', { class: 'pulse fa-dot', 'aria-hidden': 'true' }), h('span', { style: { flex: '1' } }, 'Spending above income'),
      h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, '−' + money), icon(ICONS.next, 16)),
    h('div', { class: 'tape fa-tape', 'aria-hidden': 'true' }));
}

export function navBar(app: App, active: 'home' | 'transactions' | 'alltime' | 'budget' | 'settings'): HTMLElement {
  const item = (key: typeof active, href: string, label: string, ic: string | string[], dot = false, alarm = false) =>
    h('a', { href, 'aria-current': key === active ? 'page' : null, 'aria-label': alarm ? `${label}, spending above income` : dot ? `${label}, needs attention` : null },
      alarm ? h('span', { class: 'alarm-dot fa-badge', 'aria-hidden': 'true' }) : dot ? h('span', { class: 'dot', 'aria-hidden': 'true' }) : null, icon(ic, 22), label);
  return h('nav', { class: 'nav', 'aria-label': 'Main' },
    item('home', '#/', 'Home', ICONS.home, false, app.alarmFor(app.thisMonth()).on),
    item('transactions', '#/transactions', 'Transactions', ICONS.list),
    item('alltime', '#/alltime', 'All Time', ICONS.bars),
    item('budget', '#/budget', 'Budget', ICONS.pie, app.budgetNeedsAttention()),
    item('settings', '#/settings', 'Settings', ICONS.gear));
}

export function fab(): HTMLElement {
  return h('a', { class: 'fab', href: '#/add', 'aria-label': 'Add an entry' }, icon(ICONS.plus, 26, { 'stroke-width': 2.4 }));
}

export function segmented<T extends string>(label: string, options: { value: T; label: Child }[], current: T, onPick: (v: T) => void): HTMLElement {
  return h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label },
    options.map((o) => h('button', { type: 'button', role: 'radio', 'aria-checked': o.value === current ? 'true' : 'false', onclick: () => onPick(o.value) }, o.label)));
}

export function switchControl(label: string, on: boolean, onToggle: (v: boolean) => void): HTMLElement {
  return h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label, onclick: () => onToggle(!on) }, h('span'));
}

export function topBar(title: string, back: string, right: Child = h('span', { style: { width: '44px' } })): HTMLElement {
  return h('header', { class: 'top-bar' },
    h('a', { class: 'icon-btn', href: back, 'aria-label': 'Back' }, icon(ICONS.back, 22)), h('h1', null, title), right);
}
