import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'edit_only' | 'view_only' | 'data_manager' | 'pending';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  canGenerateReports: boolean;
  active: boolean;
  createdBy?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserInvite {
  id: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'pending'>;
  canGenerateReports: boolean;
  active: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  shortName: string;
  hodName?: string;
  hodCode?: string;
  deputyHodNames?: string;
  active: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type FacultyType = 'Internal' | 'Visiting';
export type StaffStatus = 'Active' | 'Inactive';

export interface Lecturer {
  id: string;
  staffCode: string;
  name: string;
  nameLower: string;
  departmentId: string;
  departmentName: string;
  designation: string;
  facultyType: FacultyType;
  normHours: number;
  status: StaffStatus;
  email?: string;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LateArrivalRecord {
  id: string;
  date: string; // YYYY-MM-DD
  year: number;
  month: number; // 1..12
  yearMonth: string; // YYYY-MM
  scheduledStartTime: string; // HH:mm
  scheduledEndTime: string; // HH:mm
  actualStartTime: string; // HH:mm
  lateMinutes: number;
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  departmentId: string;
  departmentName: string;
  batchNumber: string;
  reason: string;
  createdBy: string;
  createdByEmail: string;
  updatedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SystemModuleRecord {
  id: string;
  moduleKey: string;
  name: string;
  description: string;
  version: string;
  enabled: boolean;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  details?: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  timestamp: Timestamp | null;
}

export interface BackupHistoryRecord {
  id: string;
  label: string;
  backupType: 'manual' | 'auto' | 'pre_restore';
  status: 'completed' | 'failed';
  sizeBytes: number;
  chunkCount: number;
  totalRecords: number;
  departmentCount: number;
  lecturerCount: number;
  lateArrivalCount: number;
  inviteCount: number;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
}

export interface SystemSettings {
  timezone: string;
  autoBackupEnabled: boolean;
  autoBackupIntervalHours: number;
  lastAutoBackupAt?: string;
  masterDataSeeded: boolean;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export type AppPageId =
  | 'dashboard'
  | 'late_arrivals'
  | 'lecturers'
  | 'departments'
  | 'reports'
  | 'backup_restore'
  | 'user_management'
  | 'audit_logs'
  | 'settings';
