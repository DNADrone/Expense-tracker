// Microsoft sign-in for a single-page app: authorization code flow with PKCE, personal accounts only.
// No client secret; the access token is used for the OneDrive app folder (Files.ReadWrite.AppFolder).
// Refresh tokens for browser apps last 24 hours; after that a quick silent redirect (prompt=none) renews the session.

export interface AuthConfig {
  clientId: string;
  redirectUri: string;
  authority?: string;
}

export interface Account { name: string; username: string; }

interface TokenSet { accessToken: string; refreshToken: string | null; expiresAt: number; account: Account | null; }

export class NeedsSignIn extends Error { constructor(msg = 'Sign in to OneDrive') { super(msg); this.name = 'NeedsSignIn'; } }

const SCOPES = 'openid profile offline_access Files.ReadWrite.AppFolder';
const STORE_KEY = 'et.auth';
const PKCE_KEY = 'et.pkce';
const SILENT_KEY = 'et.silentTried';

const b64url = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function randomString(bytes = 32): string {
  const a = new Uint8Array(bytes); crypto.getRandomValues(a); return b64url(a);
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return b64url(digest);
}

function decodeIdToken(idToken: string | undefined): Account | null {
  if (!idToken) return null;
  try {
    const part = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(decodeURIComponent(escape(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')))));
    return { name: json.name ?? json.preferred_username ?? 'Microsoft account', username: json.preferred_username ?? json.email ?? '' };
  } catch { return null; }
}

export class Auth {
  private authority: string;
  private tokens: TokenSet | null = null;
  private refreshing: Promise<string> | null = null;
  lastError: string | null = null;

  constructor(private cfg: AuthConfig, private storage: Storage = localStorage, private session: Storage = sessionStorage, private fetchFn: typeof fetch = (...a) => fetch(...a)) {
    this.authority = cfg.authority ?? 'https://login.microsoftonline.com/consumers';
    try { this.tokens = JSON.parse(this.storage.getItem(STORE_KEY) || 'null'); } catch { this.tokens = null; }
  }

  get configured(): boolean { return !!this.cfg.clientId && !/YOUR|xxxx/i.test(this.cfg.clientId); }
  get account(): Account | null { return this.tokens?.account ?? null; }
  get signedIn(): boolean { return !!this.tokens; }

  private save() { if (this.tokens) this.storage.setItem(STORE_KEY, JSON.stringify(this.tokens)); else this.storage.removeItem(STORE_KEY); }

  /** Redirect to Microsoft. prompt 'none' tries a silent renewal using the existing Microsoft session. */
  async signIn(prompt: 'select_account' | 'none' = 'select_account'): Promise<void> {
    const verifier = randomString(48);
    const state = randomString(16);
    this.session.setItem(PKCE_KEY, JSON.stringify({ verifier, state, returnTo: location.hash || '#/' }));
    const p = new URLSearchParams({
      client_id: this.cfg.clientId, response_type: 'code', redirect_uri: this.cfg.redirectUri, response_mode: 'query',
      scope: SCOPES, state, code_challenge: await challengeFor(verifier), code_challenge_method: 'S256', prompt,
    });
    if (prompt === 'none' && this.account?.username) p.set('login_hint', this.account.username);
    location.assign(`${this.authority}/oauth2/v2.0/authorize?${p}`);
  }

  /** Call once at start-up: finishes a sign-in redirect if the address has ?code=… Returns the hash to go back to. */
  async handleRedirect(): Promise<string | null> {
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const error = params.get('error');
    if (!code && !error) return null;
    const pending = JSON.parse(this.session.getItem(PKCE_KEY) || 'null');
    this.session.removeItem(PKCE_KEY);
    history.replaceState(null, '', location.pathname + (pending?.returnTo ?? '#/'));
    if (error) {
      // login_required etc. after a silent attempt: the person needs to tap Sign in.
      this.lastError = params.get('error_description') || error;
      return pending?.returnTo ?? '#/';
    }
    if (!pending || pending.state !== params.get('state')) { this.lastError = 'Sign-in was interrupted. Please try again.'; return '#/'; }
    await this.tokenRequest({ grant_type: 'authorization_code', code: code!, code_verifier: pending.verifier, redirect_uri: this.cfg.redirectUri });
    this.session.removeItem(SILENT_KEY);
    return pending.returnTo ?? '#/';
  }

  private async tokenRequest(body: Record<string, string>): Promise<string> {
    const res = await this.fetchFn(`${this.authority}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: this.cfg.clientId, scope: SCOPES, ...body }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.access_token) {
      const err = new NeedsSignIn(json.error_description || 'Sign-in expired');
      throw err;
    }
    const account = decodeIdToken(json.id_token) ?? this.tokens?.account ?? null;
    this.tokens = { accessToken: json.access_token, refreshToken: json.refresh_token ?? this.tokens?.refreshToken ?? null, expiresAt: Date.now() + (Number(json.expires_in) || 3600) * 1000, account };
    this.save();
    return json.access_token;
  }

  /** A valid access token, refreshed if needed. Throws NeedsSignIn when the person has to sign in again. */
  async getToken(): Promise<string> {
    if (!this.tokens) throw new NeedsSignIn();
    if (this.tokens.expiresAt - Date.now() > 120000) return this.tokens.accessToken;
    if (!this.tokens.refreshToken) throw new NeedsSignIn();
    if (!this.refreshing) {
      this.refreshing = this.tokenRequest({ grant_type: 'refresh_token', refresh_token: this.tokens.refreshToken })
        .catch((e) => {
          if (!(e instanceof NeedsSignIn)) throw e; // no connection: try again later
          // Browser-app refresh tokens last 24 hours. Try one silent redirect per session, then ask.
          if (navigator.onLine && !this.session.getItem(SILENT_KEY)) {
            this.session.setItem(SILENT_KEY, '1');
            void this.signIn('none');
          }
          throw e;
        })
        .finally(() => { this.refreshing = null; });
    }
    return this.refreshing;
  }

  signOut() { this.tokens = null; this.save(); }
}
