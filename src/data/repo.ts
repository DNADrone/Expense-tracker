// The phone's working copy: every year's file, its sync state, preferences and device-only state.
// Every change is written to IndexedDB at once; the sync engine copies it to OneDrive later.

import type { KV } from './kv.js';
import { DEFAULT_PREFS, validatePrefs, validateYearFile, type Preferences, type YearFile } from '../core/schema.js';
import type { RateMap } from '../core/currency.js';

export interface YearMeta {
  /** OneDrive's version tag for the file at our last read or save. */
  eTag: string | null;
  /** Changed on the phone and not yet on OneDrive. */
  dirty: boolean;
  savedAt: string | null;
  /** Written by a newer app version: shown, never saved. */
  readOnly: boolean;
  /** Original file kept until it has been copied to backups before the first save in the new format. */
  upgradeBackup: { fromVersion: number; text: string } | null;
  changedSinceBackup: boolean;
  lastBackupAt: string | null;
}

export interface DeviceState {
  recentCategories: string[];
  lastPaymentMethod: string;
  lastIncomePaymentMethod: string;
  /** Warnings dismissed this month: key -> month. */
  dismissed: Record<string, string>;
  /** Category ids created on this device, shown as New until the month ends. */
  newCategories: Record<string, string>;
  prefsETag: string | null;
  prefsDirty: boolean;
  remoteYears: number[];
  lastSyncError: string | null;
  rolloverNotice: string | null;
}

const DEFAULT_DEVICE: DeviceState = {
  recentCategories: [], lastPaymentMethod: 'Card', lastIncomePaymentMethod: 'Bank transfer', dismissed: {}, newCategories: {},
  prefsETag: null, prefsDirty: false, remoteYears: [], lastSyncError: null, rolloverNotice: null,
};

export const emptyMeta = (): YearMeta => ({ eTag: null, dirty: false, savedAt: null, readOnly: false, upgradeBackup: null, changedSinceBackup: false, lastBackupAt: null });

type Listener = () => void;

export class Repo {
  docs = new Map<number, YearFile>();
  meta = new Map<number, YearMeta>();
  prefs: Preferences = { ...DEFAULT_PREFS };
  device: DeviceState = { ...DEFAULT_DEVICE };
  rates: RateMap = {};
  private listeners = new Set<Listener>();

  constructor(private kv: KV, public now: () => string = () => new Date().toISOString()) {}

  async load(): Promise<void> {
    for (const key of await this.kv.keys('year:')) {
      const rec = await this.kv.get<{ doc: YearFile; meta: YearMeta }>(key);
      if (!rec) continue;
      try {
        const doc = rec.meta?.readOnly ? rec.doc : validateYearFile(rec.doc);
        this.docs.set(doc.year, doc);
        this.meta.set(doc.year, { ...emptyMeta(), ...rec.meta });
      } catch (e) {
        console.warn('Skipping damaged local copy', key, e);
      }
    }
    this.prefs = validatePrefs(await this.kv.get('prefs'));
    this.device = { ...DEFAULT_DEVICE, ...(await this.kv.get<DeviceState>('device')) };
    this.rates = (await this.kv.get<RateMap>('rates')) ?? {};
  }

  onChange(fn: Listener): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(); }

  getMeta(year: number): YearMeta { return this.meta.get(year) ?? emptyMeta(); }

  /** Store a year's file and its sync state. */
  async putYear(doc: YearFile, meta: Partial<YearMeta>, emit = true): Promise<void> {
    const m = { ...this.getMeta(doc.year), ...meta };
    this.docs.set(doc.year, doc);
    this.meta.set(doc.year, m);
    await this.kv.set('year:' + doc.year, { doc, meta: m });
    if (emit) this.emit();
  }

  async setMeta(year: number, patch: Partial<YearMeta>): Promise<void> {
    const doc = this.docs.get(year);
    if (!doc) return;
    await this.putYear(doc, patch, false);
  }

  /** Apply a change made on this phone: marks the year as waiting for OneDrive. */
  async change(year: number, fn: (doc: YearFile) => YearFile): Promise<YearFile> {
    const doc = this.docs.get(year);
    if (!doc) throw new Error(`No file for ${year}`);
    if (this.getMeta(year).readOnly) throw new Error('This year was saved by a newer version of the app. Update the app to edit it.');
    const next = fn(doc);
    await this.putYear(next, { dirty: true, changedSinceBackup: true });
    return next;
  }

  async setPrefs(patch: Partial<Preferences>): Promise<void> {
    this.prefs = { ...this.prefs, ...patch, updatedAt: this.now() };
    await this.kv.set('prefs', this.prefs);
    await this.setDevice({ prefsDirty: true }, false);
    this.emit();
  }

  async replacePrefs(prefs: Preferences): Promise<void> {
    this.prefs = validatePrefs(prefs);
    await this.kv.set('prefs', this.prefs);
    this.emit();
  }

  async setDevice(patch: Partial<DeviceState>, emit = true): Promise<void> {
    this.device = { ...this.device, ...patch };
    await this.kv.set('device', this.device);
    if (emit) this.emit();
  }

  async saveRates(map: RateMap): Promise<void> { this.rates = map; await this.kv.set('rates', map); }

  dirtyYears(): number[] { return [...this.meta.entries()].filter(([, m]) => m.dirty && !m.readOnly).map(([y]) => y).sort(); }
  pendingCount(): number { return this.dirtyYears().length + (this.device.prefsDirty ? 1 : 0); }

  async removeYear(year: number): Promise<void> {
    this.docs.delete(year); this.meta.delete(year); await this.kv.del('year:' + year); this.emit();
  }
}
