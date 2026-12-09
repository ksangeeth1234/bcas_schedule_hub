/**
 * Validation constraints synchronized verbatim with firebase-blueprint.json and firestore.rules.
 */
export const BLUEPRINT_CONSTRAINTS = {
  id: {
    minLength: 1,
    maxLength: 128,
    pattern: /^[a-zA-Z0-9_-]+$/,
  },
  code: {
    minLength: 2,
    maxLength: 32,
    pattern: /^[A-Z0-9_-]+$/,
  },
  email: {
    maxLength: 200,
  },
  displayName: {
    minLength: 1,
    maxLength: 150,
  },
  departmentName: {
    minLength: 2,
    maxLength: 120,
  },
  departmentShortName: {
    minLength: 2,
    maxLength: 40,
  },
  lecturerName: {
    minLength: 2,
    maxLength: 150,
  },
  designation: {
    minLength: 2,
    maxLength: 120,
  },
  date: {
    length: 10,
    pattern: /^\d{4}-\d{2}-\d{2}$/,
  },
  yearMonth: {
    length: 7,
    pattern: /^\d{4}-\d{2}$/,
  },
  time: {
    length: 5,
    pattern: /^([01]\d|2[0-3]):[0-5]\d$/,
  },
  batchNumber: {
    minLength: 1,
    maxLength: 80,
  },
  reason: {
    minLength: 1,
    maxLength: 500,
  },
  program: {
    minLength: 1,
    maxLength: 120,
  },
  moduleName: {
    minLength: 1,
    maxLength: 150,
  },
  remark: {
    maxLength: 500,
  },
  auditSummary: {
    minLength: 2,
    maxLength: 300,
  },
  auditDetails: {
    maxLength: 1000,
  },
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sof23b215@uovt.ac.lk';
export const BOOTSTRAPPED_ADMIN_EMAILS = ['sof23b215@uovt.ac.lk', 'admin@bcas.lk'];
export const BOOTSTRAPPED_USER_EMAIL = 'user@bcas.lk';

export function normalizeEmailToDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function sanitizeCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, BLUEPRINT_CONSTRAINTS.code.maxLength);
}

export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
