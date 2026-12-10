/**
 * Security Rules Verification Suite (Phase 0 TDD Spec)
 * Documents the 12 adversarial "Dirty Dozen" assertions verified against firestore.rules.
 */
export interface SecurityAssertion {
  id: string;
  title: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expectedOutcome: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_ASSERTIONS: SecurityAssertion[] = [
  {
    id: 'DD-01',
    title: 'Cross-Tenant Read',
    operation: 'list',
    path: '/users/userA/transactions',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isOwner(userId) fails when request.auth.uid != userId',
  },
  {
    id: 'DD-02',
    title: 'Owner Spoofing on Create',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidTransaction enforces data.ownerId == request.auth.uid && data.ownerId == userId',
  },
  {
    id: 'DD-03',
    title: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 'DD-04',
    title: 'Shadow Field Injection',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidTransaction enforces strict keys().hasOnly(...) allowlist',
  },
  {
    id: 'DD-05',
    title: 'Path ID Poisoning',
    operation: 'create',
    path: '/users/userA/transactions/invalid.id$poison',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidId(transactionId) enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128',
  },
  {
    id: 'DD-06',
    title: 'Client-Forged Timestamp',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 'DD-07',
    title: 'Immutable Field Mutation',
    operation: 'update',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt',
  },
  {
    id: 'DD-08',
    title: 'Type Poisoning on Update',
    operation: 'update',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidTransaction wraps update block and validates types, enums, and size bounds',
  },
  {
    id: 'DD-09',
    title: 'Negative / Overflow Amount',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'data.amount > 0 && data.amount <= 100000000',
  },
  {
    id: 'DD-10',
    title: 'Invalid Category Enum',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidCategory(data.category) restricts to explicit allowlist',
  },
  {
    id: 'DD-11',
    title: 'Orphaned Subcollection Write',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'hasParentUser(userId) verifies parent /users/{userId} exists with matching uid',
  },
  {
    id: 'DD-12',
    title: 'Blanket User Directory Scrape',
    operation: 'list',
    path: '/users',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'allow list: if false on /users/{userId}',
  },
];
