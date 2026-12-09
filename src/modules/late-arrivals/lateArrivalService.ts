import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { recordAuditLog } from '../../core/audit/auditService';
import { db } from '../../core/firebase/client';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import type {
  Department,
  FacultyType,
  LateArrivalRecord,
  Lecturer,
  UserProfile,
} from '../../core/types';
import {
  BLUEPRINT_CONSTRAINTS,
  clampString,
  sanitizeCode,
} from '../../core/validation/constraints';
import { calculateLateMinutes, validateScheduleTimes } from './timeUtils';

export interface QuickDepartmentInput {
  name: string;
  code: string;
  shortName?: string;
  hodName?: string;
  deputyHodNames?: string;
}

export async function createDepartmentRecord(
  actor: UserProfile,
  input: QuickDepartmentInput,
  existingDepartments: Department[]
): Promise<Department> {
  const cleanName = clampString(input.name, BLUEPRINT_CONSTRAINTS.departmentName.maxLength);
  const cleanCode = sanitizeCode(input.code || cleanName.slice(0, 6));
  const cleanShort = clampString(
    input.shortName || cleanName,
    BLUEPRINT_CONSTRAINTS.departmentShortName.maxLength
  );

  if (cleanName.length < 2) {
    throw new Error('Department name must be at least 2 characters.');
  }
  if (cleanCode.length < 2) {
    throw new Error('Department code must be at least 2 alphanumeric characters.');
  }

  const dup = existingDepartments.find(
    (d) =>
      d.name.trim().toLowerCase() === cleanName.toLowerCase() ||
      d.code.trim().toUpperCase() === cleanCode
  );
  if (dup) {
    throw new Error(`Department "${dup.name}" (${dup.code}) already exists.`);
  }

  const deptId = `dept_${cleanCode.toLowerCase()}_${Date.now().toString(36)}`;
  const payload = {
    code: cleanCode,
    name: cleanName,
    shortName: cleanShort,
    hodName: clampString(input.hodName || '', 120),
    hodCode: '',
    deputyHodNames: clampString(input.deputyHodNames || '', 240),
    active: true,
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'departments', deptId), payload);
    await recordAuditLog(actor, {
      action: 'DEPARTMENT_CREATED',
      entityType: 'departments',
      entityId: deptId,
      summary: `Created department ${cleanName} (${cleanCode})`,
    });
    return {
      id: deptId,
      ...payload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `departments/${deptId}`);
  }
}

export async function updateDepartmentRecord(
  actor: UserProfile,
  deptId: string,
  updates: Partial<Pick<Department, 'name' | 'code' | 'shortName' | 'hodName' | 'hodCode' | 'deputyHodNames' | 'active'>>
): Promise<void> {
  const cleanPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) {
    cleanPayload.name = clampString(updates.name, BLUEPRINT_CONSTRAINTS.departmentName.maxLength);
  }
  if (updates.code !== undefined) {
    cleanPayload.code = sanitizeCode(updates.code);
  }
  if (updates.shortName !== undefined) {
    cleanPayload.shortName = clampString(
      updates.shortName,
      BLUEPRINT_CONSTRAINTS.departmentShortName.maxLength
    );
  }
  if (updates.hodName !== undefined) {
    cleanPayload.hodName = clampString(updates.hodName, 120);
  }
  if (updates.hodCode !== undefined) {
    cleanPayload.hodCode = sanitizeCode(updates.hodCode || '');
  }
  if (updates.deputyHodNames !== undefined) {
    cleanPayload.deputyHodNames = clampString(updates.deputyHodNames, 240);
  }
  if (updates.active !== undefined) {
    cleanPayload.active = Boolean(updates.active);
  }

  try {
    await updateDoc(doc(db, 'departments', deptId), cleanPayload);
    await recordAuditLog(actor, {
      action: 'DEPARTMENT_UPDATED',
      entityType: 'departments',
      entityId: deptId,
      summary: `Updated department ${updates.name || deptId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `departments/${deptId}`);
  }
}

export async function deleteDepartmentRecord(
  actor: UserProfile,
  department: Department
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'departments', department.id));
    await recordAuditLog(actor, {
      action: 'DEPARTMENT_DELETED',
      entityType: 'departments',
      entityId: department.id,
      summary: `Deleted department ${department.name} (${department.code})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `departments/${department.id}`);
  }
}

