import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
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

export async function ensureUserProfile(
  uid: string,
  displayName: string,
): Promise<UserWorkspaceProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserWorkspaceProfile, 'id'>) };
    }
    const cleanName = clampString(displayName || 'Workspace Owner', FIELD_LIMITS.displayName) || 'Workspace Owner';
    const initial: Omit<UserWorkspaceProfile, 'id' | 'createdAt' | 'updatedAt'> = {
      ownerId: uid,
      displayName: cleanName,
      companyName: 'My Business',
      currency: 'USD',
      hasSeededDemo: false,
    };
    await setDoc(ref, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: uid, ...initial };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  updates: { displayName: string; companyName: string; currency: CurrencyCode },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampString(updates.displayName, FIELD_LIMITS.displayName) || 'Workspace Owner',
      companyName: clampString(updates.companyName, FIELD_LIMITS.companyName) || 'My Business',
      currency: updates.currency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeCollection<T>(
  collectionName: 'companies' | 'contacts' | 'deals' | 'tasks' | 'activities',
  uid: string,
  maxItems: number,
  onData: (items: T[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, collectionName),
    where('ownerId', '==', uid),
    limit(maxItems),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    },
  );
}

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
  const path = `companies/${id}`;
  try {
    await setDoc(doc(db, 'companies', id), {
      ownerId: uid,
      name: clampString(input.name, FIELD_LIMITS.companyName),
      industry: clampString(input.industry, FIELD_LIMITS.industry),
      website: clampString(input.website, FIELD_LIMITS.website),
      phone: clampString(input.phone, FIELD_LIMITS.phone),
      city: clampString(input.city, FIELD_LIMITS.city),
      size: input.size,
      annualRevenue: clampNumber(input.annualRevenue, 0),
      notes: clampString(input.notes, FIELD_LIMITS.companyNotes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCompany(id: string, input: CompanyInput): Promise<void> {
  const path = `companies/${id}`;
  try {
    await updateDoc(doc(db, 'companies', id), {
      name: clampString(input.name, FIELD_LIMITS.companyName),
      industry: clampString(input.industry, FIELD_LIMITS.industry),
      website: clampString(input.website, FIELD_LIMITS.website),
      phone: clampString(input.phone, FIELD_LIMITS.phone),
      city: clampString(input.city, FIELD_LIMITS.city),
      size: input.size,
      annualRevenue: clampNumber(input.annualRevenue, 0),
      notes: clampString(input.notes, FIELD_LIMITS.companyNotes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCompany(id: string): Promise<void> {
  const path = `companies/${id}`;
  try {
    await deleteDoc(doc(db, 'companies', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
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
  const path = `contacts/${id}`;
  try {
    await setDoc(doc(db, 'contacts', id), {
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContact(id: string, input: ContactInput): Promise<void> {
  const path = `contacts/${id}`;
  try {
    await updateDoc(doc(db, 'contacts', id), {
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
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markContactTouchpoint(
  id: string,
  status: ContactStatus,
  notes: string,
): Promise<void> {
  const path = `contacts/${id}`;
  const today = new Date().toISOString().slice(0, 10);
  try {
    await updateDoc(doc(db, 'contacts', id), {
      lastContactedAt: today,
      status,
      notes: clampString(notes, FIELD_LIMITS.contactNotes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContact(id: string): Promise<void> {
  const path = `contacts/${id}`;
  try {
    await deleteDoc(doc(db, 'contacts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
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
  const path = `deals/${id}`;
  const isClosed = input.stage === 'Closed Won' || input.stage === 'Closed Lost';
  try {
    await setDoc(doc(db, 'deals', id), {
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeal(id: string, input: DealInput): Promise<void> {
  const path = `deals/${id}`;
  const isClosed = input.stage === 'Closed Won' || input.stage === 'Closed Lost';
  try {
    await updateDoc(doc(db, 'deals', id), {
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
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moveDealStage(
  uid: string,
  deal: Deal,
  nextStage: DealStage,
): Promise<void> {
  const path = `deals/${deal.id}`;
  const nextProbability = STAGE_PROBABILITY_DEFAULTS[nextStage];
  const isClosed = nextStage === 'Closed Won' || nextStage === 'Closed Lost';
  const batch = writeBatch(db);
  batch.update(doc(db, 'deals', deal.id), {
    stage: nextStage,
    probability: nextProbability,
    closedAt: isClosed ? new Date().toISOString().slice(0, 10) : '',
    updatedAt: serverTimestamp(),
  });
  const activityId = createId('act');
  batch.set(doc(db, 'activities', activityId), {
    ownerId: uid,
    type: 'StageChange' as ActivityType,
    summary: `Moved deal from ${deal.stage} to ${nextStage}`,
    details: `Pipeline probability updated to ${nextProbability}%.`,
    relatedType: 'Deal' as ActivityRelatedType,
    relatedId: deal.id,
    relatedName: clampString(deal.title, FIELD_LIMITS.relatedName),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeal(id: string): Promise<void> {
  const path = `deals/${id}`;
  try {
    await deleteDoc(doc(db, 'deals', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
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
  const path = `tasks/${id}`;
  try {
    await setDoc(doc(db, 'tasks', id), {
      ownerId: uid,
      title: clampString(input.title, FIELD_LIMITS.taskTitle),
      description: clampString(input.description, FIELD_LIMITS.taskDescription),
      dueDate: clampString(input.dueDate, FIELD_LIMITS.dateStr),
      priority: input.priority,
      status: input.status,
      relatedType: input.relatedType,
      relatedId: input.relatedType === 'General' ? '' : clampString(input.relatedId, FIELD_LIMITS.id),
      relatedName: input.relatedType === 'General' ? '' : clampString(input.relatedName, FIELD_LIMITS.relatedName),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTask(id: string, input: TaskInput): Promise<void> {
  const path = `tasks/${id}`;
  try {
    await updateDoc(doc(db, 'tasks', id), {
      title: clampString(input.title, FIELD_LIMITS.taskTitle),
      description: clampString(input.description, FIELD_LIMITS.taskDescription),
      dueDate: clampString(input.dueDate, FIELD_LIMITS.dateStr),
      priority: input.priority,
      status: input.status,
      relatedType: input.relatedType,
      relatedId: input.relatedType === 'General' ? '' : clampString(input.relatedId, FIELD_LIMITS.id),
      relatedName: input.relatedType === 'General' ? '' : clampString(input.relatedName, FIELD_LIMITS.relatedName),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeTask(id: string): Promise<void> {
  const path = `tasks/${id}`;
  try {
    await updateDoc(doc(db, 'tasks', id), {
      status: 'Completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(id: string): Promise<void> {
  const path = `tasks/${id}`;
  try {
    await deleteDoc(doc(db, 'tasks', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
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
  const path = `activities/${id}`;
  try {
    await setDoc(doc(db, 'activities', id), {
      ownerId: uid,
      type: input.type,
      summary: clampString(input.summary, FIELD_LIMITS.activitySummary),
      details: clampString(input.details, FIELD_LIMITS.activityDetails),
      relatedType: input.relatedType,
      relatedId: clampString(input.relatedId, FIELD_LIMITS.id),
      relatedName: clampString(input.relatedName, FIELD_LIMITS.relatedName),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteActivity(id: string): Promise<void> {
  const path = `activities/${id}`;
  try {
    await deleteDoc(doc(db, 'activities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Explicit one-time sample SME dataset loader (<= 10 batched docs)
export async function seedSampleSmeDataset(uid: string): Promise<void> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid || currentUid !== uid) return;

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

  const batch = writeBatch(db);

  batch.set(doc(db, 'companies', comp1Id), {
    ownerId: uid,
    name: 'Northbridge Logistics Ltd',
    industry: 'Freight & Supply Chain',
    website: 'https://northbridgelogistics.example.com',
    phone: '+1 (415) 555-0142',
    city: 'Portland, OR',
    size: '51-200',
    annualRevenue: 6400000,
    notes: 'Regional cold-chain distributor evaluating annual fleet software and dispatch automation.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'companies', comp2Id), {
    ownerId: uid,
    name: 'Alder & Stone Architecture',
    industry: 'Commercial Design',
    website: 'https://alderstone.example.com',
    phone: '+1 (206) 555-0189',
    city: 'Seattle, WA',
    size: '11-50',
    annualRevenue: 2850000,
    notes: 'Boutique studio expanding into multi-site hospitality retrofits.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'contacts', cont1Id), {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'contacts', cont2Id), {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'deals', deal1Id), {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'deals', deal2Id), {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'deals', deal3Id), {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'tasks', task1Id), {
    ownerId: uid,
    title: 'Send revised SLA addendum to Claire Hendricks',
    description: 'Confirm 99.9% uptime clause and quarterly billing schedule.',
    dueDate: addDays(1),
    priority: 'High',
    status: 'Open',
    relatedType: 'Deal',
    relatedId: deal1Id,
    relatedName: 'Annual Fleet Telemetry Rollout',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'tasks', task2Id), {
    ownerId: uid,
    title: 'Follow up with Marcus on contractor seat count',
    description: 'Check if Portland studio needs inclusion in phase two.',
    dueDate: addDays(3),
    priority: 'Medium',
    status: 'Open',
    relatedType: 'Contact',
    relatedId: cont2Id,
    relatedName: 'Marcus Velez',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', uid), {
    hasSeededDemo: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

export type { Company, Contact, Deal, CrmTask, ActivityLog, UserWorkspaceProfile };
