import React, { useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type { Department, LectureExchangeRecord, Lecturer } from '../../core/types';
import { useToast } from '../../components/shared/ToastContext';
import { SmartLecturerInput } from '../late-arrivals/SmartLecturerInput';
import { getColomboTodayDate } from '../late-arrivals/timeUtils';
import {
  createLectureExchangeRecord,
  updateLectureExchangeRecord,
} from './lectureExchangeService';

interface LectureExchangeFormModalProps {
  open: boolean;
  editingRecord: LectureExchangeRecord | null;
  lecturers: Lecturer[];
  departments: Department[];
  onClose: () => void;
}

export const LectureExchangeFormModal: React.FC<LectureExchangeFormModalProps> = ({
  open,
  editingRecord,
  lecturers,
  departments,
  onClose,
}) => {
  const { userProfile } = useAuth();
  const { showToast } = useToast();

  const [date, setDate] = useState(editingRecord?.date || getColomboTodayDate());
  const [program, setProgram] = useState(editingRecord?.program || '');
  const [departmentId, setDepartmentId] = useState(editingRecord?.departmentId || '');
  const [originalModule, setOriginalModule] = useState(editingRecord?.originalModule || '');
  const [originalLecturerId, setOriginalLecturerId] = useState(
    editingRecord?.originalLecturerId || ''
  );
  const [originalLecturerCode, setOriginalLecturerCode] = useState(
    editingRecord?.originalLecturerCode || ''
  );
  const [originalLecturerName, setOriginalLecturerName] = useState(
    editingRecord?.originalLecturerName || ''
  );
  const [conductedModule, setConductedModule] = useState(editingRecord?.conductedModule || '');
  const [actingLecturerId, setActingLecturerId] = useState(editingRecord?.actingLecturerId || '');
  const [actingLecturerCode, setActingLecturerCode] = useState(
    editingRecord?.actingLecturerCode || ''
  );
  const [actingLecturerName, setActingLecturerName] = useState(
    editingRecord?.actingLecturerName || ''
  );
  const [remark, setRemark] = useState(editingRecord?.remark || '');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSelectOriginalLecturer = (lec: Lecturer) => {
    setOriginalLecturerId(lec.id);
    setOriginalLecturerCode(lec.staffCode);
    setOriginalLecturerName(lec.name);
    if (!departmentId) {
      setDepartmentId(lec.departmentId);
    }
  };

  const handleSelectActingLecturer = (lec: Lecturer) => {
    setActingLecturerId(lec.id);
    setActingLecturerCode(lec.staffCode);
    setActingLecturerName(lec.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    const dept = departments.find((d) => d.id === departmentId);
    if (!dept) {
      showToast('error', 'Department required', 'Please select a department from the list.');
      return;
    }
    if (!originalLecturerId) {
      showToast('error', 'Original Lecturer required', 'Please select the original lecturer.');
      return;
    }
    if (!actingLecturerId) {
      showToast(
        'error',
        'Acting Lecturer required',
        'Please select the acting lecturer (instead of assigned).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date,
        program: program.trim(),
        departmentId: dept.id,
        departmentName: dept.name,
        originalModule: originalModule.trim(),
        originalLecturerId,
        originalLecturerCode,
        originalLecturerName,
        conductedModule: conductedModule.trim(),
        actingLecturerId,
        actingLecturerCode,
        actingLecturerName,
        remark: remark.trim(),
      };

      if (editingRecord) {
        await updateLectureExchangeRecord(userProfile, editingRecord.id, payload);
        showToast(
          'success',
          'Exchange updated',
          `Updated mutual exchange on ${date} (${originalLecturerName} → ${actingLecturerName}).`
        );
      } else {
        await createLectureExchangeRecord(userProfile, payload);
        showToast(
          'success',
          'Mutual exchange recorded',
          `Saved exchange on ${date} (${originalLecturerName} → ${actingLecturerName}).`
        );
      }
      onClose();
    } catch (err) {
      showToast(
        'error',
        'Save failed',
        err instanceof Error ? err.message : 'Unable to save mutual exchange record.'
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
            <ArrowLeftRight className="h-5 w-5 text-[#0F2D52]" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingRecord ? 'Edit Mutual Lecture Exchange' : 'Record Mutual Lecture Exchange'}
              </h2>
              <p className="text-xs text-slate-500">
                Select departments and lecturers directly from the BCAS campus directory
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
          {/* Date, Program & Department */}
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
                Program *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                placeholder="e.g. HND in Computing / BSc SE"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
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

          {/* Original Session Details */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Original Scheduled Session
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Original Module *
              </label>
              <input
                type="text"
                required
                maxLength={150}
                value={originalModule}
                onChange={(e) => setOriginalModule(e.target.value)}
                placeholder="e.g. Data Structures & Algorithms"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Original Lecturer *
              </label>
              <SmartLecturerInput
                lecturers={lecturers}
                departments={departments}
                selectedLecturerId={originalLecturerId}
                onSelectLecturer={handleSelectOriginalLecturer}
                placeholder="Search original lecturer by name or staff code..."
                ariaLabel="Original Lecturer"
              />
            </div>
          </div>

          {/* Conducted / Acting Session Details */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/30 p-4 space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0F2D52]">
              Conducted Session Coverage
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Conducted Module *
              </label>
              <input
                type="text"
                required
                maxLength={150}
                value={conductedModule}
                onChange={(e) => setConductedModule(e.target.value)}
                placeholder="e.g. Database Design & Development"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Acting Lecturer (Instead of Assigned) *
              </label>
              <SmartLecturerInput
                lecturers={lecturers}
                departments={departments}
                selectedLecturerId={actingLecturerId}
                onSelectLecturer={handleSelectActingLecturer}
                placeholder="Search acting lecturer by name or staff code..."
                ariaLabel="Acting Lecturer (Instead of Assigned)"
              />
            </div>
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
              placeholder="Optional note (e.g., Mutual swap approved by HOD, payback session scheduled next week)..."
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
                ? 'Update Exchange'
                : 'Save Mutual Exchange'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