export interface QuickLecturerInput {
  staffCode: string;
  name: string;
  departmentId: string;
  departmentName: string;
  designation: string;
  facultyType: FacultyType;
  normHours: number;
  email?: string;
}

export async function createLecturerRecord(
  actor: UserProfile,
  input: QuickLecturerInput,
  existingLecturers: Lecturer[]
): Promise<Lecturer> {
  const cleanName = clampString(input.name, BLUEPRINT_CONSTRAINTS.lecturerName.maxLength);
  const cleanCode = sanitizeCode(input.staffCode);
  const cleanDesignation = clampString(
    input.designation || 'Lecturer',
    BLUEPRINT_CONSTRAINTS.designation.maxLength
  );

  if (cleanName.length < 2) {
    throw new Error('Lecturer name must be at least 2 characters.');
  }
  if (cleanCode.length < 2) {
    throw new Error('Staff code must be at least 2 alphanumeric characters.');
  }

  const dupCode = existingLecturers.find(
    (l) => l.staffCode.trim().toUpperCase() === cleanCode
  );
  if (dupCode) {
    throw new Error(
      `Staff code "${cleanCode}" is already assigned to ${dupCode.name}.`
    );
  }

  const dupName = existingLecturers.find(
    (l) =>
      l.name.trim().toLowerCase() === cleanName.toLowerCase() &&
      l.departmentId === input.departmentId
  );
  if (dupName) {
    throw new Error(
      `Lecturer "${dupName.name}" already exists in ${dupName.departmentName}.`
    );
  }

  const lecturerId = cleanCode;
  const payload: Record<string, unknown> = {
    staffCode: cleanCode,
    name: cleanName,
    nameLower: cleanName.toLowerCase(),
    departmentId: input.departmentId,
    departmentName: clampString(input.departmentName, BLUEPRINT_CONSTRAINTS.departmentName.maxLength),
    designation: cleanDesignation,
    facultyType: input.facultyType,
    normHours: Math.max(0, Math.min(250, Number(input.normHours) || 80)),
    status: 'Active',
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.email && input.email.trim()) {
    payload.email = clampString(input.email, BLUEPRINT_CONSTRAINTS.email.maxLength);
  }

  try {
    await setDoc(doc(db, 'lecturers', lecturerId), payload);
    await recordAuditLog(actor, {
      action: 'LECTURER_ADDED',
      entityType: 'lecturers',
      entityId: lecturerId,
      summary: `Added lecturer ${cleanName} (${cleanCode}) to ${input.departmentName}`,
    });

    return {
      id: lecturerId,
      staffCode: cleanCode,
      name: cleanName,
      nameLower: cleanName.toLowerCase(),
      departmentId: input.departmentId,
      departmentName: input.departmentName,
      designation: cleanDesignation,
      facultyType: input.facultyType,
      normHours: Number(payload.normHours),
      status: 'Active',
      email: input.email?.trim() || '',
      createdBy: actor.uid,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `lecturers/${lecturerId}`);
  }
}

export async function updateLecturerRecord(
  actor: UserProfile,
  lecturerId: string,
  updates: Partial<
    Pick<
      Lecturer,
      'name' | 'departmentId' | 'departmentName' | 'designation' | 'facultyType' | 'normHours' | 'status' | 'email'
    >
  >
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) {
    const cleanName = clampString(updates.name, BLUEPRINT_CONSTRAINTS.lecturerName.maxLength);
    payload.name = cleanName;
    payload.nameLower = cleanName.toLowerCase();
  }
  if (updates.departmentId !== undefined) payload.departmentId = updates.departmentId;
  if (updates.departmentName !== undefined) {
    payload.departmentName = clampString(
      updates.departmentName,
      BLUEPRINT_CONSTRAINTS.departmentName.maxLength
    );
  }
  if (updates.designation !== undefined) {
    payload.designation = clampString(
      updates.designation,
      BLUEPRINT_CONSTRAINTS.designation.maxLength
    );
  }
  if (updates.facultyType !== undefined) payload.facultyType = updates.facultyType;
  if (updates.normHours !== undefined) {
    payload.normHours = Math.max(0, Math.min(250, Number(updates.normHours) || 0));
  }
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.email !== undefined) {
    payload.email = clampString(updates.email, BLUEPRINT_CONSTRAINTS.email.maxLength);
  }

  try {
    await updateDoc(doc(db, 'lecturers', lecturerId), payload);
    await recordAuditLog(actor, {
      action: 'LECTURER_UPDATED',
      entityType: 'lecturers',
      entityId: lecturerId,
      summary: `Updated lecturer profile ${updates.name || lecturerId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lecturers/${lecturerId}`);
  }
}

