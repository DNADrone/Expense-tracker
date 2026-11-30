// Record-by-record merge of two copies of the same year's file.
// Records are matched by id; the newer updatedAt wins; deletes are ordinary changes (tombstones).
// The result is the same whichever copy is called "local", so two devices always converge.

import type { YearFile } from './schema.js';

interface Rec { id: string; updatedAt: string; deleted?: boolean; [k: string]: unknown; }

export interface MergeStats { fromLocal: number; fromRemote: number; conflicts: number; }

function stable(v: unknown): string {
  return JSON.stringify(v, (_k, val) => (val && typeof val === 'object' && !Array.isArray(val))
    ? Object.keys(val).sort().reduce((o: Record<string, unknown>, k) => { o[k] = (val as Record<string, unknown>)[k]; return o; }, {})
    : val);
}

export function pickNewer<T extends Rec>(a: T, b: T): T {
  if (a.updatedAt > b.updatedAt) return a;
  if (b.updatedAt > a.updatedAt) return b;
  const sa = stable(a), sb = stable(b);
  if (sa === sb) return a;
  // Same timestamp, different content: prefer the delete, otherwise a fixed rule both devices agree on.
  if (!!a.deleted !== !!b.deleted) return a.deleted ? a : b;
  return sa > sb ? a : b;
}

export function mergeLists<T extends Rec>(local: T[], remote: T[], stats?: MergeStats): T[] {
  const byId = new Map<string, T>();
  const order: string[] = [];
  for (const r of local) { if (!byId.has(r.id)) order.push(r.id); byId.set(r.id, r); }
  for (const r of remote) {
    const mine = byId.get(r.id);
    if (!mine) { byId.set(r.id, r); order.push(r.id); if (stats) stats.fromRemote++; continue; }
    const winner = pickNewer(mine, r);
    if (winner !== mine) { byId.set(r.id, winner); if (stats) stats.fromRemote++; }
    else if (stable(mine) !== stable(r)) { if (stats) stats.fromLocal++; }
    if (stats && mine.updatedAt === r.updatedAt && stable(mine) !== stable(r)) stats.conflicts++;
  }
  if (stats) for (const r of local) if (!remote.some((x) => x.id === r.id)) stats.fromLocal++;
  return order.map((id) => byId.get(id)!);
}

const COLLECTIONS = ['categories', 'recurring', 'transactions'] as const;

export function mergeYearFiles(local: YearFile, remote: YearFile, stats: MergeStats = { fromLocal: 0, fromRemote: 0, conflicts: 0 }): YearFile {
  if (local.year !== remote.year) throw new Error(`Cannot merge ${local.year} with ${remote.year}`);
  const newerSettings = remote.settingsUpdatedAt > local.settingsUpdatedAt ? remote
    : local.settingsUpdatedAt > remote.settingsUpdatedAt ? local
    : (stable({ ...remote, categories: 0, recurring: 0, transactions: 0 }) > stable({ ...local, categories: 0, recurring: 0, transactions: 0 }) ? remote : local);
  const older = newerSettings === remote ? local : remote;
  const merged: YearFile = { ...older, ...newerSettings } as YearFile;
  merged.schemaVersion = Math.max(local.schemaVersion, remote.schemaVersion);
  for (const key of COLLECTIONS) {
    (merged as unknown as Record<string, unknown>)[key] = mergeLists(local[key] as unknown as Rec[], remote[key] as unknown as Rec[], stats);
  }
  merged.transactions = [...merged.transactions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return merged;
}

/** True when the two copies hold the same data (ignoring writtenBy and record order). */
export function sameContent(a: YearFile, b: YearFile): boolean {
  const norm = (f: YearFile) => stable({
    ...f, writtenBy: '',
    categories: [...f.categories].sort((x, y) => (x.id < y.id ? -1 : 1)),
    recurring: [...f.recurring].sort((x, y) => (x.id < y.id ? -1 : 1)),
    transactions: [...f.transactions].sort((x, y) => (x.id < y.id ? -1 : 1)),
  });
  return norm(a) === norm(b);
}
