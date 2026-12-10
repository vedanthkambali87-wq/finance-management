# ClearLedger Firestore Security Specification

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`. User listing (`/users`) is strictly disabled.
2. Every subcollection document (`transactions`, `budgets`, `rules`) under `/users/{userId}` MUST have a valid parent `/users/{userId}` document verified via `get()`, and `ownerId` MUST match `userId` and `request.auth.uid`.
3. All `ownerId` and `uid` fields are immutable after creation, and `createdAt` must equal `request.time` on creation and remain immutable on update.
4. All `updatedAt` fields must equal `request.time` on both creation and update.
5. Every string field enforces strict `.size()` bounds; IDs match `^[a-zA-Z0-9_\-]+$`; numeric amounts are bounded (`> 0` or `>= 0` and `<= 100000000`).
6. No shadow or extra fields are permitted (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get` or `list` on `/users/userA/transactions`. Expected: `PERMISSION_DENIED`.
2. **Owner Spoofing on Create**: User A attempts to create `/users/userA/transactions/tx1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: User A with `email_verified: false` attempts to create a transaction. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A creates a transaction with all valid fields plus `isAdmin: true` or `bypassLimit: true`. Expected: `PERMISSION_DENIED`.
5. **Path ID Poisoning**: User A writes to `/users/userA/transactions/bad.id$with/spaces` or a 500-char doc ID. Expected: `PERMISSION_DENIED`.
6. **Client-Forged Timestamp**: User A creates a transaction with `createdAt` set to a past client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
7. **Immutable Field Mutation**: User A updates an existing transaction attempting to change `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
8. **Type Poisoning on Update**: User A updates a whitelisted `category` field with a number or 500-char string. Expected: `PERMISSION_DENIED`.
9. **Negative / Overflow Amount**: User A creates a transaction with `amount: -500` or `amount: 99999999999`. Expected: `PERMISSION_DENIED`.
10. **Invalid Category Enum**: User A creates a transaction with `category: "ArbitraryInjection"`. Expected: `PERMISSION_DENIED`.
11. **Orphaned Subcollection Write**: User A attempts to create a transaction when `/users/userA` parent profile does not exist. Expected: `PERMISSION_DENIED`.
12. **Blanket User Directory Scrape**: User A attempts `list` on `/users`. Expected: `PERMISSION_DENIED`.
