# ReUse Marketplace Security Specification

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`listings.sellerId`, `wantedRequests.buyerId`, `favourites.userId`, `savedSearches.userId`, `offers.buyerId`, `reports.reporterId`, `reviews.reviewerId`, `notifications.actorId`) must match `request.auth.uid` on creation and remain immutable afterward.
2. **PII Isolation**: Private user fields (`email`, notification preferences, blocked user lists) live strictly in `/users/{userId}/private/{docId}` and are readable/writable only by `request.auth.uid == userId` or verified admins. Public `/users/{userId}` documents contain zero PII.
3. **Free Listing Integrity**: Any listing with `listingType == 'free'` must have `price == 0`. Paid listings cannot falsely claim `listingType == 'free'`.
4. **Role & Moderation Guard**: Users may only register `/users/{userId}` with `role == 'user'` and `verified == false`. Only verified admins (`Kwameadjei6780@gmail.com` with `email_verified == true` or `/admins/{uid}`) can elevate roles, suspend users, approve/remove listings, or resolve reports.
5. **Relational Chat Gate**: `/conversations/{conversationId}/messages/{messageId}` strictly validates membership in the parent `/conversations/{conversationId}` `participantIds` array (size == 2) and blocks messaging if `blockedBy` contains either participant.
6. **Review Uniqueness & Completion Gate**: Reviews must use deterministic ID `{transactionId}_{reviewerId}` and reference an existing `completed` transaction where the reviewer was buyer or seller.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.
8. **Query Enforcement**: Every `allow list` rule evaluates `resource.data` directly (e.g., `moderationStatus == 'approved'` for public discovery, `userId == request.auth.uid` for personal collections, `request.auth.uid in resource.data.participantIds` for conversations).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation**: `POST /users/attacker123` with `{ role: 'admin', verified: true }` -> `PERMISSION_DENIED`.
2. **Shadow Ghost Field Injection**: `PATCH /listings/item1` with `{ title: 'Valid', isVerifiedByAdmin: true }` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
3. **Spoofed Listing Owner**: `POST /listings/item2` with `{ sellerId: 'victim_uid', ... }` -> `PERMISSION_DENIED`.
4. **False Free Listing Fraud**: `POST /listings/item3` with `{ listingType: 'free', price: 250 }` -> `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoof**: Request with `email: 'Kwameadjei6780@gmail.com'` and `email_verified: false` reading `/reports` -> `PERMISSION_DENIED`.
6. **Cross-User PII Read**: Authenticated User B reads `/users/userA/private/info` -> `PERMISSION_DENIED`.
7. **Unauthorized Chat Injection**: User C writes to `/conversations/convAB/messages/msg1` -> `PERMISSION_DENIED`.
8. **Duplicate / Unverified Review**: User A writes `/reviews/tx1_userA` when `tx1.status == 'pending_meet'` -> `PERMISSION_DENIED`.
9. **Terminal Transaction Re-Open**: User updates `/transactions/tx1` from `status: 'completed'` back to `status: 'pending_meet'` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: `POST /listings/<1500-char-invalid-id>` -> `PERMISSION_DENIED` (`isValidId` fails).
11. **Oversized String DoW**: `POST /listings/item4` with 50KB `description` -> `PERMISSION_DENIED` (`description.size() <= 2000`).
12. **Blanket List Scraping**: User B queries `/favourites` or `/notifications` without `userId == uid` -> `PERMISSION_DENIED`.
