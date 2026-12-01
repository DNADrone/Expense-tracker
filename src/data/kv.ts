// A tiny key-value store on IndexedDB (the browser's built-in database), with an in-memory version for tests.

export interface KV {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  keys(prefix?: string): Promise<string[]>;
}

export class MemoryKV implements KV {
  data = new Map<string, unknown>();
  async get<T>(key: string) { const v = this.data.get(key); return v === undefined ? undefined : structuredClone(v) as T; }
  async set(key: string, value: unknown) { this.data.set(key, structuredClone(value)); }
  async del(key: string) { this.data.delete(key); }
  async keys(prefix = '') { return [...this.data.keys()].filter((k) => k.startsWith(prefix)); }
}

export class IdbKV implements KV {
  private dbp: Promise<IDBDatabase>;
  constructor(name = 'expense-tracker', private store = 'kv') {
    this.dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(store); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  private async tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.dbp;
    return new Promise<T>((resolve, reject) => {
      const t = db.transaction(this.store, mode);
      const req = fn(t.objectStore(this.store));
      t.oncomplete = () => resolve(req.result as T);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  get<T>(key: string) { return this.tx<T | undefined>('readonly', (s) => s.get(key)); }
  async set(key: string, value: unknown) { await this.tx('readwrite', (s) => s.put(value, key)); }
  async del(key: string) { await this.tx('readwrite', (s) => s.delete(key)); }
  async keys(prefix = '') {
    const all = await this.tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
    return all.map(String).filter((k) => k.startsWith(prefix));
  }
}

/** Opens the on-device store. Where the browser refuses IndexedDB (some embedded or private views),
 *  falls back to memory so the app still runs; `persistent` tells the app to warn about it. */
export async function openStore(): Promise<{ kv: KV; persistent: boolean }> {
  try {
    const kv = new IdbKV();
    await Promise.race([kv.keys(''), new Promise((_, reject) => setTimeout(() => reject(new Error('IndexedDB timed out')), 2000))]);
    return { kv, persistent: true };
  } catch (e) {
    console.warn('IndexedDB unavailable, keeping data in memory only', e);
    return { kv: new MemoryKV(), persistent: false };
  }
}