export async function deleteLecturerRecord(
  actor: UserProfile,
  lecturer: Lecturer
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'lecturers', lecturer.id));
    await recordAuditLog(actor, {
      action: 'LECTURER_DELETED',
      entityType: 'lecturers',
      entityId: lecturer.id,
      summary: `Deleted lecturer ${lecturer.name} (${lecturer.staffCode})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lecturers/${lecturer.id}`);
  }
}

export interface LateArrivalPayloadInput {
  date: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  actualStartTime: string;
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  departmentId: string;
  departmentName: string;
  batchNumber: string;
  reason: string;
}

export function findDuplicateLateArrival(
  records: LateArrivalRecord[],
  candidate: { date: string; lecturerId: string; scheduledStartTime: string },
  excludeId?: string
): LateArrivalRecord | undefined {
  return records.find(
    (r) =>
      r.id !== excludeId &&
      r.date === candidate.date &&
      r.lecturerId === candidate.lecturerId &&
      r.scheduledStartTime === candidate.scheduledStartTime
  );
}

export async function createLateArrivalRecord(
  actor: UserProfile,
  input: LateArrivalPayloadInput,
  existingRecords: LateArrivalRecord[]
): Promise<string> {
  const timeValidation = validateScheduleTimes(
    input.date,
    input.scheduledStartTime,
    input.scheduledEndTime,
    input.actualStartTime
  );
  if (!timeValidation.valid) {
    throw new Error(timeValidation.error || 'Invalid schedule times.');
  }

  const duplicate = findDuplicateLateArrival(existingRecords, {
    date: input.date,
    lecturerId: input.lecturerId,
    scheduledStartTime: input.scheduledStartTime,
  });
  if (duplicate) {
    throw new Error(
      `Duplicate record prevented: ${input.lecturerName} already has a late-arrival entry on ${input.date} at ${input.scheduledStartTime}.`
    );
  }

  const [yearStr, monthStr] = input.date.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const yearMonth = `${yearStr}-${monthStr}`;
  const lateMinutes = calculateLateMinutes(input.scheduledStartTime, input.actualStartTime);

  const batchNumber = clampString(input.batchNumber, BLUEPRINT_CONSTRAINTS.batchNumber.maxLength);
  const reason = clampString(input.reason, BLUEPRINT_CONSTRAINTS.reason.maxLength);
  if (!batchNumber) throw new Error('Batch number is required.');
  if (!reason) throw new Error('Reason is required.');

  const recordId = `la_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docData = {
    date: input.date,
    year,
    month,
    yearMonth,
    scheduledStartTime: input.scheduledStartTime,
    scheduledEndTime: input.scheduledEndTime,
    actualStartTime: input.actualStartTime,
    lateMinutes,
    lecturerId: input.lecturerId,
    lecturerCode: clampString(input.lecturerCode, BLUEPRINT_CONSTRAINTS.code.maxLength),
    lecturerName: clampString(input.lecturerName, BLUEPRINT_CONSTRAINTS.lecturerName.maxLength),
    departmentId: input.departmentId,
    departmentName: clampString(input.departmentName, BLUEPRINT_CONSTRAINTS.departmentName.maxLength),
    batchNumber,
    reason,
    createdBy: actor.uid,
    createdByEmail: clampString(actor.email, BLUEPRINT_CONSTRAINTS.email.maxLength),
    updatedBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'late_arrivals', recordId), docData);
    await recordAuditLog(actor, {
      action: 'RECORD_CREATED',
      entityType: 'late_arrivals',
      entityId: recordId,
      summary: `Logged ${lateMinutes}m late arrival for ${docData.lecturerName} (${input.date})`,
      details: `Batch: ${batchNumber} · Scheduled: ${input.scheduledStartTime} · Actual: ${input.actualStartTime}`,
    });
    return recordId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `late_arrivals/${recordId}`);
  }
}

export async function updateLateArrivalRecord(
  actor: UserProfile,
  recordId: string,
  input: LateArrivalPayloadInput,
  existingRecords: LateArrivalRecord[]
): Promise<void> {
  const timeValidation = validateScheduleTimes(
    input.date,
    input.scheduledStartTime,
    input.scheduledEndTime,
    input.actualStartTime
  );
  if (!timeValidation.valid) {
    throw new Error(timeValidation.error || 'Invalid schedule times.');
  }

  const duplicate = findDuplicateLateArrival(
    existingRecords,
    {
      date: input.date,
      lecturerId: input.lecturerId,
      scheduledStartTime: input.scheduledStartTime,
    },
    recordId
  );
  if (duplicate) {
    throw new Error(
      `Duplicate record prevented: ${input.lecturerName} already has an entry on ${input.date} at ${input.scheduledStartTime}.`
    );
  }

  const [yearStr, monthStr] = input.date.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const yearMonth = `${yearStr}-${monthStr}`;
  const lateMinutes = calculateLateMinutes(input.scheduledStartTime, input.actualStartTime);

  const batchNumber = clampString(input.batchNumber, BLUEPRINT_CONSTRAINTS.batchNumber.maxLength);
  const reason = clampString(input.reason, BLUEPRINT_CONSTRAINTS.reason.maxLength);
  if (!batchNumber) throw new Error('Batch number is required.');
  if (!reason) throw new Error('Reason is required.');

  const updateData = {
    date: input.date,
    year,
    month,
    yearMonth,
    scheduledStartTime: input.scheduledStartTime,
    scheduledEndTime: input.scheduledEndTime,
    actualStartTime: input.actualStartTime,
    lateMinutes,
    lecturerId: input.lecturerId,
    lecturerCode: clampString(input.lecturerCode, BLUEPRINT_CONSTRAINTS.code.maxLength),
    lecturerName: clampString(input.lecturerName, BLUEPRINT_CONSTRAINTS.lecturerName.maxLength),
    departmentId: input.departmentId,
    departmentName: clampString(input.departmentName, BLUEPRINT_CONSTRAINTS.departmentName.maxLength),
    batchNumber,
    reason,
    updatedBy: actor.uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'late_arrivals', recordId), updateData);
    await recordAuditLog(actor, {
      action: 'RECORD_EDITED',
      entityType: 'late_arrivals',
      entityId: recordId,
      summary: `Updated late arrival for ${updateData.lecturerName} (${input.date}) to ${lateMinutes}m`,
      details: `Batch: ${batchNumber} · Scheduled: ${input.scheduledStartTime} · Actual: ${input.actualStartTime}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `late_arrivals/${recordId}`);
  }
}

