import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP';
export type CompanySize = '1-10' | '11-50' | '51-200' | '201+';
export type ContactStatus = 'Lead' | 'Active' | 'Customer' | 'Inactive';
export type ContactSource = 'Inbound' | 'Referral' | 'Outbound' | 'Partner' | 'Event';
export type DealStage =
  | 'Lead'
  | 'Qualified'
  | 'Proposal'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';
export type PriorityLevel = 'Low' | 'Medium' | 'High';
export type TaskStatus = 'Open' | 'Completed';
export type TaskRelatedType = 'Deal' | 'Contact' | 'Company' | 'General';
export type ActivityType = 'Call' | 'Email' | 'Meeting' | 'Note' | 'StageChange';
export type ActivityRelatedType = 'Deal' | 'Contact' | 'Company';

export const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP'];
export const COMPANY_SIZES: CompanySize[] = ['1-10', '11-50', '51-200', '201+'];
export const CONTACT_STATUSES: ContactStatus[] = ['Lead', 'Active', 'Customer', 'Inactive'];
export const CONTACT_SOURCES: ContactSource[] = ['Inbound', 'Referral', 'Outbound', 'Partner', 'Event'];
export const DEAL_STAGES: DealStage[] = [
  'Lead',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];
export const PRIORITY_LEVELS: PriorityLevel[] = ['Low', 'Medium', 'High'];

export const STAGE_PROBABILITY_DEFAULTS: Record<DealStage, number> = {
  Lead: 15,
  Qualified: 35,
  Proposal: 60,
  Negotiation: 80,
  'Closed Won': 100,
  'Closed Lost': 0,
};

// Synchronized verbatim with firebase-blueprint.json limits
export const FIELD_LIMITS = {
  id: 128,
  displayName: 100,
  companyName: 120,
  industry: 80,
  website: 200,
  phone: 40,
  city: 80,
  companyNotes: 1000,
  firstName: 60,
  lastName: 60,
  email: 160,
  jobTitle: 80,
  dateStr: 40,
  contactNotes: 1500,
  dealTitle: 140,
  dealNotes: 1500,
  taskTitle: 160,
  taskDescription: 1000,
  relatedName: 140,
  activitySummary: 300,
  activityDetails: 1500,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface UserWorkspaceProfile {
  id: string;
  ownerId: string;
  displayName: string;
  companyName: string;
  currency: CurrencyCode;
  hasSeededDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Company {
  id: string;
  ownerId: string;
  name: string;
  industry: string;
  website: string;
  phone: string;
  city: string;
  size: CompanySize;
  annualRevenue: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Contact {
  id: string;
  ownerId: string;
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
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Deal {
  id: string;
  ownerId: string;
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
  closedAt: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CrmTask {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  dueDate: string;
  priority: PriorityLevel;
  status: TaskStatus;
  relatedType: TaskRelatedType;
  relatedId: string;
  relatedName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  type: ActivityType;
  summary: string;
  details: string;
  relatedType: ActivityRelatedType;
  relatedId: string;
  relatedName: string;
  createdAt?: Timestamp;
}

export type CrmView = 'overview' | 'pipeline' | 'contacts' | 'companies' | 'tasks';
