// The sync engine: copies the phone's working copy to OneDrive and merges in changes from other devices.
// Saves use If-Match with the file's eTag; a 412 means another device saved first, so the engine downloads
// that copy, merges record by record, and tries again (up to 3 times).

import { isoDate, yearOf } from '../core/dates.js';
import { mergeYearFiles, sameContent } from '../core/merge.js';
import { buildNextYear, purgeOldDeletes, rolloverDue } from '../core/rollover.js';
import {
  fileNameFor, parseYearFileText, serialiseYearFile, validatePrefs, yearFromFileName, PREFS_VERSION, type YearFile,
} from '../core/schema.js';
import type { Repo } from '../data/repo.js';
import { DriveError, type Drive } from './drive.js';

export type SyncState = 'local' | 'signed-out' | 'idle' | 'saving' | 'offline' | 'error';

export interface SyncStatus {
  state: SyncState;
  lastSavedAt: string | null;
  pending: number;
  message: string | null;
}

export interface EngineOptions {
  delayMs?: number;
  onStatus?: (s: SyncStatus) => void;
  onNotice?: (text: string) => void;
  today?: () => string;
}

const PREFS_FILE = 'preferences.json';
const BACKUP_DIR = 'backups';

export class SyncEngine {
  status: SyncStatus = { state: 'local', lastSavedAt: null, pending: 0, message: null };
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: Promise<void> | null = null;
  private again = false;

  constructor(private repo: Repo, public drive: Drive | null, private opts: EngineOptions = {}) {
    this.status.pending = repo.pendingCount();
    const saved = [...repo.meta.values()].map((m) => m.savedAt).filter(Boolean).sort().pop() ?? null;
    this.status.lastSavedAt = saved;
    if (drive) this.status.state = 'idle';
  }

  private today(): string { return this.opts.today ? this.opts.today() : isoDate(new Date()); }

