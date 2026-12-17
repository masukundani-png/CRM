import { mutate, read, subscribe, whenLoaded, type CollectionName, type Row } from './localStore';
import {
  FIELD_LIMITS,
  STAGE_PROBABILITY_DEFAULTS,
  type ActivityLog,
  type ActivityRelatedType,
  type ActivityType,
  type Company,
  type CompanySize,
  type Contact,
  type ContactSource,
  type ContactStatus,
  type CrmTask,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type PriorityLevel,
  type TaskRelatedType,
  type TaskStatus,
  type UserWorkspaceProfile,
} from '../types/crm';

function clampString(val: string | undefined | null, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function clampNumber(val: number | undefined | null, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function createId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

const now = () => Date.now();

function put(col: CollectionName, id: string, data: Record<string, unknown>): void {
  mutate((db) => {
    db[col][id] = { ...data, id };
  });
}

function patch(col: CollectionName, id: string, data: Record<string, unknown>): void {
  mutate((db) => {
    const cur = db[col][id];
    if (cur) db[col][id] = { ...cur, ...data };
  });
}

function remove(col: CollectionName, id: string): void {
  mutate((db) => {
    delete db[col][id];
  });
}

const LOCAL_UID = 'local';

export async function ensureUserProfile(
  uid: string,
  displayName: string,
): Promise<UserWorkspaceProfile> {
  await whenLoaded();
  const existing = read((db) => db.profile);
  if (existing) return existing as unknown as UserWorkspaceProfile;
  const cleanName = clampString(displayName || 'Workspace Owner', FIELD_LIMITS.displayName) || 'Workspace Owner';
  const profile = {
    id: uid,
    ownerId: uid,
    displayName: cleanName,
    companyName: 'My Business',
    currency: 'USD',
    hasSeededDemo: false,
    createdAt: now(),
    updatedAt: now(),
  };
  mutate((db) => {
    db.profile = profile as Row;
  });
  return profile as UserWorkspaceProfile;
}

export async function updateUserProfileSettings(
  _uid: string,
  updates: { displayName: string; companyName: string; currency: CurrencyCode },
): Promise<void> {
  mutate((db) => {
    if (!db.profile) return;
    db.profile = {
      ...db.profile,
      displayName: clampString(updates.displayName, FIELD_LIMITS.displayName) || 'Workspace Owner',
      companyName: clampString(updates.companyName, FIELD_LIMITS.companyName) || 'My Business',
      currency: updates.currency,
      updatedAt: now(),
    };
  });
}

export function subscribeCollection<T>(
  collectionName: CollectionName,
  _uid: string,
  maxItems: number,
  onData: (items: T[]) => void,
): () => void {
  const emit = () =>
    onData(read((db) => Object.values(db[collectionName]).slice(0, maxItems)) as unknown as T[]);
  let active = true;
  // In live mode, wait for the first load so an empty workspace is not flashed while data is on its way.
  void whenLoaded().then(() => active && emit());
  const off = subscribe(() => active && emit());
  return () => {
    active = false;
    off();
  };
}

export { LOCAL_UID };

// Companies
export interface CompanyInput {
  name: string;
  industry: string;
  website: string;
  phone: string;
  city: string;
  size: CompanySize;
  annualRevenue: number;
  notes: string;
}

export async function createCompany(uid: string, input: CompanyInput): Promise<string> {
  const id = createId('comp');
  put('companies', id, {
    ownerId: uid,
    name: clampString(input.name, FIELD_LIMITS.companyName),
    industry: clampString(input.industry, FIELD_LIMITS.industry),
    website: clampString(input.website, FIELD_LIMITS.website),
    phone: clampString(input.phone, FIELD_LIMITS.phone),
    city: clampString(input.city, FIELD_LIMITS.city),
    size: input.size,
    annualRevenue: clampNumber(input.annualRevenue, 0),
    notes: clampString(input.notes, FIELD_LIMITS.companyNotes),
    createdAt: now(),
    updatedAt: now(),
  });
  return id;
}

export async function updateCompany(id: string, input: CompanyInput): Promise<void> {
  patch('companies', id, {
    name: clampString(input.name, FIELD_LIMITS.companyName),
    industry: clampString(input.industry, FIELD_LIMITS.industry),
    website: clampString(input.website, FIELD_LIMITS.website),
    phone: clampString(input.phone, FIELD_LIMITS.phone),
    city: clampString(input.city, FIELD_LIMITS.city),
    size: input.size,
    annualRevenue: clampNumber(input.annualRevenue, 0),
    notes: clampString(input.notes, FIELD_LIMITS.companyNotes),
    updatedAt: now(),
  });
}

export async function deleteCompany(id: string): Promise<void> {
  remove('companies', id);
}

// Contacts
export interface ContactInput {
  companyId: string;
  companyName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  jobTitle: string;
  status: ContactStatus;
  source: ContactSource;
  lastContactedAt: string;
  notes: string;
}

export async function createContact(uid: string, input: ContactInput): Promise<string> {
  const id = createId('cont');
  put('contacts', id, {
    ownerId: uid,
    companyId: clampString(input.companyId, FIELD_LIMITS.id),
    companyName: clampString(input.companyName, FIELD_LIMITS.companyName),
    firstName: clampString(input.firstName, FIELD_LIMITS.firstName),
    lastName: clampString(input.lastName, FIELD_LIMITS.lastName),
    email: clampString(input.email, FIELD_LIMITS.email),
    phone: clampString(input.phone, FIELD_LIMITS.phone),
    jobTitle: clampString(input.jobTitle, FIELD_LIMITS.jobTitle),
    status: input.status,
    source: input.source,
    lastContactedAt: clampString(input.lastContactedAt, FIELD_LIMITS.dateStr),
    notes: clampString(input.notes, FIELD_LIMITS.contactNotes),
    createdAt: now(),
    updatedAt: now(),
  });
  return id;
}

export async function updateContact(id: string, input: ContactInput): Promise<void> {
  patch('contacts', id, {
    companyId: clampString(input.companyId, FIELD_LIMITS.id),
    companyName: clampString(input.companyName, FIELD_LIMITS.companyName),
    firstName: clampString(input.firstName, FIELD_LIMITS.firstName),
    lastName: clampString(input.lastName, FIELD_LIMITS.lastName),
    email: clampString(input.email, FIELD_LIMITS.email),
    phone: clampString(input.phone, FIELD_LIMITS.phone),
    jobTitle: clampString(input.jobTitle, FIELD_LIMITS.jobTitle),
    status: input.status,
    source: input.source,
    lastContactedAt: clampString(input.lastContactedAt, FIELD_LIMITS.dateStr),
    notes: clampString(input.notes, FIELD_LIMITS.contactNotes),
    updatedAt: now(),
  });
}

export async function markContactTouchpoint(
  id: string,
  status: ContactStatus,
  notes: string,
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  patch('contacts', id, {
    lastContactedAt: today,
    status,
    notes: clampString(notes, FIELD_LIMITS.contactNotes),
    updatedAt: now(),
  });
}

export async function deleteContact(id: string): Promise<void> {
  remove('contacts', id);
}

// Deals
export interface DealInput {
  title: string;
  companyId: string;
  companyName: string;
  contactId: string;
  contactName: string;
  value: number;
  stage: DealStage;
  probability: number;
  priority: PriorityLevel;
  expectedCloseDate: string;
  notes: string;
}

export async function createDeal(uid: string, input: DealInput): Promise<string> {
  const id = createId('deal');
  const isClosed = input.stage === 'Closed Won' || input.stage === 'Closed Lost';
  put('deals', id, {
    ownerId: uid,
    title: clampString(input.title, FIELD_LIMITS.dealTitle),
    companyId: clampString(input.companyId, FIELD_LIMITS.id),
    companyName: clampString(input.companyName, FIELD_LIMITS.companyName),
    contactId: clampString(input.contactId, FIELD_LIMITS.id),
    contactName: clampString(input.contactName, FIELD_LIMITS.companyName),
    value: clampNumber(input.value, 0),
    stage: input.stage,
    probability: clampNumber(input.probability, 0, 100),
    priority: input.priority,
    expectedCloseDate: clampString(input.expectedCloseDate, FIELD_LIMITS.dateStr),
    notes: clampString(input.notes, FIELD_LIMITS.dealNotes),
    closedAt: isClosed ? new Date().toISOString().slice(0, 10) : '',
    createdAt: now(),
    updatedAt: now(),
  });
  return id;
}

export async function updateDeal(id: string, input: DealInput): Promise<void> {
  const isClosed = input.stage === 'Closed Won' || input.stage === 'Closed Lost';
  patch('deals', id, {
    title: clampString(input.title, FIELD_LIMITS.dealTitle),
    companyId: clampString(input.companyId, FIELD_LIMITS.id),
    companyName: clampString(input.companyName, FIELD_LIMITS.companyName),
    contactId: clampString(input.contactId, FIELD_LIMITS.id),
    contactName: clampString(input.contactName, FIELD_LIMITS.companyName),
    value: clampNumber(input.value, 0),
    stage: input.stage,
    probability: clampNumber(input.probability, 0, 100),
    priority: input.priority,
    expectedCloseDate: clampString(input.expectedCloseDate, FIELD_LIMITS.dateStr),
    notes: clampString(input.notes, FIELD_LIMITS.dealNotes),
    closedAt: isClosed ? new Date().toISOString().slice(0, 10) : '',
    updatedAt: now(),
  });
}

export async function moveDealStage(
  uid: string,
  deal: Deal,
  nextStage: DealStage,
): Promise<void> {
  const nextProbability = STAGE_PROBABILITY_DEFAULTS[nextStage];
  const isClosed = nextStage === 'Closed Won' || nextStage === 'Closed Lost';
  patch('deals', deal.id, {
    stage: nextStage,
    probability: nextProbability,
    closedAt: isClosed ? new Date().toISOString().slice(0, 10) : '',
    updatedAt: now(),
  });
  const activityId = createId('act');
  put('activities', activityId, {
    ownerId: uid,
    type: 'StageChange' as ActivityType,
    summary: `Moved deal from ${deal.stage} to ${nextStage}`,
    details: `Pipeline probability updated to ${nextProbability}%.`,
    relatedType: 'Deal' as ActivityRelatedType,
    relatedId: deal.id,
    relatedName: clampString(deal.title, FIELD_LIMITS.relatedName),
    createdAt: now(),
  });
}

export async function deleteDeal(id: string): Promise<void> {
  remove('deals', id);
}

// Tasks
export interface TaskInput {
  title: string;
  description: string;
  dueDate: string;
  priority: PriorityLevel;
  status: TaskStatus;
  relatedType: TaskRelatedType;
  relatedId: string;
  relatedName: string;
}

export async function createTask(uid: string, input: TaskInput): Promise<string> {
  const id = createId('task');
  put('tasks', id, {
    ownerId: uid,
    title: clampString(input.title, FIELD_LIMITS.taskTitle),
    description: clampString(input.description, FIELD_LIMITS.taskDescription),
    dueDate: clampString(input.dueDate, FIELD_LIMITS.dateStr),
    priority: input.priority,
    status: input.status,
    relatedType: input.relatedType,
    relatedId: input.relatedType === 'General' ? '' : clampString(input.relatedId, FIELD_LIMITS.id),
    relatedName: input.relatedType === 'General' ? '' : clampString(input.relatedName, FIELD_LIMITS.relatedName),
    createdAt: now(),
    updatedAt: now(),
  });
  return id;
}

export async function updateTask(id: string, input: TaskInput): Promise<void> {
  patch('tasks', id, {
    title: clampString(input.title, FIELD_LIMITS.taskTitle),
    description: clampString(input.description, FIELD_LIMITS.taskDescription),
    dueDate: clampString(input.dueDate, FIELD_LIMITS.dateStr),
    priority: input.priority,
    status: input.status,
    relatedType: input.relatedType,
    relatedId: input.relatedType === 'General' ? '' : clampString(input.relatedId, FIELD_LIMITS.id),
    relatedName: input.relatedType === 'General' ? '' : clampString(input.relatedName, FIELD_LIMITS.relatedName),
    updatedAt: now(),
  });
}

export async function completeTask(id: string): Promise<void> {
  patch('tasks', id, {
    status: 'Completed',
    updatedAt: now(),
  });
}

export async function deleteTask(id: string): Promise<void> {
  remove('tasks', id);
}

// Activities
export interface ActivityInput {
  type: ActivityType;
  summary: string;
  details: string;
  relatedType: ActivityRelatedType;
  relatedId: string;
  relatedName: string;
}

export async function logActivity(uid: string, input: ActivityInput): Promise<string> {
  const id = createId('act');
  put('activities', id, {
    ownerId: uid,
    type: input.type,
    summary: clampString(input.summary, FIELD_LIMITS.activitySummary),
    details: clampString(input.details, FIELD_LIMITS.activityDetails),
    relatedType: input.relatedType,
    relatedId: clampString(input.relatedId, FIELD_LIMITS.id),
    relatedName: clampString(input.relatedName, FIELD_LIMITS.relatedName),
    createdAt: now(),
  });
  return id;
}

export async function deleteActivity(id: string): Promise<void> {
  remove('activities', id);
}

// Explicit one-time sample SME dataset loader (<= 10 batched docs)
export async function seedSampleSmeDataset(uid: string): Promise<void> {
  const today = new Date();
  const addDays = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const comp1Id = createId('comp');
  const comp2Id = createId('comp');
  const cont1Id = createId('cont');
  const cont2Id = createId('cont');
  const deal1Id = createId('deal');
  const deal2Id = createId('deal');
  const deal3Id = createId('deal');
  const task1Id = createId('task');
  const task2Id = createId('task');


  put('companies', comp1Id, {
    ownerId: uid,
    name: 'Northbridge Logistics Ltd',
    industry: 'Freight & Supply Chain',
    website: 'https://northbridgelogistics.example.com',
    phone: '+1 (415) 555-0142',
    city: 'Portland, OR',
    size: '51-200',
    annualRevenue: 6400000,
    notes: 'Regional cold-chain distributor evaluating annual fleet software and dispatch automation.',
    createdAt: now(),
    updatedAt: now(),
  });

  put('companies', comp2Id, {
    ownerId: uid,
    name: 'Alder & Stone Architecture',
    industry: 'Commercial Design',
    website: 'https://alderstone.example.com',
    phone: '+1 (206) 555-0189',
    city: 'Seattle, WA',
    size: '11-50',
    annualRevenue: 2850000,
    notes: 'Boutique studio expanding into multi-site hospitality retrofits.',
    createdAt: now(),
    updatedAt: now(),
  });

  put('contacts', cont1Id, {
    ownerId: uid,
    companyId: comp1Id,
    companyName: 'Northbridge Logistics Ltd',
    firstName: 'Claire',
    lastName: 'Hendricks',
    email: 'c.hendricks@northbridgelogistics.example.com',
    phone: '+1 (415) 555-0148',
    jobTitle: 'VP of Operations',
    status: 'Active',
    source: 'Referral',
    lastContactedAt: addDays(-2),
    notes: 'Primary champion for Q1 rollout. Prefers concise ROI summaries before board review.',
    createdAt: now(),
    updatedAt: now(),
  });

  put('contacts', cont2Id, {
    ownerId: uid,
    companyId: comp2Id,
    companyName: 'Alder & Stone Architecture',
    firstName: 'Marcus',
    lastName: 'Velez',
    email: 'marcus@alderstone.example.com',
    phone: '+1 (206) 555-0194',
    jobTitle: 'Managing Partner',
    status: 'Customer',
    source: 'Inbound',
    lastContactedAt: addDays(-5),
    notes: 'Signed initial retainer; interested in adding 12 contractor seats next quarter.',
    createdAt: now(),
    updatedAt: now(),
  });

  put('deals', deal1Id, {
    ownerId: uid,
    title: 'Annual Fleet Telemetry Rollout',
    companyId: comp1Id,
    companyName: 'Northbridge Logistics Ltd',
    contactId: cont1Id,
    contactName: 'Claire Hendricks',
    value: 38500,
    stage: 'Negotiation',
    probability: 80,
    priority: 'High',
    expectedCloseDate: addDays(12),
    notes: 'Procurement reviewing SLA redlines. Legal sign-off targeted for Friday.',
    closedAt: '',
    createdAt: now(),
    updatedAt: now(),
  });

  put('deals', deal2Id, {
    ownerId: uid,
    title: 'Studio Project Portal Expansion',
    companyId: comp2Id,
    companyName: 'Alder & Stone Architecture',
    contactId: cont2Id,
    contactName: 'Marcus Velez',
    value: 14200,
    stage: 'Proposal',
    probability: 60,
    priority: 'Medium',
    expectedCloseDate: addDays(21),
    notes: 'Proposal sent with tiered per-seat pricing for 12 external contractors.',
    closedAt: '',
    createdAt: now(),
    updatedAt: now(),
  });

  put('deals', deal3Id, {
    ownerId: uid,
    title: 'Q4 Warehouse Onboarding Retainer',
    companyId: comp1Id,
    companyName: 'Northbridge Logistics Ltd',
    contactId: cont1Id,
    contactName: 'Claire Hendricks',
    value: 18000,
    stage: 'Closed Won',
    probability: 100,
    priority: 'Medium',
    expectedCloseDate: addDays(-7),
    notes: 'Completed kickoff workshop and billed initial milestone.',
    closedAt: addDays(-7),
    createdAt: now(),
    updatedAt: now(),
  });

  put('tasks', task1Id, {
    ownerId: uid,
    title: 'Send revised SLA addendum to Claire Hendricks',
    description: 'Confirm 99.9% uptime clause and quarterly billing schedule.',
    dueDate: addDays(1),
    priority: 'High',
    status: 'Open',
    relatedType: 'Deal',
    relatedId: deal1Id,
    relatedName: 'Annual Fleet Telemetry Rollout',
    createdAt: now(),
    updatedAt: now(),
  });

  put('tasks', task2Id, {
    ownerId: uid,
    title: 'Follow up with Marcus on contractor seat count',
    description: 'Check if Portland studio needs inclusion in phase two.',
    dueDate: addDays(3),
    priority: 'Medium',
    status: 'Open',
    relatedType: 'Contact',
    relatedId: cont2Id,
    relatedName: 'Marcus Velez',
    createdAt: now(),
    updatedAt: now(),
  });

  mutate((db) => {
    if (db.profile) db.profile = { ...db.profile, hasSeededDemo: true, updatedAt: now() };
  });

}

export type { Company, Contact, Deal, CrmTask, ActivityLog, UserWorkspaceProfile };
