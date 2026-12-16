// Adversarial Security Test Suite for Harborline CRM Firestore Rules
// Verifies that all "Dirty Dozen" payloads fail with PERMISSION_DENIED.

export interface RulesTestCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  existingDoc?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: RulesTestCase[] = [
  {
    name: '1. Cross-Tenant Identity Spoofing on Contact create',
    operation: 'create',
    path: 'contacts/contact_spoof',
    auth: { uid: 'attacker-uid', email_verified: true },
    payload: {
      ownerId: 'victim-uid',
      companyId: '',
      companyName: '',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      phone: '555-0100',
      jobTitle: 'CTO',
      status: 'Lead',
      source: 'Inbound',
      lastContactedAt: '',
      notes: '',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified Email Write on Company create',
    operation: 'create',
    path: 'companies/comp_unverified',
    auth: { uid: 'user-1', email_verified: false },
    payload: {
      ownerId: 'user-1',
      name: 'Acme Ltd',
      industry: 'Logistics',
      website: 'https://acme.example.com',
      phone: '',
      city: 'Bristol',
      size: '11-50',
      annualRevenue: 1200000,
      notes: '',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Shadow / Ghost Field Injection on Deal update',
    operation: 'update',
    path: 'deals/deal_1',
    auth: { uid: 'user-1', email_verified: true },
    existingDoc: {
      ownerId: 'user-1',
      stage: 'Proposal',
    },
    payload: {
      stage: 'Negotiation',
      isApproved: true,
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Blanket Collection Scraping on users list',
    operation: 'list',
    path: 'users',
    auth: { uid: 'user-1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Cross-Tenant Relational Linking on Deal create',
    operation: 'create',
    path: 'deals/deal_cross_company',
    auth: { uid: 'attacker-uid', email_verified: true },
    payload: {
      ownerId: 'attacker-uid',
      companyId: 'victim-owned-company-id',
      title: 'Hijacked Deal',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Orphaned Activity Log create',
    operation: 'create',
    path: 'activities/act_orphan',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      ownerId: 'user-1',
      type: 'Call',
      summary: 'Called non-existent deal',
      details: '',
      relatedType: 'Deal',
      relatedId: 'non_existent_deal_id',
      relatedName: 'Ghost',
      createdAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. ID Poisoning on Company create',
    operation: 'create',
    path: 'companies/bad$id_with_special_chars',
    auth: { uid: 'user-1', email_verified: true },
    payload: { ownerId: 'user-1', name: 'Bad ID Corp' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Resource Exhaustion (oversized notes string > 1500 chars)',
    operation: 'create',
    path: 'contacts/contact_huge',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      ownerId: 'user-1',
      notes: 'x'.repeat(5000),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Terminal Deal Tampering after Closed Won',
    operation: 'update',
    path: 'deals/deal_closed',
    auth: { uid: 'user-1', email_verified: true },
    existingDoc: {
      ownerId: 'user-1',
      stage: 'Closed Won',
    },
    payload: {
      stage: 'Negotiation',
      value: 999999,
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Terminal Task Reopening after Completed',
    operation: 'update',
    path: 'tasks/task_done',
    auth: { uid: 'user-1', email_verified: true },
    existingDoc: {
      ownerId: 'user-1',
      status: 'Completed',
    },
    payload: {
      status: 'Open',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Timestamp Forgery on Deal create',
    operation: 'create',
    path: 'deals/deal_backdated',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      ownerId: 'user-1',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Owner Transfer Hijack on Company update',
    operation: 'update',
    path: 'companies/comp_1',
    auth: { uid: 'user-1', email_verified: true },
    existingDoc: { ownerId: 'user-1' },
    payload: {
      ownerId: 'user-2',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
];
