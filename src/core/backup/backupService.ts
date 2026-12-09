import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { recordAuditLog } from '../audit/auditService';
import { db } from '../firebase/client';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type { BackupHistoryRecord, UserProfile } from '../types';

type BackupCollectionName =
  | 'departments'
  | 'lecturers'
  | 'batches'
  | 'course_modules'
  | 'late_arrivals'
  | 'lecture_exchanges'
  | 'lecture_cancellations'
  | 'user_invites'
  | 'modules'
  | 'system_settings';

interface SerializedBackupDoc {
  docId: string;
  data: Record<string, unknown>;
}

const BACKUP_COLLECTIONS: BackupCollectionName[] = [
  'departments',
  'lecturers',
  'batches',
  'course_modules',
  'late_arrivals',
  'lecture_exchanges',
  'lecture_cancellations',
  'user_invites',
  'modules',
  'system_settings',
];

const CHUNK_SIZE = 150;

function sanitizeForBackupMap(raw: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'createdAt' || k === 'updatedAt') continue;
    if (v === undefined || v === null) continue;
    if (typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate?: unknown }).toDate === 'function') {
      continue;
    }
    clean[k] = v;
  }
  return clean;
}

export async function createFirestoreBackup(
  actor: UserProfile,
  backupType: 'manual' | 'auto' | 'pre_restore',
  customLabel?: string
): Promise<BackupHistoryRecord> {
  const backupId = `bkp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const label =
    (customLabel || '').trim() ||
    (backupType === 'auto'
      ? 'Scheduled Automated Backup'
      : backupType === 'pre_restore'
      ? 'Pre-Restore Safety Snapshot'
      : 'Manual Campus Backup');

  const collected: Record<BackupCollectionName, SerializedBackupDoc[]> = {
    departments: [],
    lecturers: [],
    batches: [],
    course_modules: [],
    late_arrivals: [],
    lecture_exchanges: [],
    lecture_cancellations: [],
    user_invites: [],
    modules: [],
    system_settings: [],
  };

  try {
    for (const colName of BACKUP_COLLECTIONS) {
      try {
        const snap = await getDocs(query(collection(db, colName), limit(2000)));
        collected[colName] = snap.docs.map((d) => ({
          docId: d.id,
          data: sanitizeForBackupMap(d.data() as Record<string, unknown>),
        }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, colName);
      }
    }

    const chunks: {
      chunkId: string;
      chunkIndex: number;
      collectionName: BackupCollectionName;
      items: SerializedBackupDoc[];
    }[] = [];

    let chunkIndex = 0;
    for (const colName of BACKUP_COLLECTIONS) {
      const docs = collected[colName];
      for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
        chunks.push({
          chunkId: `chunk_${String(chunkIndex).padStart(4, '0')}`,
          chunkIndex,
          collectionName: colName,
          items: docs.slice(i, i + CHUNK_SIZE),
        });
        chunkIndex += 1;
      }
    }

    const sizeBytes = new TextEncoder().encode(JSON.stringify(collected)).length;
    const departmentCount = collected.departments.length;
    const lecturerCount = collected.lecturers.length;
    const lateArrivalCount = collected.late_arrivals.length;
    const inviteCount = collected.user_invites.length;
    const totalRecords =
      departmentCount +
      lecturerCount +
      collected.batches.length +
      collected.course_modules.length +
      lateArrivalCount +
      collected.lecture_exchanges.length +
      collected.lecture_cancellations.length +
      inviteCount +
      collected.modules.length +
      collected.system_settings.length;

    const historyPayload = {
      label: label.slice(0, 150),
      backupType,
      status: 'completed' as const,
      sizeBytes,
      chunkCount: chunks.length,
      totalRecords,
      departmentCount,
      lecturerCount,
      lateArrivalCount,
      inviteCount,
      createdBy: actor.uid,
      createdByEmail: actor.email,
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'backup_history', backupId), historyPayload);

    for (let i = 0; i < chunks.length; i += 200) {
      const batch = writeBatch(db);
      for (const ch of chunks.slice(i, i + 200)) {
        batch.set(doc(db, 'backup_history', backupId, 'chunks', ch.chunkId), {
          chunkIndex: ch.chunkIndex,
          collectionName: ch.collectionName,
          items: ch.items,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    if (backupType === 'auto') {
      try {
        await updateDoc(doc(db, 'system_settings', 'global'), {
          lastAutoBackupAt: new Date().toISOString(),
          updatedBy: actor.uid,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if global settings doc isn't created yet
      }
    }

    await recordAuditLog(actor, {
      action: 'BACKUP_CREATED',
      entityType: 'backup_history',
      entityId: backupId,
      summary: `Created ${backupType} backup "${label}" (${totalRecords} records, ${(sizeBytes / 1024).toFixed(1)} KB)`,
    });

    return {
      id: backupId,
      ...historyPayload,
      createdAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `backup_history/${backupId}`);
  }
}

export async function restoreFromBackup(
  actor: UserProfile,
  backup: BackupHistoryRecord
): Promise<{ restoredCount: number; safetyBackupId: string }> {
  try {
    // 1. Mandatory pre-restore safety backup
    const safetyBackup = await createFirestoreBackup(
      actor,
      'pre_restore',
      `Safety backup before restoring "${backup.label}"`
    );

    // 2. Load backup chunks
    const chunkSnap = await getDocs(
      query(
        collection(db, 'backup_history', backup.id, 'chunks'),
        orderBy('chunkIndex', 'asc')
      )
    );

    const restoredByCollection: Record<BackupCollectionName, SerializedBackupDoc[]> = {
      departments: [],
      lecturers: [],
      batches: [],
      course_modules: [],
      late_arrivals: [],
      lecture_exchanges: [],
      lecture_cancellations: [],
      user_invites: [],
      modules: [],
      system_settings: [],
    };

    for (const cDoc of chunkSnap.docs) {
      const data = cDoc.data() as {
        collectionName: BackupCollectionName;
        items: SerializedBackupDoc[];
      };
      if (restoredByCollection[data.collectionName]) {
        restoredByCollection[data.collectionName].push(...(data.items || []));
      }
    }

    // 3. Clear existing collections in reverse dependency order
    const deleteOrder: BackupCollectionName[] = [
      'lecture_cancellations',
      'lecture_exchanges',
      'late_arrivals',
      'course_modules',
      'batches',
      'lecturers',
      'departments',
      'user_invites',
      'modules',
    ];

    for (const colName of deleteOrder) {
      const existingSnap = await getDocs(query(collection(db, colName), limit(2000)));
      const docs = existingSnap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const d of docs.slice(i, i + 400)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    }

    // 4. Write restored documents in forward dependency order
    const restoreOrder: BackupCollectionName[] = [
      'departments',
      'lecturers',
      'batches',
      'course_modules',
      'late_arrivals',
      'lecture_exchanges',
      'lecture_cancellations',
      'user_invites',
      'modules',
      'system_settings',
    ];

    let restoredCount = 0;
    for (const colName of restoreOrder) {
      const items = restoredByCollection[colName];
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(db);
        for (const item of items.slice(i, i + 400)) {
          const payload: Record<string, unknown> = {
            ...item.data,
            updatedAt: serverTimestamp(),
          };
          if (colName !== 'modules' && colName !== 'system_settings') {
            payload.createdBy = actor.uid;
            payload.createdAt = serverTimestamp();
          }
          if (
            colName === 'late_arrivals' ||
            colName === 'lecture_exchanges' ||
            colName === 'lecture_cancellations'
          ) {
            payload.updatedBy = actor.uid;
            payload.createdByEmail = String(item.data.createdByEmail || actor.email);
          }
          if (colName === 'modules' || colName === 'system_settings') {
            payload.updatedBy = actor.uid;
          }
          batch.set(doc(db, colName, item.docId), payload);
          restoredCount += 1;
        }
        await batch.commit();
      }
    }

    await recordAuditLog(actor, {
      action: 'BACKUP_RESTORED',
      entityType: 'backup_history',
      entityId: backup.id,
      summary: `Restored ${restoredCount} records from backup "${backup.label}"`,
      details: `Safety backup ID: ${safetyBackup.id}`,
    });

    return {
      restoredCount,
      safetyBackupId: safetyBackup.id,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `backup_history/${backup.id}`);
  }
}

export async function deleteBackupSnapshot(
  actor: UserProfile,
  backup: BackupHistoryRecord
): Promise<void> {
  try {
    const chunksSnap = await getDocs(
      collection(db, 'backup_history', backup.id, 'chunks')
    );
    const docs = chunksSnap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ch of docs.slice(i, i + 400)) {
        batch.delete(ch.ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'backup_history', backup.id));
    await recordAuditLog(actor, {
      action: 'BACKUP_DELETED',
      entityType: 'backup_history',
      entityId: backup.id,
      summary: `Deleted backup snapshot "${backup.label}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `backup_history/${backup.id}`);
  }
}
