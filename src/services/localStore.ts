// Browser-local persistence (localStorage). Replaces the former Firestore backend.
import { publish, type CrmShare, type SharedDeal } from '../lib/kmeSuite';
import { liveMode, supabase } from '../lib/supabase';
import { getUser } from '../lib/session';
import { fetchAll, persist, type Client } from './remote';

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

let live: Db | null = null;
let loaded: Promise<void> | null = null;
let syncError: string | null = null;
let queue: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
const client = supabase as unknown as Client | null;
const errorListeners = new Set<(m: string | null) => void>();
const setError = (m: string | null) => {
  syncError = m;
  errorListeners.forEach((l) => l(m));
};
export const onSyncError = (l: (m: string | null) => void): (() => void) => {
  errorListeners.add(l);
  l(syncError);
  return () => void errorListeners.delete(l);
};

async function refresh(): Promise<void> {
  if (!client) return;
  try {
    live = await fetchAll(client);
    listeners.forEach((l) => l());
    shareWithSuite(live);
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Could not load data');
  }
}

/** Live mode: load from the server and keep the data fresh while the app is open. */
let stop: (() => void) | null = null;
export function startLive(): () => void {
  if (!supabase || !client) return () => {};
  if (stop) return stop;
  loaded = refresh();
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void refresh(), 400);
  };
  const channel = supabase.channel('crm-changes');
  for (const t of ['crm_companies', 'crm_contacts', 'crm_deals', 'crm_tasks', 'crm_activities', 'crm_profile']) channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, soon);
  channel.subscribe();
  stop = () => {
    void supabase?.removeChannel(channel);
    stop = null;
    loaded = null;
    live = null;
  };
  return stop;
}
export const stopLive = (): void => stop?.();
/** Resolves once the first load from the server has finished (immediately in demo mode). */
export const whenLoaded = (): Promise<void> => (liveMode ? (loaded ?? Promise.resolve()) : Promise.resolve());

function load(): Db {
  if (liveMode) return live ?? empty();
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Db) } : empty();
  } catch {
    return empty();
  }
}

export function mutate(fn: (db: Db) => void): void {
  if (liveMode) {
    const prev = load();
    const next = structuredClone(prev) as Db;
    fn(next);
    live = next;
    listeners.forEach((l) => l());
    shareWithSuite(next);
    setError(null);
    queue = queue.then(async () => {
      try {
        if (client) await persist(client, prev, next);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not save');
      }
      await refresh(); // success: pick up server-set fields; failure: roll back to what the server holds
    });
    return;
  }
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
