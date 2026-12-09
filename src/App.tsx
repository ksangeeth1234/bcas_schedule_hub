import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Clock, LogOut, ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './core/auth/AuthContext';
import { createFirestoreBackup } from './core/backup/backupService';
import { db } from './core/firebase/client';
import { handleFirestoreError, OperationType } from './core/firebase/errors';
import { ensureMasterDataSeeded, seedMasterDirectoryIfMissing } from './core/master/seedService';
import type {
  AppPageId,
  BatchCatalogRecord,
  CourseModuleCatalogRecord,
  Department,
  LateArrivalRecord,
  LectureCancellationRecord,
  LectureExchangeRecord,
  Lecturer,
  SystemModuleRecord,
  SystemSettings,
} from './core/types';
import { AppShell, type AppNotification } from './components/shared/AppShell';
import { BcasLogo } from './components/shared/BcasLogo';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { ToastProvider, useToast } from './components/shared/ToastContext';
import { DashboardPage } from './modules/late-arrivals/DashboardPage';
import { LateArrivalsPage } from './modules/late-arrivals/LateArrivalsPage';
import { ReportsPage } from './modules/late-arrivals/ReportsPage';
import { formatDateDisplay } from './modules/late-arrivals/timeUtils';
import { LectureCancellationPage } from './modules/lecture-cancellations/LectureCancellationPage';
import { LectureExchangePage } from './modules/lecture-exchanges/LectureExchangePage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { BackupRestorePage } from './pages/BackupRestorePage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { LecturersPage } from './pages/LecturersPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';
import { UserManagementPage } from './pages/UserManagementPage';

const PendingAccessView: React.FC = () => {
  const { userProfile, signOut } = useAuth();
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
        <div className="flex justify-center">
          <BcasLogo size="lg" />
        </div>
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-amber-600 mx-auto">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          Access Pending Administrator Approval
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Your account (<span className="font-semibold">{userProfile?.email}</span>) has been
          registered. Please contact the BCAS City Campus System Administrator to assign your
          role permissions.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
};

