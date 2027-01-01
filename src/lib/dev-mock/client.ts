/**
 * DEV-ONLY fake Supabase client backed by in-memory demo data (./data.ts).
 * Implements the slice of the supabase-js query API the app uses, enough to render
 * and click around the whole portal with no backend. Writes are kept (see ./store.ts), so
 * actions show up on other pages and survive a restart.
 *
 * Never used in production or when real Supabase keys are set (see ./enabled.ts).
 */
import { PERSONAS, personaUser, listProfessionals } from './data';
import { db, mockFiles, newId, saveDb } from './store';
import { embed, withDefaults, visibleRows, type MockUser } from './relations';
import { runRpc } from './rpc';

type Row = Record<string, unknown>;
type Predicate = (row: Row) => boolean;
type Ok<T> = { data: T; error: null; count: number | null };

const ok = <T>(data: T, count: number | null = null): Ok<T> => ({ data, error: null, count });

function compare(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

class MockQuery<T = Row[]> implements PromiseLike<Ok<T>> {
  private rows: Row[];
  private predicates: Predicate[] = [];
  private sort?: { col: string; asc: boolean; nullsFirst: boolean };
  private max?: number;
  private rangeFrom?: number;
  private rangeTo?: number;
  private wantCount = false;
  private headOnly = false;
  private singleMode: 'single' | 'maybe' | null = null;
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
  private payload: unknown = null;

  private cols = '';

  constructor(private table: string, private me: MockUser) {
    this.rows = visibleRows(table, me);
  }

  // --- shape / write mode ---
  select(cols?: string, opts?: { count?: string; head?: boolean }) {
    this.cols = cols ?? '*';
    if (opts?.count) this.wantCount = true;
    if (opts?.head) this.headOnly = true;
    return this;
  }
  insert(payload: unknown) { this.op = 'insert'; this.payload = payload; return this; }
  update(payload: unknown) { this.op = 'update'; this.payload = payload; return this; }
  private conflictKeys: string[] = ['id'];
  upsert(payload: unknown, opts?: { onConflict?: string }) {
    this.op = 'upsert'; this.payload = payload;
    if (opts?.onConflict) this.conflictKeys = opts.onConflict.split(',').map((s) => s.trim());
    return this;
  }
  delete() { this.op = 'delete'; return this; }

  // --- filters ---
  eq(col: string, val: unknown) { this.predicates.push((r) => r[col] === val); return this; }
  neq(col: string, val: unknown) { this.predicates.push((r) => r[col] !== val); return this; }
  in(col: string, arr: unknown[]) { this.predicates.push((r) => arr.includes(r[col])); return this; }
  is(col: string, val: unknown) { this.predicates.push((r) => (val === null ? r[col] == null : r[col] === val)); return this; }
  not(col: string, operator: string, val: unknown) {
    if (operator === 'is' && val === null) this.predicates.push((r) => r[col] != null);
    else if (operator === 'eq') this.predicates.push((r) => r[col] !== val);
    else if (operator === 'in' && Array.isArray(val)) this.predicates.push((r) => !val.includes(r[col]));
    return this;
  }
  gt(col: string, val: unknown) { this.predicates.push((r) => compare(r[col], val) > 0); return this; }
  gte(col: string, val: unknown) { this.predicates.push((r) => compare(r[col], val) >= 0); return this; }
  lt(col: string, val: unknown) { this.predicates.push((r) => compare(r[col], val) < 0); return this; }
  lte(col: string, val: unknown) { this.predicates.push((r) => compare(r[col], val) <= 0); return this; }
  like(col: string, pattern: string) { return this.ilikeImpl(col, pattern, false); }
  ilike(col: string, pattern: string) { return this.ilikeImpl(col, pattern, true); }
  private ilikeImpl(col: string, pattern: string, ci: boolean) {
    const re = new RegExp('^' + pattern.replace(/\\[%_\\]|[%_]|[.*+?^${}()|[\]]/g, (m) => (m === '%' ? '.*' : m === '_' ? '.' : m.length === 2 ? m : '\\' + m)) + '$', ci ? 'i' : '');
    this.predicates.push((r) => re.test(String(r[col] ?? '')));
    return this;
  }
  contains() { return this; }
  overlaps() { return this; }
  or() { return this; }
  filter() { return this; }
  match(obj: Record<string, unknown>) { for (const [k, v] of Object.entries(obj)) this.eq(k, v); return this; }

  // --- ordering / paging ---
  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.sort = { col, asc: opts?.ascending !== false, nullsFirst: Boolean(opts?.nullsFirst) };
    return this;
  }
  limit(n: number) { this.max = n; return this; }
  range(from: number, to: number) { this.rangeFrom = from; this.rangeTo = to; return this; }
  single() { this.singleMode = 'single'; return this; }
  maybeSingle() { this.singleMode = 'maybe'; return this; }

  private computeRead() {
    let out = this.rows.filter((r) => this.predicates.every((p) => p(r)));
    const count = out.length;
    if (this.sort) {
      const { col, asc, nullsFirst } = this.sort;
      out = [...out].sort((a, b) => {
        const an = a[col] == null, bn = b[col] == null;
        if (an || bn) return an && bn ? 0 : an ? (nullsFirst ? -1 : 1) : nullsFirst ? 1 : -1;
        return asc ? compare(a[col], b[col]) : -compare(a[col], b[col]);
      });
    }
    if (this.rangeFrom != null) out = out.slice(this.rangeFrom, (this.rangeTo ?? out.length - 1) + 1);
    if (this.max != null) out = out.slice(0, this.max);
    return { out, count };
  }

  private resolve(): Ok<unknown> {
    if (this.op !== 'select') {
      const store = db(this.table);
      let touched: Row[] = [];
      if (this.op === 'insert' || this.op === 'upsert') {
        const arr = (Array.isArray(this.payload) ? this.payload : [this.payload]) as Row[];
        for (const p of arr) {
          const existing = this.op === 'upsert' ? store.find((r) => this.conflictKeys.every((k) => r[k] === p[k])) : undefined;
          if (existing) { Object.assign(existing, p); touched.push(existing); continue; }
          const made = withDefaults(this.table, { id: newId(), created_at: new Date().toISOString(), ...p }, this.me);
          store.push(made);
          touched.push(made);
        }
      } else {
        touched = this.rows.filter((r) => this.predicates.every((p) => p(r)));
        if (this.op === 'update') for (const r of touched) Object.assign(r, this.payload);
        else for (const r of touched) store.splice(store.indexOf(r), 1);
      }
      if (touched.length) saveDb();
      const shown = this.cols ? touched.map((r) => embed(this.table, r, this.cols)) : touched;
      if (this.headOnly) return ok(null);
      if (this.singleMode) return ok(shown[0] ?? null);
      return ok(shown, shown.length);
    }
    const { out, count } = this.computeRead();
    if (this.headOnly) return ok(null, this.wantCount ? count : null);
    if (this.singleMode) return ok(out[0] ? embed(this.table, out[0], this.cols) : null, this.wantCount ? count : null);
    return ok(out.map((r) => embed(this.table, r, this.cols)), this.wantCount ? count : null);
  }

  then<R1 = Ok<T>, R2 = never>(
    onfulfilled?: ((value: Ok<T>) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    return Promise.resolve(this.resolve() as Ok<T>).then(onfulfilled, onrejected);
  }
}

/**
 * Storage: files uploaded in the demo are kept in the dev server's memory (see ./store.ts)
 * and served by the dev-only /api/dev-mock/storage route. Demo fixtures with no real file
 * open a placeholder picture instead.
 */
const fileUrl = (key: string) => `/api/dev-mock/storage?key=${encodeURIComponent(key)}`;
const storageBucket = (bucket: string) => ({
  async createSignedUrl(path: string) {
    const key = `${bucket}/${path}`;
    if (mockFiles.has(key)) return { data: { signedUrl: fileUrl(key) }, error: null };
    const placeholder = bucket === 'legal' || bucket === 'documents' || bucket === 'attachments' ? '/mock/document.svg' : '/mock/site-photo.svg';
    return { data: { signedUrl: placeholder }, error: null };
  },
  async createSignedUploadUrl(path: string) {
    return { data: { signedUrl: fileUrl(`${bucket}/${path}`), token: 'mock-token', path }, error: null };
  },
  async download(path: string) {
    const f = mockFiles.get(`${bucket}/${path}`);
    if (!f) return { data: null, error: { message: 'mock: file not found' } };
    return { data: new Blob([f.bytes as BlobPart], { type: f.type }), error: null };
  },
  async remove(paths: string[] = []) {
    for (const p of paths) mockFiles.delete(`${bucket}/${p}`);
    return { data: [], error: null };
  },
  async upload(path: string) { return { data: { path }, error: null }; },
  /** Runs in the browser: sends the bytes to the dev server's in-memory store. */
  async uploadToSignedUrl(path: string, _token: string, file: Blob, opts?: { contentType?: string }) {
    const res = await fetch(fileUrl(`${bucket}/${path}`), {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': opts?.contentType || file.type || 'application/octet-stream' },
    });
    return res.ok ? { data: { path }, error: null } : { data: null, error: { message: 'mock upload failed' } };
  },
  getPublicUrl() { return { data: { publicUrl: '/mock/site-photo.svg' } }; },
});

const channelStub = () => {
  const ch: Record<string, unknown> = {};
  ch.on = () => ch;
  ch.subscribe = () => ch;
  ch.unsubscribe = async () => 'ok';
  return ch;
};

export function createMockClient(role = 'service') {
  const persona = PERSONAS[role] ?? PERSONAS.customer;
  // 'service' stands in for the service-role client: no row-level security.
  const me: MockUser = {
    id: persona.profileId, service: role === 'service', staff: persona.isStaff,
    plainCustomer: role === 'customer', partnerId: persona.partnerId,
  };
  const user = personaUser(role);
  return {
    from(table: string) { return new MockQuery(table, me); },
    auth: {
      async getUser() { return { data: { user }, error: null }; },
      async getSession() { return { data: { session: { user, access_token: 'mock' } }, error: null }; },
      async signInWithPassword() { return { data: { user, session: { user } }, error: null }; },
      // Sign-up "succeeds" as the demo user with an instant session, so the welcome animation can be tried locally.
      async signUp() { return { data: { user, session: { user } }, error: null }; },
      async signInWithOAuth() { return { data: { provider: 'google', url: '/app' }, error: null }; },
      async signOut() { return { error: null }; },
      async exchangeCodeForSession() { return { data: { session: { user } }, error: null }; },
      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
    },
    storage: { from: storageBucket },
    async rpc(fn: string, params?: Record<string, unknown>) {
      if (fn === 'my_partner_id') return { data: persona.partnerId, error: null };
      if (fn === 'list_professionals') {
        const ok = new Set(db('partners').filter((p) => p.status === 'verified' && !p.suspended_at).map((p) => p.id));
        return { data: listProfessionals((params?.p_type as string | null) ?? null, db('professional_listings'), db('partners'), db('profiles')).filter((p) => ok.has(p.partner_id)), error: null };
      }
      const result = await runRpc(fn, params ?? {}, me);
      saveDb();
      return result;
    },
    channel: channelStub,
    removeChannel: async () => 'ok',
    removeAllChannels: async () => [],
  };
}

export type MockClient = ReturnType<typeof createMockClient>;
