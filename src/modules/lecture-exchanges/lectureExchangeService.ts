import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { recordAuditLog } from '../../core/audit/auditService';
import { db } from '../../core/firebase/client';
import { handleFirestoreError, OperationType } from '../../core/firebase/errors';
import type { LectureExchangeRecord, UserProfile } from '../../core/types';
import { BLUEPRINT_CONSTRAINTS, clampString } from '../../core/validation/constraints';

export interface LectureExchangePayloadInput {
  date: string;
  program: string;
  departmentId: string;
  departmentName: string;
  originalModule: string;
  originalLecturerId: string;
  originalLecturerCode: string;
  originalLecturerName: string;
  conductedModule: string;
  actingLecturerId: string;
  actingLecturerCode: string;
  actingLecturerName: string;
  remark: string;
}

function validateExchangeInput(input: LectureExchangePayloadInput) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Please choose a valid date (YYYY-MM-DD).');
  }
  const program = clampString(input.program, BLUEPRINT_CONSTRAINTS.program.maxLength);
  const originalModule = clampString(
    input.originalModule,
    BLUEPRINT_CONSTRAINTS.moduleName.maxLength
  );
  const conductedModule = clampString(
    input.conductedModule,
    BLUEPRINT_CONSTRAINTS.moduleName.maxLength
  );
  const remark = clampString(input.remark || '', BLUEPRINT_CONSTRAINTS.remark.maxLength);

  if (!program) throw new Error('Program is required.');
  if (!input.departmentId) throw new Error('Department is required.');
  if (!originalModule) throw new Error('Original Module is required.');
  if (!input.originalLecturerId) throw new Error('Original Lecturer is required.');
  if (!conductedModule) throw new Error('Conducted Module is required.');
  if (!input.actingLecturerId) throw new Error('Acting Lecturer (Instead of Assigned) is required.');

  const [yearStr, monthStr] = input.date.split('-');
  return {
    date: input.date,
    year: Number(yearStr),
    month: Number(monthStr),
    yearMonth: `${yearStr}-${monthStr}`,
    program,
    departmentId: input.departmentId,
    departmentName: clampString(input.departmentName, BLUEPRINT_CONSTRAINTS.departmentName.maxLength),
    originalModule,
    originalLecturerId: input.originalLecturerId,
    originalLecturerCode: clampString(input.originalLecturerCode, BLUEPRINT_CONSTRAINTS.code.maxLength),
    originalLecturerName: clampString(
      input.originalLecturerName,
      BLUEPRINT_CONSTRAINTS.lecturerName.maxLength
    ),
    conductedModule,
    actingLecturerId: input.actingLecturerId,
    actingLecturerCode: clampString(input.actingLecturerCode, BLUEPRINT_CONSTRAINTS.code.maxLength),
    actingLecturerName: clampString(
      input.actingLecturerName,
      BLUEPRINT_CONSTRAINTS.lecturerName.maxLength
    ),
    remark,
  };
}

export async function createLectureExchangeRecord(
  actor: UserProfile,
  input: LectureExchangePayloadInput
): Promise<string> {
  const clean = validateExchangeInput(input);
  const exchangeId = `ex_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const docData = {
    ...clean,
    createdBy: actor.uid,
    createdByEmail: clampString(actor.email, BLUEPRINT_CONSTRAINTS.email.maxLength),
    updatedBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'lecture_exchanges', exchangeId), docData);
    await recordAuditLog(actor, {
      action: 'EXCHANGE_CREATED',
      entityType: 'lecture_exchanges',
      entityId: exchangeId,
      summary: `Logged mutual exchange (${clean.date}): ${clean.originalLecturerName} -> ${clean.actingLecturerName}`,
      details: `${clean.program} · ${clean.originalModule} -> ${clean.conductedModule}`,
    });
    return exchangeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `lecture_exchanges/${exchangeId}`);
  }
}

export async function updateLectureExchangeRecord(
  actor: UserProfile,
  exchangeId: string,
  input: LectureExchangePayloadInput
): Promise<void> {
  const clean = validateExchangeInput(input);

  const updateData = {
    ...clean,
    updatedBy: actor.uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'lecture_exchanges', exchangeId), updateData);
    await recordAuditLog(actor, {
      action: 'EXCHANGE_EDITED',
      entityType: 'lecture_exchanges',
      entityId: exchangeId,
      summary: `Updated mutual exchange (${clean.date}): ${clean.originalLecturerName} -> ${clean.actingLecturerName}`,
      details: `${clean.program} · ${clean.originalModule} -> ${clean.conductedModule}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lecture_exchanges/${exchangeId}`);
  }
}

export async function deleteLectureExchangeRecord(
  actor: UserProfile,
  record: LectureExchangeRecord
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'lecture_exchanges', record.id));
    await recordAuditLog(actor, {
      action: 'EXCHANGE_DELETED',
      entityType: 'lecture_exchanges',
      entityId: record.id,
      summary: `Deleted mutual exchange (${record.date}): ${record.originalLecturerName} -> ${record.actingLecturerName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lecture_exchanges/${record.id}`);
  }
}

export async function bulkDeleteLectureExchangeRecords(
  actor: UserProfile,
  recordsToDelete: LectureExchangeRecord[]
): Promise<number> {
  if (recordsToDelete.length === 0) return 0;
  try {
    for (let i = 0; i < recordsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const rec of recordsToDelete.slice(i, i + 400)) {
        batch.delete(doc(db, 'lecture_exchanges', rec.id));
      }
      await batch.commit();
    }
    await recordAuditLog(actor, {
      action: 'EXCHANGES_BULK_DELETED',
      entityType: 'lecture_exchanges',
      entityId: 'bulk',
      summary: `Deleted ${recordsToDelete.length} selected mutual exchange record(s)`,
      details: recordsToDelete
        .slice(0, 10)
        .map((r) => `${r.date}: ${r.originalLecturerName} -> ${r.actingLecturerName}`)
        .join(', '),
    });
    return recordsToDelete.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'lecture_exchanges/bulk');
  }
}