export async function deleteLateArrivalRecord(
  actor: UserProfile,
  record: LateArrivalRecord
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'late_arrivals', record.id));
    await recordAuditLog(actor, {
      action: 'RECORD_DELETED',
      entityType: 'late_arrivals',
      entityId: record.id,
      summary: `Deleted late arrival record for ${record.lecturerName} (${record.date}, ${record.lateMinutes}m)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `late_arrivals/${record.id}`);
  }
}

export async function bulkDeleteLateArrivalRecords(
  actor: UserProfile,
  recordsToDelete: LateArrivalRecord[]
): Promise<number> {
  if (recordsToDelete.length === 0) return 0;
  try {
    for (let i = 0; i < recordsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const rec of recordsToDelete.slice(i, i + 400)) {
        batch.delete(doc(db, 'late_arrivals', rec.id));
      }
      await batch.commit();
    }
    await recordAuditLog(actor, {
      action: 'RECORDS_BULK_DELETED',
      entityType: 'late_arrivals',
      entityId: 'bulk',
      summary: `Deleted ${recordsToDelete.length} selected late-arrival record(s)`,
      details: recordsToDelete
        .slice(0, 10)
        .map((r) => `${r.lecturerName} (${r.date})`)
        .join(', '),
    });
    return recordsToDelete.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'late_arrivals/bulk');
  }
}
