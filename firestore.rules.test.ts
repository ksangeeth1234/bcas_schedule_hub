/**
 * BCAS ScheduleHub - Firestore Security Rules Test Suite (Dirty Dozen Verification)
 * Validates that all 12 adversarial payloads in security_spec.md are rejected by firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TEST_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Unauthenticated List on late_arrivals',
    collection: 'late_arrivals',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Self-Role Escalation on user profile creation',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin', canGenerateReports: true, active: true },
  },
  {
    id: 'DD-03',
    name: 'Update-Gap Role Tampering by edit_only user',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
  },
  {
    id: 'DD-04',
    name: 'Unverified Email Spoof for bootstrapped admin email',
    collection: 'system_settings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Shadow Field Injection on late_arrivals create',
    collection: 'late_arrivals',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { approvedBypass: true },
  },
  {
    id: 'DD-06',
    name: 'Value Poisoning with negative lateMinutes',
    collection: 'late_arrivals',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { lateMinutes: -10 },
  },
  {
    id: 'DD-07',
    name: 'ID Poisoning on departments create',
    collection: 'departments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Orphaned Late Arrival referencing non-existent lecturer',
    collection: 'late_arrivals',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { lecturerId: 'FAKE_LEC' },
  },
  {
    id: 'DD-09',
    name: 'Unauthorized Delete by edit_only role',
    collection: 'late_arrivals',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'View-Only Write attempt',
    collection: 'late_arrivals',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Audit Log Tampering (update/delete)',
    collection: 'audit_logs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'PII Blanket Read on users by view_only user',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
];
