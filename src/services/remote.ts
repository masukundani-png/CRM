import type { CollectionName, Db, Row } from './localStore';

/** Reads and writes Supabase. The service layer validates and clamps input; the database checks the fields that matter again. */
export interface Query<T = unknown> extends PromiseLike<{ data: T | null; error: { message: string } | null }> {
  select(cols?: string): Query<T>;
  order(col: string, o?: { ascending: boolean }): Query<T>;
  eq(col: string, v: string): Query<T>;
  insert(rows: object | object[]): Query<T>;
  update(row: object): Query<T>;
  delete(): Query<T>;
}
export interface Client {
  from(table: string): Query;
}

export const COLLECTIONS: CollectionName[] = ['companies', 'contacts', 'deals', 'tasks', 'activities'];
const table = (c: CollectionName) => `crm_${c}`;
const fail = (e: { message: string } | null) => {
  if (e) throw new Error(e.message);
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** The database keeps the id in its own column, so it is stored apart from the other fields. */
const body = (r: Row): Record<string, unknown> => {
  const { id: _id, ...rest } = r;
  void _id;
  return rest;
};

export async function fetchAll(c: Client): Promise<Db> {
  const get = async <T,>(q: Query): Promise<T> => {
    const { data, error } = await q;
    fail(error);
    return (data ?? []) as T;
  };
  const rows = await Promise.all(COLLECTIONS.map((n) => get<{ id: string; data: Record<string, unknown> }[]>(c.from(table(n)).select('id,data').order('created_at', { ascending: false }))));
  const prof = await get<{ id: string; data: Record<string, unknown> }[]>(c.from('crm_profile').select('id,data'));
  const db = { companies: {}, contacts: {}, deals: {}, tasks: {}, activities: {}, profile: null } as unknown as Db;
  COLLECTIONS.forEach((n, i) => {
    for (const r of rows[i]) db[n][r.id] = { ...r.data, id: r.id } as Row;
  });
  db.profile = prof[0] ? ({ ...prof[0].data, id: prof[0].data.id ?? 'workspace' } as Row) : null;
  return db;
}

/** Works out what changed between two copies of the data and sends only that. Throws with the database's message when it refuses. */
export async function persist(c: Client, prev: Db, next: Db): Promise<void> {
  const send = async (q: Query) => {
    const { error } = await q;
    fail(error);
  };
  for (const n of COLLECTIONS) {
    for (const [id, r] of Object.entries(next[n])) {
      const o = prev[n][id];
      if (!o) await send(c.from(table(n)).insert({ id, data: body(r) }));
      else if (!same(o, r)) await send(c.from(table(n)).update({ data: body(r) }).eq('id', id));
    }
  }
  if (next.profile && !same(prev.profile, next.profile)) {
    if (!prev.profile) await send(c.from('crm_profile').insert({ id: 'workspace', data: next.profile }));
    else await send(c.from('crm_profile').update({ data: next.profile }).eq('id', 'workspace'));
  }
  for (const n of COLLECTIONS) for (const id of Object.keys(prev[n])) if (!next[n][id]) await send(c.from(table(n)).delete().eq('id', id));
}
