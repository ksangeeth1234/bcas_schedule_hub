import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  limit,
} from 'firebase/firestore';
import { DatabaseBackup, Eye, HardDriveDownload, RotateCcw, ShieldAlert, Trash2, X } from 'lucide-react';
import { recordAuditLog } from '../core/audit/auditService';
import { useAuth } from '../core/auth/AuthContext';
import { createFirestoreBackup, deleteBackupSnapshot, restoreFromBackup } from '../core/backup/backupService';
import { db } from '../core/firebase/client';
import { handleFirestoreError, OperationType } from '../core/firebase/errors';
import type { BackupHistoryRecord, SystemSettings } from '../core/types';
import { formatFirestoreTimestampColombo } from '../modules/late-arrivals/timeUtils';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { useToast } from '../components/shared/ToastContext';

interface BackupRestorePageProps {
  systemSettings: SystemSettings | null;
}

export const BackupRestorePage: React.FC<BackupRestorePageProps> = ({ systemSettings }) => {
  const { userProfile } = useAuth();
  const { showToast } = useToast();

  const [backups, setBackups] = useState<BackupHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [backupLabel, setBackupLabel] = useState('');

  const [previewBackup, setPreviewBackup] = useState<BackupHistoryRecord | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BackupHistoryRecord | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [deletingBackup, setDeletingBackup] = useState<BackupHistoryRecord | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'backup_history'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setBackups(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BackupHistoryRecord, 'id'>),
          }))
        );
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'backup_history')
    );
    return unsub;
  }, []);

  const handleCreateManualBackup = async () => {
    if (!userProfile) return;
    setCreatingBackup(true);
    try {
      const bkp = await createFirestoreBackup(
        userProfile,
        'manual',
        backupLabel || 'Manual Campus Snapshot'
      );
      setBackupLabel('');
      showToast(
        'success',
        'Backup completed',
        `Saved ${bkp.totalRecords} records (${(bkp.sizeBytes / 1024).toFixed(1)} KB).`
      );
    } catch (err) {
      showToast(
        'error',
        'Backup failed',
        err instanceof Error ? err.message : 'Unable to create backup.'
      );
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleToggleAutoBackup = async (enabled: boolean, hours: number) => {
    if (!userProfile) return;
    try {
      await updateDoc(doc(db, 'system_settings', 'global'), {
        autoBackupEnabled: enabled,
        autoBackupIntervalHours: hours,
        updatedBy: userProfile.uid,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog(userProfile, {
        action: 'SETTINGS_UPDATED',
        entityType: 'system_settings',
        entityId: 'global',
        summary: `Updated automatic backup schedule: ${enabled ? `Every ${hours}h` : 'Disabled'}`,
      });
      showToast(
        'success',
        'Schedule updated',
        enabled
          ? `Automatic backups scheduled every ${hours} hours.`
          : 'Automatic backups disabled.'
      );
    } catch (err) {
      showToast(
        'error',
        'Update failed',
        err instanceof Error ? err.message : 'Could not update schedule.'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!userProfile || !restoreTarget) return;
    setRestoring(true);
    try {
      const res = await restoreFromBackup(userProfile, restoreTarget);
      showToast(
        'success',
        'Database restored',
        `Restored ${res.restoredCount} documents. Pre-restore safety snapshot saved.`
      );
      setRestoreTarget(null);
      setPreviewBackup(null);
    } catch (err) {
      showToast(
        'error',
        'Restore failed',
        err instanceof Error ? err.message : 'Unable to restore backup.'
      );
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmDeleteBackup = async () => {
    if (!userProfile || !deletingBackup) return;
    setDeletingBusy(true);
    try {
      await deleteBackupSnapshot(userProfile, deletingBackup);
      showToast('success', 'Backup deleted', `Removed snapshot "${deletingBackup.label}".`);
      setDeletingBackup(null);
    } catch (err) {
      showToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unable to delete backup.'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Backup & Restore Center
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create full Firestore snapshots across master data, late arrivals, user roles, and settings
        </p>
      </div>

      {/* Backup Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Manual Backup */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <HardDriveDownload className="h-5 w-5 text-[#0F2D52]" />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Create Manual Snapshot
              </h2>
              <p className="text-xs text-slate-500">
                Securely archives all Firestore collections into chunked cloud backup history
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={backupLabel}
              onChange={(e) => setBackupLabel(e.target.value)}
              placeholder="Optional backup label (e.g. End of December Audit)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={creatingBackup}
              onClick={() => void handleCreateManualBackup()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163d6e] disabled:opacity-50 whitespace-nowrap"
            >
              <DatabaseBackup className="h-4 w-4" />
              {creatingBackup ? 'Backing up...' : 'Run Backup Now'}
            </button>
          </div>
        </div>

        {/* Automatic Scheduled Backup */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Automatic Scheduled Backups
              </h2>
              <p className="text-xs text-slate-500">
                Runs automatically when due during active administrator sessions
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={systemSettings?.autoBackupEnabled ?? true}
                onChange={(e) =>
                  void handleToggleAutoBackup(
                    e.target.checked,
                    systemSettings?.autoBackupIntervalHours || 24
                  )
                }
                className="rounded border-slate-300 text-[#0F2D52]"
              />
              <span>Enabled</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">Backup Frequency:</span>
              <select
                value={systemSettings?.autoBackupIntervalHours || 24}
                onChange={(e) =>
                  void handleToggleAutoBackup(
                    systemSettings?.autoBackupEnabled ?? true,
                    Number(e.target.value)
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
              >
                <option value={12}>Every 12 Hours</option>
                <option value={24}>Every 24 Hours (Daily)</option>
                <option value={72}>Every 3 Days</option>
                <option value={168}>Weekly (168 Hours)</option>
              </select>
            </div>
            <span className="text-[11px] font-mono-tabular text-slate-500">
              Last Auto: {systemSettings?.lastAutoBackupAt ? systemSettings.lastAutoBackupAt.slice(0, 16).replace('T', ' ') : 'Pending'}
            </span>
          </div>
        </div>
      </div>

      {/* Backup History Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Backup History ({backups.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date & Time (Colombo)</th>
                <th className="py-3 px-4">Backup Label</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Records</th>
                <th className="py-3 px-4 text-right">Size</th>
                <th className="py-3 px-4">Created By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading backup history...
                  </td>
                </tr>
              ) : backups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No backups created yet. Click &ldquo;Run Backup Now&rdquo; to create your first snapshot.
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular whitespace-nowrap text-slate-700">
                      {formatFirestoreTimestampColombo(b.createdAt)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{b.label}</td>
                    <td className="py-3 px-4 capitalize text-slate-600">
                      {b.backupType.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          b.status === 'completed'
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        {b.status === 'completed' ? 'Completed' : 'Failed'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      {b.totalRecords}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      {(b.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="py-3 px-4 text-slate-600">{b.createdByEmail}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreviewBackup(b)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(b)}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingBackup(b)}
                        className="inline-flex items-center gap-1 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete backup ${b.label}`}
                        title="Delete backup"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Backup Details Modal */}
      {previewBackup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Backup Snapshot Details
              </h3>
              <button
                type="button"
                onClick={() => setPreviewBackup(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Label</span>
                <span className="font-semibold text-slate-900">{previewBackup.label}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Created</span>
                <span className="font-mono-tabular">
                  {formatFirestoreTimestampColombo(previewBackup.createdAt)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Departments Included</span>
                <span className="font-mono-tabular font-semibold">
                  {previewBackup.departmentCount}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Lecturers Included</span>
                <span className="font-mono-tabular font-semibold">
                  {previewBackup.lecturerCount}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Late Arrival Records</span>
                <span className="font-mono-tabular font-semibold">
                  {previewBackup.lateArrivalCount}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">User Role Invites</span>
                <span className="font-mono-tabular font-semibold">
                  {previewBackup.inviteCount}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Snapshot Size</span>
                <span className="font-mono-tabular font-semibold">
                  {(previewBackup.sizeBytes / 1024).toFixed(1)} KB ({previewBackup.chunkCount} chunks)
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Restoring this backup will automatically create a safety snapshot of current data
                before replacing active collections.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPreviewBackup(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => setRestoreTarget(previewBackup)}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Proceed to Restore
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!restoreTarget}
        title="Confirm Database Restoration"
        description={
          restoreTarget
            ? `WARNING: Restoring "${restoreTarget.label}" (${restoreTarget.totalRecords} records) will replace current departments, lecturers, late-arrival records, and user authorizations. A pre-restore safety backup of your current data will be created automatically first.`
            : ''
        }
        confirmLabel="Create Safety Backup & Restore"
        variant="warning"
        busy={restoring}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setRestoreTarget(null)}
      />
      <ConfirmDialog
        open={!!deletingBackup}
        title="Delete Backup Snapshot"
        description={
          deletingBackup
            ? `Permanently delete backup "${deletingBackup.label}" (${deletingBackup.totalRecords} records)? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Backup"
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmDeleteBackup()}
        onCancel={() => setDeletingBackup(null)}
      />
    </div>
  );
};