const AuthenticatedWorkspace: React.FC = () => {
  const { firebaseUser, userProfile, authReady, loadingProfile, permissions } = useAuth();
  const { showToast } = useToast();

  const [activePage, setActivePage] = useState<AppPageId>('dashboard');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [lecturers, setLecturers] = useState<Lecturer[]>([]);
  const [records, setRecords] = useState<LateArrivalRecord[]>([]);
  const [exchangeRecords, setExchangeRecords] = useState<LectureExchangeRecord[]>([]);
  const [cancellationRecords, setCancellationRecords] = useState<LectureCancellationRecord[]>([]);
  const [batches, setBatches] = useState<BatchCatalogRecord[]>([]);
  const [courseModules, setCourseModules] = useState<CourseModuleCatalogRecord[]>([]);
  const [modules, setModules] = useState<SystemModuleRecord[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const seededCheckRef = useRef(false);
  const autoBackupCheckRef = useRef(false);

  const isActiveMember =
    authReady && !!firebaseUser && !!userProfile && userProfile.active && userProfile.role !== 'pending';

  // One-time master data initialization (Admin syncs full settings+directory; editors fill missing directory)
  useEffect(() => {
    if (!isActiveMember || !userProfile || seededCheckRef.current) return;
    if (permissions.isAdmin) {
      seededCheckRef.current = true;
      void ensureMasterDataSeeded(userProfile, false).then((res) => {
        if (res.seededNow) {
          showToast(
            'success',
            'BCAS Master Data Initialized',
            `Loaded ${res.departmentsCount} departments and ${res.lecturersCount} lecturers.`
          );
        }
      });
    } else if (permissions.canEditRecords && !loadingData) {
      seededCheckRef.current = true;
      void seedMasterDirectoryIfMissing(userProfile).then((res) => {
        if (res.seededNow) {
          showToast(
            'success',
            'BCAS Directory Initialized',
            `Loaded ${res.departmentsCount} departments and ${res.lecturersCount} lecturers.`
          );
        }
      });
    }
  }, [isActiveMember, permissions.isAdmin, permissions.canEditRecords, loadingData, userProfile, showToast]);

  // Live Firestore subscriptions gated on active authentication
  useEffect(() => {
    if (!isActiveMember) {
      setDepartments([]);
      setLecturers([]);
      setRecords([]);
      setExchangeRecords([]);
      setCancellationRecords([]);
      setBatches([]);
      setCourseModules([]);
      setModules([]);
      setSystemSettings(null);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    let deptLoaded = false;
    let lecLoaded = false;
    let recLoaded = false;
    const checkLoaded = () => {
      if (deptLoaded && lecLoaded && recLoaded) {
        setLoadingData(false);
      }
    };

    const unsubDepts = onSnapshot(
      query(collection(db, 'departments'), orderBy('name', 'asc'), limit(200)),
      (snap) => {
        setDepartments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Department, 'id'>) }))
        );
        deptLoaded = true;
        checkLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'departments')
    );

    const unsubLecs = onSnapshot(
      query(collection(db, 'lecturers'), orderBy('name', 'asc'), limit(1000)),
      (snap) => {
        setLecturers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lecturer, 'id'>) }))
        );
        lecLoaded = true;
        checkLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lecturers')
    );

    const unsubRecs = onSnapshot(
      query(collection(db, 'late_arrivals'), orderBy('date', 'desc'), limit(2000)),
      (snap) => {
        setRecords(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<LateArrivalRecord, 'id'>),
          }))
        );
        recLoaded = true;
        checkLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'late_arrivals')
    );

    const unsubExchanges = onSnapshot(
      query(collection(db, 'lecture_exchanges'), orderBy('date', 'desc'), limit(2000)),
      (snap) => {
        setExchangeRecords(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<LectureExchangeRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lecture_exchanges')
    );

    const unsubCancellations = onSnapshot(
      query(collection(db, 'lecture_cancellations'), orderBy('date', 'desc'), limit(2000)),
      (snap) => {
        setCancellationRecords(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<LectureCancellationRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lecture_cancellations')
    );

    const unsubBatches = onSnapshot(
      query(collection(db, 'batches'), orderBy('name', 'asc'), limit(500)),
      (snap) => {
        setBatches(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BatchCatalogRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'batches')
    );

    const unsubCourseModules = onSnapshot(
      query(collection(db, 'course_modules'), orderBy('name', 'asc'), limit(500)),
      (snap) => {
        setCourseModules(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CourseModuleCatalogRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'course_modules')
    );

    const unsubModules = onSnapshot(
      query(collection(db, 'modules'), limit(50)),
      (snap) => {
        setModules(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SystemModuleRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'modules')
    );

    const unsubSettings = onSnapshot(
      doc(db, 'system_settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSystemSettings(snap.data() as SystemSettings);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'system_settings/global')
    );

    return () => {
      unsubDepts();
      unsubLecs();
      unsubRecs();
      unsubExchanges();
      unsubCancellations();
      unsubBatches();
      unsubCourseModules();
      unsubModules();
      unsubSettings();
    };
  }, [isActiveMember]);

  const extraBatchNames = useMemo(() => {
    const names = new Set<string>();
    for (const r of records) if (r.batchNumber) names.add(r.batchNumber);
    for (const r of cancellationRecords) if (r.batchNumber) names.add(r.batchNumber);
    return Array.from(names);
  }, [records, cancellationRecords]);

  const extraModuleNames = useMemo(() => {
    const names = new Set<string>();
    for (const r of exchangeRecords) {
      if (r.originalModule) names.add(r.originalModule);
      if (r.conductedModule) names.add(r.conductedModule);
    }
    for (const r of cancellationRecords) if (r.moduleName) names.add(r.moduleName);
    return Array.from(names);
  }, [exchangeRecords, cancellationRecords]);

  // Scheduled Automatic Backup Trigger (Admin only, when due)
  useEffect(() => {
    if (
      !isActiveMember ||
      !permissions.isAdmin ||
      !userProfile ||
      !systemSettings ||
      !systemSettings.autoBackupEnabled ||
      !systemSettings.masterDataSeeded ||
      autoBackupCheckRef.current
    ) {
      return;
    }

    const intervalMs = (systemSettings.autoBackupIntervalHours || 24) * 3600 * 1000;
    const lastMs = systemSettings.lastAutoBackupAt
      ? Date.parse(systemSettings.lastAutoBackupAt)
      : 0;

    if (!lastMs || Date.now() - lastMs >= intervalMs) {
      autoBackupCheckRef.current = true;
      void createFirestoreBackup(userProfile, 'auto', 'Scheduled Automatic Backup').catch(
        (err) => {
          console.warn('Scheduled auto-backup skipped:', err);
        }
      );
    } else {
      autoBackupCheckRef.current = true;
    }
  }, [isActiveMember, permissions.isAdmin, userProfile, systemSettings]);

  // Route guard when permissions change
  useEffect(() => {
    if (!isActiveMember) return;
    if (activePage === 'reports' && !permissions.canGenerateReports && !permissions.canEditRecords) {
      setActivePage('dashboard');
    }
    if (activePage === 'backup_restore' && !permissions.canAccessBackup) setActivePage('dashboard');
    if (activePage === 'user_management' && !permissions.canManageUsers) setActivePage('dashboard');
    if (activePage === 'audit_logs' && !permissions.canViewAuditLogs) setActivePage('dashboard');
    if (activePage === 'settings' && !permissions.canManageSettings) setActivePage('dashboard');
  }, [activePage, isActiveMember, permissions]);

  const notifications = useMemo<AppNotification[]>(() => {
    const combined: (AppNotification & { sortDate: string })[] = [];
    for (const r of records.slice(0, 3)) {
      combined.push({
        id: `rec_${r.id}`,
        title: `${r.lecturerName} (${r.lateMinutes}m late)`,
        detail: `${r.departmentName} · Batch ${r.batchNumber}`,
        timeLabel: formatDateDisplay(r.date),
        targetPage: 'late_arrivals',
        sortDate: r.date,
      });
    }
    for (const ex of exchangeRecords.slice(0, 2)) {
      combined.push({
        id: `ex_${ex.id}`,
        title: `Exchange: ${ex.actingLecturerName}`,
        detail: `${ex.program} · ${ex.conductedModule}`,
        timeLabel: formatDateDisplay(ex.date),
        targetPage: 'lecture_exchanges',
        sortDate: ex.date,
      });
    }
    for (const c of cancellationRecords.slice(0, 2)) {
      combined.push({
        id: `can_${c.id}`,
        title: `${c.status}: ${c.lecturerName}`,
        detail: `${c.batchNumber} · ${c.moduleName}`,
        timeLabel: formatDateDisplay(c.date),
        targetPage: 'lecture_cancellations',
        sortDate: c.date,
      });
    }
    combined.sort((a, b) => b.sortDate.localeCompare(a.sortDate));
    const list: AppNotification[] = combined.slice(0, 5).map(({ sortDate: _s, ...item }) => item);

    if (permissions.isAdmin && systemSettings?.autoBackupEnabled) {
      list.push({
        id: 'auto_bkp_info',
        title: 'Automatic Backup Active',
        detail: `Scheduled every ${systemSettings.autoBackupIntervalHours} hours`,
        timeLabel: systemSettings.lastAutoBackupAt
          ? `Last: ${systemSettings.lastAutoBackupAt.slice(0, 10)}`
          : 'Ready',
        targetPage: 'backup_restore',
      });
    }
    return list;
  }, [records, exchangeRecords, cancellationRecords, permissions.isAdmin, systemSettings]);

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 p-6">
        <BcasLogo size="lg" />
        <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <Clock className="h-4 w-4 animate-spin text-[#0F2D52]" />
          <span>Loading BCAS ScheduleHub...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginPage />;
  }

  if (!userProfile || !userProfile.active || userProfile.role === 'pending') {
    return <PendingAccessView />;
  }

  return (
    <AppShell
      activePage={activePage}
      onNavigate={setActivePage}
      notifications={notifications}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          records={records}
          exchangeRecords={exchangeRecords}
          cancellationRecords={cancellationRecords}
          lecturers={lecturers}
          departments={departments}
          batches={batches}
          courseModules={courseModules}
          extraBatchNames={extraBatchNames}
          extraModuleNames={extraModuleNames}
          loading={loadingData}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'late_arrivals' && (
        <LateArrivalsPage
          records={records}
          lecturers={lecturers}
          departments={departments}
          loading={loadingData}
        />
      )}

      {activePage === 'lecture_exchanges' && (
        <LectureExchangePage
          records={exchangeRecords}
          lecturers={lecturers}
          departments={departments}
          loading={loadingData}
        />
      )}

      {activePage === 'lecture_cancellations' && (
        <LectureCancellationPage
          records={cancellationRecords}
          lecturers={lecturers}
          departments={departments}
          batches={batches}
          courseModules={courseModules}
          extraBatchNames={extraBatchNames}
          extraModuleNames={extraModuleNames}
          loading={loadingData}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'lecturers' && (
        <LecturersPage
          lecturers={lecturers}
          departments={departments}
          loading={loadingData}
        />
      )}

      {activePage === 'departments' && (
        <DepartmentsPage
          departments={departments}
          lecturers={lecturers}
          loading={loadingData}
        />
      )}

      {activePage === 'reports' && (permissions.canGenerateReports || permissions.canEditRecords) && (
        <ReportsPage
          records={records}
          exchangeRecords={exchangeRecords}
          cancellationRecords={cancellationRecords}
          departments={departments}
          canViewLateReports={permissions.canGenerateReports}
          isAdmin={permissions.isAdmin}
        />
      )}

      {activePage === 'backup_restore' && permissions.canAccessBackup && (
        <BackupRestorePage systemSettings={systemSettings} />
      )}

      {activePage === 'user_management' && permissions.canManageUsers && (
        <UserManagementPage />
      )}

      {activePage === 'audit_logs' && permissions.canViewAuditLogs && (
        <AuditLogsPage />
      )}

      {activePage === 'settings' && permissions.canManageSettings && (
        <SettingsPage
          systemSettings={systemSettings}
          modules={modules}
          departmentCount={departments.length}
          lecturerCount={lecturers.length}
        />
      )}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedWorkspace />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
