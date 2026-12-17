// Browser-local persistence (localStorage). Replaces the former Firestore backend.
import { getUser, publish, type CrmShare, type SharedDeal } from '../lib/kmeSuite';

export type CollectionName = 'companies' | 'contacts' | 'deals' | 'tasks' | 'activities';

type Row = { id: string } & Record<string, unknown>;
type Db = Record<CollectionName, Record<string, Row>> & { profile: Row | null };

const KEY = 'kme-crm:v1';
const listeners = new Set<() => void>();

const empty = (): Db => ({
  companies: {},
  contacts: {},
  deals: {},
  tasks: {},
  activities: {},
  profile: null,
});

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Db) } : empty();
  } catch {
    return empty();
  }
}

export function mutate(fn: (db: Db) => void): void {
  const db = load();
  fn(db);
  localStorage.setItem(KEY, JSON.stringify(db));
  listeners.forEach((l) => l());
  shareWithSuite(db);
}

/** Publishes a deal summary so KME BI (and other KME apps) see this workspace's pipeline. */
export function shareWithSuite(db: Db = load()): void {
  const deals: SharedDeal[] = Object.values(db.deals).map((d) => ({
    id: String(d.id),
    account: String(d.companyName ?? ''),
    dealName: String(d.title ?? ''),
    owner: getUser()?.name ?? 'Workspace Owner',
    stage: d.stage as SharedDeal['stage'],
    value: Number(d.value) || 0,
    probability: Number(d.probability) || 0,
    expectedClose: String(d.expectedCloseDate ?? ''),
  }));
  const share: CrmShare = {
    deals,
    companies: Object.keys(db.companies).length,
    contacts: Object.keys(db.contacts).length,
  };
  publish('crm', share, 'CRM');
}

export function read<T>(fn: (db: Db) => T): T {
  return fn(load());
}

export function subscribe(l: () => void): () => void {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) l();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
}


export type { Db, Row };
