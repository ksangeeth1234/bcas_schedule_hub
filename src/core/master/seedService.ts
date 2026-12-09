import { collection, doc, getDoc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { recordAuditLog } from '../audit/auditService';
import { db } from '../firebase/client';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type { SystemSettings, UserProfile } from '../types';
import { OFFICIAL_DEPARTMENTS, OFFICIAL_LECTURERS } from './masterData';

async function syncDepartmentsAndLecturers(actor: UserProfile): Promise<{
  existingDeptCount: number;
  existingLecCount: number;
  wroteAny: boolean;
}> {
  const [existingDeptsSnap, existingLecsSnap] = await Promise.all([
    getDocs(collection(db, 'departments')),
    getDocs(collection(db, 'lecturers')),
  ]);
  const existingDeptIds = new Set(existingDeptsSnap.docs.map((d) => d.id));
  const existingLecIds = new Set(existingLecsSnap.docs.map((d) => d.id));

  const batch1 = writeBatch(db);
  for (const dept of OFFICIAL_DEPARTMENTS) {
    const deptRef = doc(db, 'departments', dept.id);
    const baseDept = {
      code: dept.code,
      name: dept.name,
      shortName: dept.shortName,
      hodName: dept.hodName,
      hodCode: dept.hodCode,
      deputyHodNames: dept.deputyHodNames,
      active: true,
      updatedAt: serverTimestamp(),
    };
    if (existingDeptIds.has(dept.id)) {
      batch1.update(deptRef, baseDept);
    } else {
      batch1.set(deptRef, {
        ...baseDept,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
  }
  await batch1.commit();

  const batch2 = writeBatch(db);
  for (const lec of OFFICIAL_LECTURERS) {
    const lecRef = doc(db, 'lecturers', lec.id);
    const baseLec = {
      staffCode: lec.staffCode,
      name: lec.name,
      nameLower: lec.name.toLowerCase(),
      departmentId: lec.departmentId,
      departmentName: lec.departmentName,
      designation: lec.designation,
      facultyType: lec.facultyType,
      normHours: lec.normHours,
      status: 'Active',
      email: lec.email,
      updatedAt: serverTimestamp(),
    };
    if (existingLecIds.has(lec.id)) {
      batch2.update(lecRef, baseLec);
    } else {
      batch2.set(lecRef, {
        ...baseLec,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
  }
  await batch2.commit();

  return {
    existingDeptCount: existingDeptsSnap.size,
    existingLecCount: existingLecsSnap.size,
    wroteAny: true,
  };
}

export async function seedMasterDirectoryIfMissing(actor: UserProfile): Promise<{
  seededNow: boolean;
  departmentsCount: number;
  lecturersCount: number;
}> {
  try {
    const [deptsSnap, lecsSnap] = await Promise.all([
      getDocs(collection(db, 'departments')),
      getDocs(collection(db, 'lecturers')),
    ]);
    const missingDepts = OFFICIAL_DEPARTMENTS.filter((d) => !deptsSnap.docs.some((docItem) => docItem.id === d.id));
    const missingLecs = OFFICIAL_LECTURERS.filter((l) => !lecsSnap.docs.some((docItem) => docItem.id === l.id));

    if (missingDepts.length === 0 && missingLecs.length === 0) {
      return { seededNow: false, departmentsCount: 0, lecturersCount: 0 };
    }

    if (missingDepts.length > 0) {
      const deptBatch = writeBatch(db);
      for (const dept of missingDepts) {
        deptBatch.set(doc(db, 'departments', dept.id), {
          code: dept.code,
          name: dept.name,
          shortName: dept.shortName,
          hodName: dept.hodName,
          hodCode: dept.hodCode,
          deputyHodNames: dept.deputyHodNames,
          active: true,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await deptBatch.commit();
    }

    if (missingLecs.length > 0) {
      const lecBatch = writeBatch(db);
      for (const lec of missingLecs) {
        lecBatch.set(doc(db, 'lecturers', lec.id), {
          staffCode: lec.staffCode,
          name: lec.name,
          nameLower: lec.name.toLowerCase(),
          departmentId: lec.departmentId,
          departmentName: lec.departmentName,
          designation: lec.designation,
          facultyType: lec.facultyType,
          normHours: lec.normHours,
          status: 'Active',
          email: lec.email,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await lecBatch.commit();
    }

    await recordAuditLog(actor, {
      action: 'MASTER_DATA_SEEDED',
      entityType: 'departments',
      entityId: 'master_directory',
      summary: `Seeded ${missingDepts.length} departments and ${missingLecs.length} lecturers into master directory`,
    });

    return {
      seededNow: true,
      departmentsCount: missingDepts.length,
      lecturersCount: missingLecs.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'departments/lecturers');
  }
}

export async function ensureMasterDataSeeded(
  actor: UserProfile,
  forceResync = false
): Promise<{ seededNow: boolean; departmentsCount: number; lecturersCount: number }> {
  const settingsRef = doc(db, 'system_settings', 'global');
  let settingsSnap;
  try {
    settingsSnap = await getDoc(settingsRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'system_settings/global');
  }

  if (settingsSnap.exists() && !forceResync) {
    const existing = settingsSnap.data() as SystemSettings;
    if (existing.masterDataSeeded) {
      const [deptsSnap, lecsSnap] = await Promise.all([
        getDocs(collection(db, 'departments')),
        getDocs(collection(db, 'lecturers')),
      ]);
      if (
        deptsSnap.size >= OFFICIAL_DEPARTMENTS.length &&
        lecsSnap.size >= OFFICIAL_LECTURERS.length
      ) {
        return { seededNow: false, departmentsCount: 0, lecturersCount: 0 };
      }
    }
  }

  try {
    await syncDepartmentsAndLecturers(actor);

    const metaBatch = writeBatch(db);
    metaBatch.set(doc(db, 'modules', 'late_arrivals'), {
      moduleKey: 'late_arrivals',
      name: 'Lecturer Late Arrival Management',
      description:
        'Records, calculates, and analyses lecturer late arrivals with smart faculty search, comparison reporting, and Excel/PDF exports.',
      version: '1.0.0',
      enabled: true,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });

    metaBatch.set(settingsRef, {
      timezone: 'Asia/Colombo',
      autoBackupEnabled: true,
      autoBackupIntervalHours: 24,
      lastAutoBackupAt: settingsSnap.exists()
        ? (settingsSnap.data() as SystemSettings).lastAutoBackupAt || ''
        : '',
      masterDataSeeded: true,
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await metaBatch.commit();

    await recordAuditLog(actor, {
      action: forceResync ? 'MASTER_DATA_RESYNC' : 'MASTER_DATA_SEEDED',
      entityType: 'system_settings',
      entityId: 'global',
      summary: `Synchronized ${OFFICIAL_DEPARTMENTS.length} official departments and ${OFFICIAL_LECTURERS.length} master lecturers`,
    });

    return {
      seededNow: true,
      departmentsCount: OFFICIAL_DEPARTMENTS.length,
      lecturersCount: OFFICIAL_LECTURERS.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'departments/lecturers/system_settings');
  }
}