  private setStatus(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch, pending: this.repo.pendingCount() };
    this.opts.onStatus?.(this.status);
  }

  /** Save about 30 seconds after the last change, so a burst of entries goes up as one save. */
  schedule(): void {
    this.setStatus({});
    if (!this.drive) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; void this.syncNow(); }, this.opts.delayMs ?? 30000);
  }

  /** Run a full sync now (open, close, online, "Save now"). Calls made while one is running are folded into one more run. */
  syncNow(): Promise<void> {
    if (!this.drive) { this.setStatus({ state: 'local' }); return Promise.resolve(); }
    if (this.running) { this.again = true; return this.running; }
    this.running = (async () => {
      try {
        do { this.again = false; await this.syncOnce(); } while (this.again);
      } finally { this.running = null; }
    })();
    return this.running;
  }

  private async syncOnce(): Promise<void> {
    const drive = this.drive!;
    this.setStatus({ state: 'saving', message: null });
    try {
      await this.pull();
      await this.rollover();
      for (const y of this.repo.dirtyYears()) await this.saveYear(y);
      await this.syncPrefs();
      await this.weeklyBackups();
      await this.repo.setDevice({ lastSyncError: null }, false);
      this.setStatus({ state: 'idle', message: null });
    } catch (e) {
      const err = e as Error;
      if (err.name === 'NeedsSignIn') { this.setStatus({ state: 'signed-out', message: 'Sign in to save to OneDrive' }); return; }
      if (err instanceof DriveError && err.isOffline) { this.setStatus({ state: 'offline', message: 'Offline: changes are kept on this phone' }); return; }
      await this.repo.setDevice({ lastSyncError: err.message }, false);
      this.setStatus({ state: 'error', message: "Couldn't save, will retry" });
      console.error(err);
    }
    void drive;
  }

  /** Download yearly files that changed on OneDrive and merge them into the phone's copy. */
  async pull(): Promise<void> {
    const drive = this.drive!;
    const items = await drive.list('');
    const years: number[] = [];
    for (const it of items) {
      const year = yearFromFileName(it.name);
      if (year === null) continue;
      years.push(year);
      const meta = this.repo.getMeta(year);
      if (meta.eTag === it.eTag && this.repo.docs.has(year)) continue;
      await this.pullYear(year);
    }
    await this.repo.setDevice({ remoteYears: years.sort() }, false);
  }

  private async pullYear(year: number): Promise<{ eTag: string } | null> {
    const remote = await this.drive!.read(fileNameFor(year));
    if (!remote) return null;
    let parsed;
    try { parsed = parseYearFileText(remote.text); }
    catch (e) {
      // A damaged or hand-edited file: keep the phone's copy and say so. The next save will replace it.
      this.opts.onNotice?.(`${fileNameFor(year)} on OneDrive failed its check (${(e as Error).message}). The copy on this phone was kept.`);
      await this.repo.setMeta(year, { eTag: remote.item.eTag, dirty: true });
      return { eTag: remote.item.eTag };
    }
    const local = this.repo.docs.get(year);
    const meta = this.repo.getMeta(year);
    if (parsed.readOnly) {
      await this.repo.putYear(parsed.doc, { eTag: remote.item.eTag, dirty: false, readOnly: true });
      this.opts.onNotice?.(`${year} was saved by a newer version of the app. Update the app to edit it.`);
      return { eTag: remote.item.eTag };
    }
    const upgradeBackup = parsed.upgraded ? { fromVersion: parsed.fromVersion, text: remote.text } : meta.upgradeBackup;
    if (!local) {
      await this.repo.putYear(parsed.doc, { eTag: remote.item.eTag, dirty: parsed.upgraded, readOnly: false, upgradeBackup });
      return { eTag: remote.item.eTag };
    }
    const merged = mergeYearFiles(local, parsed.doc);
    const dirty = parsed.upgraded || meta.dirty || !sameContent(merged, parsed.doc);
    await this.repo.putYear(merged, { eTag: remote.item.eTag, dirty, readOnly: false, upgradeBackup, changedSinceBackup: meta.changedSinceBackup || !sameContent(merged, local) });
    return { eTag: remote.item.eTag };
  }

  /** Save one year's file, merging if another device saved first. */
  async saveYear(year: number): Promise<void> {
    const drive = this.drive!;
    for (let attempt = 0; attempt < 3; attempt++) {
      const doc = this.repo.docs.get(year);
      const meta = this.repo.getMeta(year);
      if (!doc || meta.readOnly) return;
      if (meta.upgradeBackup) {
        try { await drive.write(`${BACKUP_DIR}/expenses-${year}.v${meta.upgradeBackup.fromVersion}.json`, meta.upgradeBackup.text, { failIfExists: true }); }
        catch (e) { if (!(e instanceof DriveError && e.isConflict)) throw e; }
        await this.repo.setMeta(year, { upgradeBackup: null });
      }
      try {
        const item = await drive.write(fileNameFor(year), serialiseYearFile(doc), meta.eTag ? { ifMatch: meta.eTag } : { failIfExists: true });
        // Only clear the flag if nothing changed while the upload was running.
        const still = this.repo.docs.get(year) === doc;
        await this.repo.setMeta(year, { eTag: item.eTag, dirty: !still, savedAt: new Date().toISOString() });
        this.setStatus({ lastSavedAt: new Date().toISOString() });
        return;
      } catch (e) {
        if (e instanceof DriveError && (e.isPreconditionFailed || e.isConflict)) { await this.pullYear(year); continue; }
        throw e;
      }
    }
    throw new Error(`Saving ${fileNameFor(year)} kept clashing with another device`);
  }

  /** From 1 December, make next year's file. Running twice, or on two devices, is harmless. */
  async rollover(): Promise<string | null> {
    const today = this.today();
    const year = yearOf(today);
    const target = rolloverDue(today) ? year + 1 : year;
    if (this.repo.docs.has(target)) return null;
    const source = this.repo.docs.get(target - 1);
    if (!source) return null;
    const at = new Date().toISOString();
    const next = buildNextYear(purgeOldDeletes(source, at), at);
    if (this.drive) {
      try {
        const item = await this.drive.write(fileNameFor(target), serialiseYearFile(next), { failIfExists: true });
        await this.repo.putYear(next, { eTag: item.eTag, dirty: false, savedAt: at });
      } catch (e) {
        if (!(e instanceof DriveError && e.isConflict)) throw e;
        await this.pullYear(target); // another device made it first
        if (!this.repo.docs.has(target)) await this.repo.putYear(next, { dirty: true });
        return null;
      }
    } else {
      await this.repo.putYear(next, { dirty: true });
    }
    const text = `${target} is ready. Your budgets and recurring payments have been carried over.`;
    await this.repo.setDevice({ rolloverNotice: text });
    this.opts.onNotice?.(text);
    return text;
  }

  /** preferences.json: the newer copy wins. */
  async syncPrefs(): Promise<void> {
    const drive = this.drive!;
    const remote = await drive.read(PREFS_FILE);
    let remotePrefs = null;
    if (remote) { try { remotePrefs = validatePrefs(JSON.parse(remote.text)); } catch { remotePrefs = null; } }
    if (remotePrefs && remotePrefs.updatedAt > this.repo.prefs.updatedAt) {
      await this.repo.replacePrefs(remotePrefs);
      await this.repo.setDevice({ prefsETag: remote!.item.eTag, prefsDirty: false }, false);
      return;
    }
    if (this.repo.device.prefsDirty || !remote) {
      const item = await drive.write(PREFS_FILE, JSON.stringify({ ...this.repo.prefs, version: PREFS_VERSION }, null, 2));
      await this.repo.setDevice({ prefsETag: item.eTag, prefsDirty: false }, false);
    }
  }

  /** On the first open each week, copy changed years into backups/ and keep the last few. */
  async weeklyBackups(): Promise<void> {
    const drive = this.drive!;
    const now = new Date();
    const everyMs = (this.repo.prefs.backupEveryDays || 7) * 86400000;
    for (const [year, meta] of this.repo.meta) {
      const doc = this.repo.docs.get(year);
      if (!doc || meta.readOnly || !meta.changedSinceBackup) continue;
      if (meta.lastBackupAt && now.getTime() - new Date(meta.lastBackupAt).getTime() < everyMs) continue;
      await drive.write(`${BACKUP_DIR}/expenses-${year}.${isoDate(now)}.json`, serialiseYearFile(doc));
      await this.repo.setMeta(year, { lastBackupAt: now.toISOString(), changedSinceBackup: false });
      await this.pruneBackups(year);
    }
  }

  async listBackups(year?: number): Promise<{ name: string; year: number; date: string }[]> {
    if (!this.drive) return [];
    const items = await this.drive.list(BACKUP_DIR);
    return items.map((it) => {
      const m = /^expenses-(\d{4})\.(\d{4}-\d{2}-\d{2}|v\d+)(?:-before-restore)?\.json$/.exec(it.name);
      return m ? { name: it.name, year: Number(m[1]), date: m[2] } : null;
    }).filter((x): x is { name: string; year: number; date: string } => !!x && (year === undefined || x.year === year))
      .sort((a, b) => (a.name < b.name ? 1 : -1));
  }

  private async pruneBackups(year: number): Promise<void> {
    const keep = this.repo.prefs.backupsToKeep || 8;
    const dated = (await this.listBackups(year)).filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.date));
    for (const old of dated.slice(keep)) await this.drive!.remove(`${BACKUP_DIR}/${old.name}`);
  }

  /** Restore a snapshot. The current file is backed up first, so a restore can itself be undone. */
  async restoreBackup(name: string): Promise<YearFile> {
    const drive = this.drive!;
    const file = await drive.read(`${BACKUP_DIR}/${name}`);
    if (!file) throw new Error('That backup no longer exists.');
    const restored = parseYearFileText(file.text).doc;
    const current = this.repo.docs.get(restored.year);
    const at = new Date().toISOString();
    if (current) await drive.write(`${BACKUP_DIR}/expenses-${restored.year}.${isoDate(new Date())}-before-restore.json`, serialiseYearFile(current));
    // Restamp the snapshot as a new change and mark records added since as deleted, so other devices follow.
    const stamp = <T extends { id: string; updatedAt: string; deleted?: boolean }>(list: T[], currentList: T[]): T[] => {
      const ids = new Set(list.map((r) => r.id));
      return [...list.map((r) => ({ ...r, updatedAt: at })), ...currentList.filter((r) => !ids.has(r.id)).map((r) => ({ ...r, deleted: true, updatedAt: at }))];
    };
    const doc: YearFile = {
      ...restored, settingsUpdatedAt: at,
      categories: stamp(restored.categories, current?.categories ?? []),
      recurring: stamp(restored.recurring, current?.recurring ?? []),
      transactions: stamp(restored.transactions, current?.transactions ?? []),
    };
    await this.repo.putYear(doc, { dirty: true, changedSinceBackup: true });
    await this.saveYear(doc.year);
    return doc;
  }
}
