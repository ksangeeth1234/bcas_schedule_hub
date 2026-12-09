import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarX2, CheckCircle2, X } from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type {
  BatchCatalogRecord,
  CancellationStatus,
  CourseModuleCatalogRecord,
  Department,
  LectureCancellationRecord,
  Lecturer,
} from '../../core/types';
import { useToast } from '../../components/shared/ToastContext';
import { SmartLecturerInput } from '../late-arrivals/SmartLecturerInput';
import { getColomboTodayDate } from '../late-arrivals/timeUtils';
import {
  createLectureCancellationRecord,
  updateLectureCancellationRecord,
} from './cancellationService';
import { SmartCatalogInput } from './SmartCatalogInput';

interface LectureCancellationFormModalProps {
  open: boolean;
  editingRecord: LectureCancellationRecord | null;
  lecturers: Lecturer[];
  departments: Department[];
  batches: BatchCatalogRecord[];
  courseModules: CourseModuleCatalogRecord[];
  extraBatchNames: string[];
  extraModuleNames: string[];
  onClose: () => void;
}

export const LectureCancellationFormModal: React.FC<LectureCancellationFormModalProps> = ({
  open,
  editingRecord,
  lecturers,
  departments,
  batches,
  courseModules,
  extraBatchNames,
  extraModuleNames,
  onClose,
}) => {
  const { userProfile } = useAuth();
  const { showToast } = useToast();

  const [date, setDate] = useState(editingRecord?.date || getColomboTodayDate());
  const [batchNumber, setBatchNumber] = useState(editingRecord?.batchNumber || '');
  const [departmentId, setDepartmentId] = useState(editingRecord?.departmentId || '');
  const [moduleName, setModuleName] = useState(editingRecord?.moduleName || '');
  const [lecturerId, setLecturerId] = useState(editingRecord?.lecturerId || '');
  const [lecturerCode, setLecturerCode] = useState(editingRecord?.lecturerCode || '');
  const [lecturerName, setLecturerName] = useState(editingRecord?.lecturerName || '');
  const [status, setStatus] = useState<CancellationStatus>(editingRecord?.status || 'Cancelled');
  const [rescheduledDate, setRescheduledDate] = useState(
    editingRecord?.rescheduledDate || getColomboTodayDate()
  );
  const [rescheduledConducted, setRescheduledConducted] = useState(
    editingRecord?.rescheduledConducted ?? false
  );
  const [remark, setRemark] = useState(editingRecord?.remark || '');
  const [submitting, setSubmitting] = useState(false);

  const batchSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of batches) {
      map.set(b.name.toLowerCase(), b.name);
    }
    for (const name of extraBatchNames) {
      const clean = name.trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [batches, extraBatchNames]);

  const moduleSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of courseModules) {
      map.set(m.name.toLowerCase(), m.name);
    }
    for (const name of extraModuleNames) {
      const clean = name.trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [courseModules, extraModuleNames]);

  if (!open) return null;

  const origYm = date.slice(0, 7);
  const reschedYm = rescheduledDate.slice(0, 7);
  const isCrossMonth =
    status === 'Re-scheduled' && Boolean(reschedYm) && Boolean(origYm) && reschedYm !== origYm;

  const handleSelectLecturer = (lec: Lecturer) => {
    setLecturerId(lec.id);
    setLecturerCode(lec.staffCode);
    setLecturerName(lec.name);
    if (!departmentId) {
      setDepartmentId(lec.departmentId);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    const dept = departments.find((d) => d.id === departmentId);
    if (!dept) {
      showToast('error', 'Department required', 'Please select a department.');
      return;
    }
    if (!lecturerId) {
      showToast('error', 'Lecturer required', 'Please select or add a lecturer.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date,
        batchNumber: batchNumber.trim(),
        departmentId: dept.id,
        departmentName: dept.name,
        moduleName: moduleName.trim(),
        lecturerId,
        lecturerCode,
        lecturerName,
        status,
        rescheduledDate: status === 'Re-scheduled' ? rescheduledDate : '',
        rescheduledConducted: status === 'Re-scheduled' ? rescheduledConducted : false,
        remark: remark.trim(),
      };

      if (editingRecord) {
        await updateLectureCancellationRecord(
          userProfile,
          editingRecord.id,
          payload,
          batches,
          courseModules
        );
        showToast(
          'success',
          'Record updated',
          `Updated ${status} record for ${lecturerName} (${date}).`
        );
      } else {
        await createLectureCancellationRecord(userProfile, payload, batches, courseModules);
        showToast(
          'success',
          'Lecture cancellation saved',
          `Recorded ${status} for ${lecturerName} (${batchNumber.trim()}).`
        );
      }
      onClose();
    } catch (err) {
      showToast(
        'error',
        'Save failed',
        err instanceof Error ? err.message : 'Unable to save record.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <CalendarX2 className="h-5 w-5 text-[#0F2D52]" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingRecord ? 'Edit Lecture Cancellation' : 'Record Lecture Cancellation'}
              </h2>
              <p className="text-xs text-slate-500">
                Suggests batches, modules, departments & lecturers from database (new batches/modules save automatically)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {/* Date, Batch, Department */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Batch *
              </label>
              <SmartCatalogInput
                value={batchNumber}
                onChange={setBatchNumber}
                suggestions={batchSuggestions}
                placeholder="Type or select batch (e.g. CSD-104)..."
                ariaLabel="Batch"
                newItemHint="New batch — will save to database"
                maxLength={80}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Department *
              </label>
              <select
                required
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              >
                <option value="">Select department...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Module */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Module *
            </label>
            <SmartCatalogInput
              value={moduleName}
              onChange={setModuleName}
              suggestions={moduleSuggestions}
              placeholder="Type or select module from database..."
              ariaLabel="Module"
              newItemHint="New module — will save to database automatically"
              maxLength={150}
            />
          </div>

          {/* Lecturer */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Lecturer *
            </label>
            <SmartLecturerInput
              lecturers={lecturers}
              departments={departments}
              selectedLecturerId={lecturerId}
              onSelectLecturer={handleSelectLecturer}
            />
          </div>

          {/* Status Dropdown + Conditional Re-schedule fields */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CancellationStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              >
                <option value="Cancelled">Cancelled</option>
                <option value="Re-scheduled">Re-scheduled</option>
              </select>
            </div>

            {status === 'Re-scheduled' && (
              <div className="space-y-4 border-t border-slate-200 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Re-scheduled Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={rescheduledDate}
                      onChange={(e) => setRescheduledDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-[#0F2D52] focus:outline-none"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Conducted Status
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rescheduledConducted}
                      onClick={() => setRescheduledConducted((v) => !v)}
                      className={`w-full flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                        rescheduledConducted
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                          : 'border-amber-300 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <span>
                        {rescheduledConducted ? 'Conducted (Completed)' : 'Not Conducted Yet'}
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          rescheduledConducted ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            rescheduledConducted ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>

                {/* Live Rule Explanation Feedback */}
                {isCrossMonth ? (
                  <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                    <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Next / Different Month Reschedule ({reschedYm}):</strong> Since the rescheduled date is outside the original lecture month ({origYm}), this session will count toward <strong>{origYm}&rsquo;s cancellation count</strong>.
                    </span>
                  </div>
                ) : rescheduledConducted ? (
                  <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Conducted within Same Month ({origYm}):</strong> Counts as conducted/resolved and will <strong>not</strong> add to the cancellation count.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Pending / Not Conducted:</strong> Counts toward the cancellation count until marked Conducted within {origYm}.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Remark */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Remark
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Enter remark or reason for cancellation / reschedule..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0F2D52] px-5 py-2 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingRecord
                ? 'Update Record'
                : 'Save Cancellation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
