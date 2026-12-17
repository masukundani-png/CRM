import { describe, expect, it } from 'vitest';
import { fetchAll, persist, type Client, type Query } from '../src/services/remote';
import type { Db, Row } from '../src/services/localStore';

type Call = { table: string; op: string; arg?: Record<string, unknown>; eq?: string };
function fake(calls: Call[], tables: Record<string, unknown[]> = {}, failure?: string): Client {
  return {
    from(table: string) {
      let call: Call = { table, op: 'select' };
      const q = {} as Record<string, unknown>;
      const self = q as unknown as Query;
      q.select = () => self;
      q.order = () => self;
      q.insert = (arg: Record<string, unknown>) => ((call = { table, op: 'insert', arg }), self);
      q.update = (arg: Record<string, unknown>) => ((call = { table, op: 'update', arg }), self);
      q.delete = () => ((call = { table, op: 'delete' }), self);
      q.eq = (_c: string, v: string) => ((call.eq = v), self);
      q.then = (res: (v: unknown) => unknown) => {
        if (call.op !== 'select') calls.push(call);
        return Promise.resolve(res({ data: call.op === 'select' ? (tables[table] ?? []) : null, error: failure && call.op !== 'select' ? { message: failure } : null }));
      };
      return self;
    },
  };
}
const empty = (): Db => ({ companies: {}, contacts: {}, deals: {}, tasks: {}, activities: {}, profile: null });
const row = (r: Record<string, unknown>) => r as Row;

describe('crm remote', () => {
  it('sends new, changed and removed records, with the id kept out of the JSON', async () => {
    const a = empty();
    a.companies.c1 = row({ id: 'c1', name: 'Acme' });
    a.deals.d1 = row({ id: 'd1', title: 'Big', stage: 'Lead' });
    a.tasks.t1 = row({ id: 't1', title: 'Call', status: 'Open' });
    const b = structuredClone(a);
    b.companies.c2 = row({ id: 'c2', name: 'Beta' });
    b.deals.d1 = row({ id: 'd1', title: 'Big', stage: 'Proposal' });
    delete b.tasks.t1;
    const calls: Call[] = [];
    await persist(fake(calls), a, b);
    expect(calls).toEqual([
      { table: 'crm_companies', op: 'insert', arg: { id: 'c2', data: { name: 'Beta' } } },
      { table: 'crm_deals', op: 'update', arg: { data: { title: 'Big', stage: 'Proposal' } }, eq: 'd1' },
      { table: 'crm_tasks', op: 'delete', eq: 't1' },
    ]);
  });

  it('creates and updates the shared workspace profile', async () => {
    const a = empty();
    const b = empty();
    b.profile = row({ id: 'local', displayName: 'X', currency: 'USD' });
    let calls: Call[] = [];
    await persist(fake(calls), a, b);
    expect(calls[0]).toMatchObject({ table: 'crm_profile', op: 'insert', arg: { id: 'workspace' } });
    const c = structuredClone(b);
    c.profile = row({ id: 'local', displayName: 'X', currency: 'EUR' });
    calls = [];
    await persist(fake(calls), b, c);
    expect(calls[0]).toMatchObject({ table: 'crm_profile', op: 'update', eq: 'workspace' });
  });

  it('does nothing when nothing changed, and surfaces the database message', async () => {
    const a = empty();
    a.companies.c1 = row({ id: 'c1', name: 'Acme' });
    const calls: Call[] = [];
    await persist(fake(calls), a, structuredClone(a));
    expect(calls).toEqual([]);
    const b = structuredClone(a);
    b.deals.d = row({ id: 'd', title: 'x', stage: 'Nope' });
    await expect(persist(fake([], {}, 'Unknown deal stage.'), a, b)).rejects.toThrow('Unknown deal stage');
  });

  it('rebuilds records with their ids on load', async () => {
    const db = await fetchAll(fake([], { crm_deals: [{ id: 'd1', data: { title: 'Big', stage: 'Lead' } }], crm_profile: [{ id: 'workspace', data: { displayName: 'X', currency: 'USD' } }] }));
    expect(db.deals.d1).toEqual({ id: 'd1', title: 'Big', stage: 'Lead' });
    expect(db.profile).toMatchObject({ displayName: 'X', currency: 'USD' });
    expect(db.companies).toEqual({});
  });
});
