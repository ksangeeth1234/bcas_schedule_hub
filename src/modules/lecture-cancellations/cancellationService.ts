import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { recordAuditLog } from '../../core/audit/auditService';
import { db } from '../../core/firebase/client';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import type {
  BatchCatalogRecord,
  CancellationStatus,
  CourseModuleCatalogRecord,
  LectureCancellationRecord,
  UserProfile,
} from '../../core/types';
import { BLUEPRINT_CONSTRAINTS, clampString, sanitizeCode } from '../../core/validation/constraints';

export interface LectureCancellationPayloadInput {
  date: string;
  batchNumber: string;
  departmentId: string;
  departmentName: string;
  moduleName: string;
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  status: CancellationStatus;
  rescheduledDate?: string;
  rescheduledConducted: boolean;
  remark: string;
}

export async function ensureBatchInCatalog(
  actor: UserProfile,
  rawBatch: string,
  existingBatches: BatchCatalogRecord[]
): Promise<string> {
  const cleanName = clampString(rawBatch, BLUEPRINT_CONSTRAINTS.batchNumber.maxLength);
  if (!cleanName) throw new Error('Batch is required.');

  const lower = cleanName.toLowerCase();
  const exists = existingBatches.find((b) => b.nameLower === lower || b.name.toLowerCase() === lower);
  if (exists) return exists.name;

  const docId = `batch_${sanitizeCode(cleanName).toLowerCase() || 'b'}_${Date.now().toString(36)}`;
  try {
    await setDoc(doc(db, 'batches', docId), {
      name: cleanName,
      nameLower: lower,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Batch catalog auto-save note:', error);
  }
  return cleanName;
}

export async function ensureCourseModuleInCatalog(
  actor: UserProfile,
  rawModule: string,
  existingModules: CourseModuleCatalogRecord[]
): Promise<string> {
  const cleanName = clampString(rawModule, BLUEPRINT_CONSTRAINTS.moduleName.maxLength);
  if (!cleanName) throw new Error('Module is required.');

  const lower = cleanName.toLowerCase();
  const exists = existingModules.find((m) => m.nameLower === lower || m.name.toLowerCase() === lower);
  if (exists) return exists.name;

  const slug = sanitizeCode(cleanName.slice(0, 18)).toLowerCase() || 'mod';
  const docId = `mod_${slug}_${Date.now().toString(36)}`;
  try {
    await setDoc(doc(db, 'course_modules', docId), {
      name: cleanName,
      nameLower: lower,
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Course module catalog auto-save note:', error);
  }
  return cleanName;
}

function validateCancellationInput(input: LectureCancellationPayloadInput) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Please choose a valid lecture date (YYYY-MM-DD).');
  }
  const batchNumber = clampString(input.batchNumber, BLUEPRINT_CONSTRAINTS.batchNumber.maxLength);
  const moduleName = clampString(input.moduleName, BLUEPRINT_CONSTRAINTS.moduleName.maxLength);
  const remark = clampString(input.remark || '', BLUEPRINT_CONSTRAINTS.remark.maxLength);

  if (!batchNumber) throw new Error('Batch is required.');
  if (!input.departmentId) throw new Error('Department is required.');
  if (!moduleName) throw new Error('Module is required.');
  if (!input.lecturerId) throw new Error('Lecturer is required.');

  let rescheduledDate = '';
  let rescheduledYearMonth = '';
  let rescheduledConducted = false;

  if (input.status === 'Re-scheduled') {
    if (!input.rescheduledDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.rescheduledDate)) {
      throw new Error('Re-scheduled Date is required when status is Re-scheduled.');
    }
    rescheduledDate = input.rescheduledDate;
    rescheduledYearMonth = input.rescheduledDate.slice(0, 7);
    rescheduledConducted = Boolean(input.rescheduledConducted);
  }

  const [yearStr, monthStr] = input.date.split('-');
  return {
    date: input.date,
    year: Number(yearStr),
    month: Number(monthStr),
    yearMonth: `${yearStr}-${monthStr}`,
    batchNumber,
    departmentId: input.departmentId,
    departmentName: clampString(input.departmentName, BLUEPRINT_CONSTRAINTS.departmentName.maxLength),
    moduleName,
    lecturerId: input.lecturerId,
    lecturerCode: clampString(input.lecturerCode, BLUEPRINT_CONSTRAINTS.code.maxLength),
    lecturerName: clampString(input.lecturerName, BLUEPRINT_CONSTRAINTS.lecturerName.maxLength),
    status: input.status,
    rescheduledDate,
    rescheduledYearMonth,
    rescheduledConducted,
    remark,
  };
}

export async function createLectureCancellationRecord(
  actor: UserProfile,
  input: LectureCancellationPayloadInput,
  existingBatches: BatchCatalogRecord[],
  existingModules: CourseModuleCatalogRecord[]
): Promise<string> {
  const clean = validateCancellationInput(input);

  // Auto-persist any newly typed Batch or Module to catalog collections
  await Promise.all([
    ensureBatchInCatalog(actor, clean.batchNumber, existingBatches),
    ensureCourseModuleInCatalog(actor, clean.moduleName, existingModules),
  ]);

  const cancelId = `lc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docData = {
    ...clean,
    createdBy: actor.uid,
    createdByEmail: clampString(actor.email, BLUEPRINT_CONSTRAINTS.email.maxLength),
    updatedBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'lecture_cancellations', cancelId), docData);
    await recordAuditLog(actor, {
      action: 'CANCELLATION_CREATED',
      entityType: 'lecture_cancellations',
      entityId: cancelId,
      summary: `Logged ${clean.status}: ${clean.lecturerName} (${clean.date}, ${clean.batchNumber})`,
      details: `${clean.moduleName} · ${clean.departmentName}${
        clean.status === 'Re-scheduled'
          ? ` · Rescheduled: ${clean.rescheduledDate} (${clean.rescheduledConducted ? 'Conducted' : 'Pending'})`
          : ''
      }`,
    });
    return cancelId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `lecture_cancellations/${cancelId}`);
  }
}

export async function updateLectureCancellationRecord(
  actor: UserProfile,
  cancelId: string,
  input: LectureCancellationPayloadInput,
  existingBatches: BatchCatalogRecord[],
  existingModules: CourseModuleCatalogRecord[]
): Promise<void> {
  const clean = validateCancellationInput(input);

  await Promise.all([
    ensureBatchInCatalog(actor, clean.batchNumber, existingBatches),
    ensureCourseModuleInCatalog(actor, clean.moduleName, existingModules),
  ]);

  const updateData = {
    ...clean,
    updatedBy: actor.uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'lecture_cancellations', cancelId), updateData);
    await recordAuditLog(actor, {
      action: 'CANCELLATION_EDITED',
      entityType: 'lecture_cancellations',
      entityId: cancelId,
      summary: `Updated ${clean.status}: ${clean.lecturerName} (${clean.date}, ${clean.batchNumber})`,
      details: `${clean.moduleName} · ${clean.departmentName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lecture_cancellations/${cancelId}`);
  }
}

export async function deleteLectureCancellationRecord(
  actor: UserProfile,
  record: LectureCancellationRecord
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'lecture_cancellations', record.id));
    await recordAuditLog(actor, {
      action: 'CANCELLATION_DELETED',
      entityType: 'lecture_cancellations',
      entityId: record.id,
      summary: `Deleted ${record.status} record for ${record.lecturerName} (${record.date}, ${record.batchNumber})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lecture_cancellations/${record.id}`);
  }
}

export async function bulkDeleteLectureCancellationRecords(
  actor: UserProfile,
  recordsToDelete: LectureCancellationRecord[]
): Promise<number> {
  if (recordsToDelete.length === 0) return 0;
  try {
    for (let i = 0; i < recordsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const rec of recordsToDelete.slice(i, i + 400)) {
        batch.delete(doc(db, 'lecture_cancellations', rec.id));
      }
      await batch.commit();
    }
    await recordAuditLog(actor, {
      action: 'CANCELLATIONS_BULK_DELETED',
      entityType: 'lecture_cancellations',
      entityId: 'bulk',
      summary: `Deleted ${recordsToDelete.length} selected lecture cancellation record(s)`,
      details: recordsToDelete
        .slice(0, 10)
        .map((r) => `${r.date}: ${r.lecturerName} (${r.batchNumber})`)
        .join(', '),
    });
    return recordsToDelete.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'lecture_cancellations/bulk');
  }
}
