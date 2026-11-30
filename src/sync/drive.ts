// OneDrive app folder access through Microsoft Graph, plus an in-memory drive used by the tests.
// All calls are on https://graph.microsoft.com/v1.0/me/drive/special/approot (the app's own folder).

export interface DriveItem { id: string; name: string; eTag: string; size?: number; lastModified?: string; }

export class DriveError extends Error {
  constructor(public status: number, message: string) { super(message); }
  get isPreconditionFailed() { return this.status === 412; }
  get isConflict() { return this.status === 409; }
  get isOffline() { return this.status === 0; }
  get isAuth() { return this.status === 401 || this.status === 403; }
}

export interface WriteOptions {
  /** Save only if the file still has this eTag (412 otherwise). */
  ifMatch?: string | null;
  /** Fail with 409 instead of overwriting an existing file. */
  failIfExists?: boolean;
}

export interface Drive {
  /** List a folder inside the app folder ('' = the app folder itself). Missing folder = empty list. */
  list(folder?: string): Promise<DriveItem[]>;
  /** Read a file's metadata and text; null when it doesn't exist. */
  read(path: string): Promise<{ item: DriveItem; text: string } | null>;
  write(path: string, text: string, opts?: WriteOptions): Promise<DriveItem>;
  remove(path: string): Promise<void>;
}

const BASE = 'https://graph.microsoft.com/v1.0/me/drive/special/approot';
const enc = (path: string) => path.split('/').map(encodeURIComponent).join('/');

export class GraphDrive implements Drive {
  constructor(private getToken: () => Promise<string>, private fetchFn: typeof fetch = (...a) => fetch(...a)) {}

  private async call(url: string, init: RequestInit = {}, auth = true): Promise<Response> {
    const headers = new Headers(init.headers);
    if (auth) {
      let token: string;
      try { token = await this.getToken(); }
      catch (e) { if ((e as Error).name === 'NeedsSignIn') throw e; throw new DriveError(0, 'No connection to OneDrive'); }
      headers.set('Authorization', 'Bearer ' + token);
    }
    let res: Response;
    try { res = await this.fetchFn(url, { ...init, headers }); }
    catch { throw new DriveError(0, 'No connection to OneDrive'); }
    return res;
  }

  private async fail(res: Response, what: string): Promise<never> {
    let detail = '';
    try { const b = await res.json(); detail = b?.error?.message ? ': ' + b.error.message : ''; } catch { /* no body */ }
    throw new DriveError(res.status, `${what} failed (${res.status})${detail}`);
  }

  async list(folder = ''): Promise<DriveItem[]> {
    let url: string | null = folder ? `${BASE}:/${enc(folder)}:/children?$select=id,name,eTag,size,lastModifiedDateTime,file&$top=200`
      : `${BASE}/children?$select=id,name,eTag,size,lastModifiedDateTime,file&$top=200`;
    const out: DriveItem[] = [];
    while (url) {
      const res = await this.call(url);
      if (res.status === 404) return [];
      if (!res.ok) await this.fail(res, 'Listing OneDrive');
      const body = await res.json();
      for (const it of body.value ?? []) if (it.file) out.push({ id: it.id, name: it.name, eTag: it.eTag, size: it.size, lastModified: it.lastModifiedDateTime });
      url = body['@odata.nextLink'] ?? null;
    }
    return out;
  }

  async read(path: string): Promise<{ item: DriveItem; text: string } | null> {
    const res = await this.call(`${BASE}:/${enc(path)}`);
    if (res.status === 404) return null;
    if (!res.ok) await this.fail(res, 'Reading ' + path);
    const it = await res.json();
    const url = it['@microsoft.graph.downloadUrl'];
    if (!url) throw new DriveError(500, 'OneDrive gave no download link for ' + path);
    // The download link is pre-authorised and short-lived; /content would redirect, which browsers can't follow here.
    const file = await this.call(url, {}, false);
    if (!file.ok) await this.fail(file, 'Downloading ' + path);
    return { item: { id: it.id, name: it.name, eTag: it.eTag, size: it.size, lastModified: it.lastModifiedDateTime }, text: await file.text() };
  }

  async write(path: string, text: string, opts: WriteOptions = {}): Promise<DriveItem> {
    const q = opts.failIfExists ? '?@microsoft.graph.conflictBehavior=fail' : '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (opts.ifMatch) headers['If-Match'] = opts.ifMatch;
    const res = await this.call(`${BASE}:/${enc(path)}:/content${q}`, { method: 'PUT', headers, body: text });
    if (!res.ok) await this.fail(res, 'Saving ' + path);
    const it = await res.json();
    return { id: it.id, name: it.name, eTag: it.eTag, size: it.size, lastModified: it.lastModifiedDateTime };
  }

  async remove(path: string): Promise<void> {
    const res = await this.call(`${BASE}:/${enc(path)}`, { method: 'DELETE' });
    if (res.status === 404 || res.ok) return;
    await this.fail(res, 'Deleting ' + path);
  }
}

/** Behaves like the OneDrive app folder: eTags change on every write, If-Match and conflictBehavior=fail are honoured. */
export class MemoryDrive implements Drive {
  files = new Map<string, { text: string; eTag: string; id: string; modified: string }>();
  offline = false;
  writes = 0;
  private n = 0;
  async list(folder = '') {
    if (this.offline) throw new DriveError(0, 'offline');
    const prefix = folder ? folder + '/' : '';
    return [...this.files.entries()].filter(([p]) => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
      .map(([p, f]) => ({ id: f.id, name: p.slice(prefix.length), eTag: f.eTag, size: f.text.length, lastModified: f.modified }));
  }
  async read(path: string) {
    if (this.offline) throw new DriveError(0, 'offline');
    const f = this.files.get(path);
    return f ? { item: { id: f.id, name: path.split('/').pop()!, eTag: f.eTag, size: f.text.length }, text: f.text } : null;
  }
  async write(path: string, text: string, opts: WriteOptions = {}) {
    if (this.offline) throw new DriveError(0, 'offline');
    const f = this.files.get(path);
    if (opts.failIfExists && f) throw new DriveError(409, 'exists');
    if (opts.ifMatch && (!f || f.eTag !== opts.ifMatch)) throw new DriveError(412, 'precondition failed');
    this.n++; this.writes++;
    const item = { text, eTag: `"{etag-${this.n}}"`, id: f?.id ?? `id-${this.n}`, modified: new Date().toISOString() };
    this.files.set(path, item);
    return { id: item.id, name: path.split('/').pop()!, eTag: item.eTag, size: text.length };
  }
  async remove(path: string) { if (this.offline) throw new DriveError(0, 'offline'); this.files.delete(path); }
}
