// Browser-local persistence (localStorage). Replaces the former Firestore backend.
export type CollectionName = 'companies' | 'contacts' | 'deals' | 'tasks' | 'activities';

type Row = { id: string } & Record<string, unknown>;
type Db = Record<CollectionName, Record<string, Row>> & { profile: Row | null };

const KEY = 'kme-crm:v1';
const SESSION_KEY = 'kme-crm:session';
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

export const hasSession = (): boolean => localStorage.getItem(SESSION_KEY) === '1';
export function setSession(on: boolean): void {
  if (on) localStorage.setItem(SESSION_KEY, '1');
  else localStorage.removeItem(SESSION_KEY);
}

export type { Db, Row };
