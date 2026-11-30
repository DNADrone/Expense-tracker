// Yearly rollover: from 1 December the app makes next year's file, carrying categories, budgets,
// the savings goal and recurring payments that are still active.

import { compareMonth } from './dates.js';
import { APP_VERSION, SCHEMA_VERSION, type YearFile } from './schema.js';

export function rolloverDue(today: string): boolean {
  return Number(today.slice(5, 7)) === 12;
}

export function buildNextYear(current: YearFile, at: string): YearFile {
  const nextYear = current.year + 1;
  const firstMonth = `${nextYear}-01`;
  return {
    schemaVersion: SCHEMA_VERSION,
    writtenBy: APP_VERSION,
    year: nextYear,
    currency: current.currency,
    savingsGoal: current.savingsGoal,
    openingSavings: null,
    settingsUpdatedAt: current.settingsUpdatedAt,
    // Records keep their ids, so two devices that both roll over produce copies that merge cleanly.
    categories: current.categories.filter((c) => !c.deleted && !c.archived).map((c) => ({ ...c })),
    recurring: current.recurring
      .filter((r) => !r.deleted && (!r.endMonth || compareMonth(r.endMonth, firstMonth) >= 0))
      .map((r) => {
        const overrides: Record<string, { amount?: number | null; skip?: boolean }> = {};
        for (const [m, o] of Object.entries(r.overrides ?? {})) if (m >= firstMonth) overrides[m] = o;
        return { ...r, overrides };
      }),
    transactions: [],
  };
}

/** Tombstones older than a year are no longer needed for merging and are removed at rollover. */
export function purgeOldDeletes(doc: YearFile, at: string): YearFile {
  const cutoff = new Date(new Date(at).getTime() - 365 * 86400000).toISOString();
  const keep = <T extends { deleted?: boolean; updatedAt: string }>(r: T) => !(r.deleted && r.updatedAt < cutoff);
  return { ...doc, categories: doc.categories.filter(keep), recurring: doc.recurring.filter(keep), transactions: doc.transactions.filter(keep) };
}
