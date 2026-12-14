/**
 * Security Rules Specification Verification Tests (Dirty Dozen)
 * Run against Firebase Emulator Suite when testing locally.
 */
export const DIRTY_DOZEN_CASES = [
  { name: '01. Unauthenticated create on inspections', collection: 'inspections', expected: 'PERMISSION_DENIED' },
  { name: '02. Unverified email spoofing admin email', collection: 'master_records', expected: 'PERMISSION_DENIED' },
  { name: '03. Identity spoofing createdBy != request.auth.uid', collection: 'incidents', expected: 'PERMISSION_DENIED' },
  { name: '04. Shadow field injection on create', collection: 'inspections', expected: 'PERMISSION_DENIED' },
  { name: '05. Document ID poisoning (>128 chars or invalid regex)', collection: 'incidents', expected: 'PERMISSION_DENIED' },
  { name: '06. Self-assigned privilege escalation on users profile', collection: 'users', expected: 'PERMISSION_DENIED' },
  { name: '07. Cross-user PII read on /users/{otherUid}', collection: 'users', expected: 'PERMISSION_DENIED' },
  { name: '08. Client-forged createdAt timestamp != request.time', collection: 'activities', expected: 'PERMISSION_DENIED' },
  { name: '09. Immutable createdBy tampering on update', collection: 'incidents', expected: 'PERMISSION_DENIED' },
  { name: '10. Terminal Closed status mutation by non-admin', collection: 'incidents', expected: 'PERMISSION_DENIED' },
  { name: '11. Invalid hasilChecklist array type or empty list', collection: 'inspections', expected: 'PERMISSION_DENIED' },
  { name: '12. Unauthorized master_records write by non-admin', collection: 'master_records', expected: 'PERMISSION_DENIED' },
] as const;
