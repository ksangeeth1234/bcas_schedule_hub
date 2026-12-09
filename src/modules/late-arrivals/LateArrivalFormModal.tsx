import React, { useMemo, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type { Department, LateArrivalRecord, Lecturer } from '../../core/types';
import { useToast } from '../../components/shared/ToastContext';
import {
  createLateArrivalRecord,
  updateLateArrivalRecord,
} from './lateArrivalService';
import { SmartLecturerInput } from './SmartLecturerInput';
import {
  getColomboTodayDate,
  validateScheduleTimes,
} from './timeUtils';

interface LateArrivalFormModalProps {
  open: boolean;
  editingRecord: LateArrivalRecord | null;
  lecturers: Lecturer[];
  departments: Department[];
  existingRecords: LateArrivalRecord[];
  onClose: () => void;
}

export const LateArrivalFormModal: React.FC<LateArrivalFormModalProps> = ({
  open,
  editingRecord,
  lecturers,
  departments,
  existingRecords,
  onClose,
}) => {
  const { userProfile } = useAuth();
  const { showToast } = useToast();

  const [date, setDate] = useState(editingRecord?.date || getColomboTodayDate());
  const [scheduledStartTime, setScheduledStartTime] = useState(
    editingRecord?.scheduledStartTime || '08:15'
  );
  const [scheduledEndTime, setScheduledEndTime] = useState(
    editingRecord?.scheduledEndTime || '10:15'
  );
  const [actualStartTime, setActualStartTime] = useState(
    editingRecord?.actualStartTime || '08:25'
  );
  const [lecturerId, setLecturerId] = useState(editingRecord?.lecturerId || '');
  const [lecturerCode, setLecturerCode] = useState(editingRecord?.lecturerCode || '');
  const [lecturerName, setLecturerName] = useState(editingRecord?.lecturerName || '');
  const [departmentId, setDepartmentId] = useState(editingRecord?.departmentId || '');
  const [batchNumber, setBatchNumber] = useState(editingRecord?.batchNumber || '');
  const [reason, setReason] = useState(editingRecord?.reason || '');
  const [submitting, setSubmitting] = useState(false);

  const timeCheck = useMemo(
    () =>
      validateScheduleTimes(
        date,
        scheduledStartTime,
        scheduledEndTime,
        actualStartTime
      ),
    [date, scheduledStartTime, scheduledEndTime, actualStartTime]
  );

  if (!open) return null;

  const handleSelectLecturer = (lec: Lecturer) => {
    setLecturerId(lec.id);
    setLecturerCode(lec.staffCode);
    setLecturerName(lec.name);
    setDepartmentId(lec.departmentId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    if (!lecturerId) {
      showToast('error', 'Lecturer required', 'Please select or add a lecturer.');
      return;
    }

    const dept = departments.find((d) => d.id === departmentId);
    if (!dept) {
      showToast('error', 'Department required', 'Please select a valid department.');
      return;
    }

    if (!timeCheck.valid) {
      showToast('error', 'Invalid time range', timeCheck.error);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date,
        scheduledStartTime,
        scheduledEndTime,
        actualStartTime,
        lecturerId,
        lecturerCode,
        lecturerName,
        departmentId: dept.id,
        departmentName: dept.name,
        batchNumber: batchNumber.trim(),
        reason: reason.trim(),
      };

      if (editingRecord) {
        await updateLateArrivalRecord(userProfile, editingRecord.id, payload, existingRecords);
        showToast(
          'success',
          'Record updated',
          `${lecturerName} (${date}) updated with ${timeCheck.lateMinutes} late minutes.`
        );
      } else {
        await createLateArrivalRecord(userProfile, payload, existingRecords);
        showToast(
          'success',
          'Late arrival recorded',
          `${lecturerName} (${date}) saved with ${timeCheck.lateMinutes} late minutes.`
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
            <Clock className="h-5 w-5 text-[#0F2D52]" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingRecord ? 'Edit Late Arrival Record' : 'Record Lecturer Late Arrival'}
              </h2>
              <p className="text-xs text-slate-500">
                All time calculations follow Asia/Colombo campus timezone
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
          {/* 1. Lecturer Smart Search & Quick Add */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Lecturer Name *
            </label>
            <SmartLecturerInput
              lecturers={lecturers}
              departments={departments}
              selectedLecturerId={lecturerId}
              onSelectLecturer={handleSelectLecturer}
            />
          </div>

          {/* 2. Department & Batch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Batch Number *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g. CSD-104 / HND-BM-22"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              />
            </div>
          </div>

          {/* 3. Date & Schedule Times */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
                Scheduled Start *
              </label>
              <input
                type="time"
                required
                value={scheduledStartTime}
                onChange={(e) => setScheduledStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Scheduled End *
              </label>
              <input
                type="time"
                required
                value={scheduledEndTime}
                onChange={(e) => setScheduledEndTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Actual Started *
              </label>
              <input
                type="time"
                required
                value={actualStartTime}
                onChange={(e) => setActualStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono-tabular text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              />
            </div>
          </div>

          {/* 4. Automatic Late Minutes Readout */}
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
              !timeCheck.valid
                ? 'border-red-200 bg-red-50 text-red-800'
                : timeCheck.lateMinutes === 0
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <div>
              <p className="text-xs font-semibold">Late Minutes (Auto-Calculated)</p>
              <p className="text-[11px] opacity-80">
                {!timeCheck.valid
                  ? timeCheck.error
                  : timeCheck.lateMinutes === 0
                  ? 'Started on time or earlier — late minutes recorded as 0'
                  : 'Actual Started Time − Scheduled Start Time'}
              </p>
            </div>
            <div className="text-right font-mono-tabular">
              <span className="text-2xl font-bold">{timeCheck.lateMinutes}</span>
              <span className="ml-1 text-xs font-medium">min</span>
            </div>
          </div>

          {/* 5. Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Reason for Late Arrival *
            </label>
            <textarea
              required
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason (e.g., Traffic congestion on Galle Road, technical setup delay, on-time)..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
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
              disabled={submitting || !timeCheck.valid}
              className="rounded-lg bg-[#0F2D52] px-5 py-2 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingRecord
                ? 'Update Record'
                : 'Save Late Arrival'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
