import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, Plus, Search, UserPlus, X } from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type { Department, FacultyType, Lecturer } from '../../core/types';
import { useToast } from '../../components/shared/ToastContext';
import { createDepartmentRecord, createLecturerRecord } from './lateArrivalService';

interface SmartLecturerInputProps {
  lecturers: Lecturer[];
  departments: Department[];
  selectedLecturerId: string;
  onSelectLecturer: (lecturer: Lecturer) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export const SmartLecturerInput: React.FC<SmartLecturerInputProps> = ({
  lecturers,
  departments,
  selectedLecturerId,
  onSelectLecturer,
  placeholder = 'Type lecturer name or staff code (e.g. Mr. Anis or LEC0006)...',
  ariaLabel = 'Lecturer Name',
}) => {
  const { userProfile } = useAuth();
  const { showToast } = useToast();

  const selectedLecturer = useMemo(
    () => lecturers.find((l) => l.id === selectedLecturerId) || null,
    [lecturers, selectedLecturerId]
  );

  const [query, setQuery] = useState(selectedLecturer ? selectedLecturer.name : '');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);

  // Quick-add lecturer fields
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newDeptId, setNewDeptId] = useState(departments[0]?.id || '');
  const [newDesignation, setNewDesignation] = useState('Lecturer');
  const [newFacultyType, setNewFacultyType] = useState<FacultyType>('Visiting');
  const [newEmail, setNewEmail] = useState('');
  const [savingLecturer, setSavingLecturer] = useState(false);

  // Quick-add department inline
  const [showNewDept, setShowNewDept] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [savingDept, setSavingDept] = useState(false);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeLecturers = lecturers.filter((l) => l.status === 'Active');
    if (!q) return activeLecturers.slice(0, 8);
    return activeLecturers
      .filter(
        (l) =>
          l.name.toLowerCase().includes(q) ||
          l.staffCode.toLowerCase().includes(q) ||
          l.departmentName.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [lecturers, query]);

  const notFoundInList =
    query.trim().length >= 2 &&
    suggestions.length === 0 &&
    (!selectedLecturer || selectedLecturer.name.toLowerCase() !== query.trim().toLowerCase());

  const suggestNextCode = () => {
    let maxNum = 150;
    for (const l of lecturers) {
      const m = /^LEC(\d+)$/i.exec(l.staffCode);
      if (m) {
        const val = Number(m[1]);
        if (val >= maxNum) maxNum = val + 1;
      }
    }
    return `LEC${String(maxNum).padStart(4, '0')}`;
  };

  const openQuickAddForm = () => {
    setNewName(query.trim());
    setNewCode(suggestNextCode());
    if (!newDeptId && departments.length > 0) {
      setNewDeptId(departments[0].id);
    }
    setShowQuickAdd(true);
    setDropdownOpen(false);
  };

  const handleQuickCreateDepartment = async () => {
    if (!userProfile) return;
    setSavingDept(true);
    try {
      const created = await createDepartmentRecord(
        userProfile,
        {
          name: deptName,
          code: deptCode || deptName.slice(0, 6),
        },
        departments
      );
      setNewDeptId(created.id);
      setDeptName('');
      setDeptCode('');
      setShowNewDept(false);
      showToast('success', 'Department added', `${created.name} is now available.`);
    } catch (err) {
      showToast(
        'error',
        'Could not add department',
        err instanceof Error ? err.message : 'Validation failed'
      );
    } finally {
      setSavingDept(false);
    }
  };

  const handleQuickCreateLecturer = async () => {
    if (!userProfile) return;
    const dept = departments.find((d) => d.id === newDeptId);
    if (!dept) {
      showToast('error', 'Department required', 'Please select or create a department.');
      return;
    }

    setSavingLecturer(true);
    try {
      const created = await createLecturerRecord(
        userProfile,
        {
          staffCode: newCode,
          name: newName,
          departmentId: dept.id,
          departmentName: dept.name,
          designation: newDesignation,
          facultyType: newFacultyType,
          normHours: newFacultyType === 'Internal' ? 80 : 80,
          email: newEmail,
        },
        lecturers
      );

      onSelectLecturer(created);
      setQuery(created.name);
      setShowQuickAdd(false);
      setDropdownOpen(false);
      showToast(
        'success',
        'Lecturer registered & selected',
        `${created.name} (${created.staffCode}) saved to master directory.`
      );
    } catch (err) {
      showToast(
        'error',
        'Could not add lecturer',
        err instanceof Error ? err.message : 'Validation error'
      );
    } finally {
      setSavingLecturer(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setDropdownOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setDropdownOpen(true);
          }}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2D52] focus:outline-none focus:ring-2 focus:ring-[#0F2D52]/15"
          aria-label={ariaLabel}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDropdownOpen(true);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
            aria-label="Clear lecturer search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {dropdownOpen && suggestions.length > 0 && (
          <div className="absolute z-30 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
            {suggestions.map((lec) => {
              const isSelected = lec.id === selectedLecturerId;
              return (
                <button
                  key={lec.id}
                  type="button"
                  onClick={() => {
                    onSelectLecturer(lec);
                    setQuery(lec.name);
                    setDropdownOpen(false);
                    setShowQuickAdd(false);
                  }}
                  className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors ${
                    isSelected ? 'bg-slate-100 text-[#0F2D52]' : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{lec.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      <span className="font-mono-tabular">{lec.staffCode}</span> · {lec.departmentName} · {lec.designation}
                    </p>
                  </div>
                  {isSelected && <Check className="h-4 w-4 text-emerald-600 shrink-0 ml-2" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected lecturer confirmation summary */}
      {selectedLecturer && !showQuickAdd && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
          <span>
            Selected: <strong>{selectedLecturer.name}</strong> ({selectedLecturer.staffCode}) ·{' '}
            {selectedLecturer.departmentName} · {selectedLecturer.facultyType}
          </span>
        </div>
      )}

      {/* Animated notification when lecturer is not found */}
      {notFoundInList && !showQuickAdd && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 transition-all duration-200 animate-[fadeIn_180ms_ease-out]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="font-medium">Lecturer not found in the existing list.</span>
          </div>
          <button
            type="button"
            onClick={openQuickAddForm}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2D52] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add New Lecturer
          </button>
        </div>
      )}

      {/* Inline Quick Add Lecturer Drawer */}
      {showQuickAdd && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 transition-all duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#0F2D52]" />
              <h4 className="text-xs font-bold text-slate-900">
                Quick Register New Lecturer (Saved to Master Directory)
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickAdd(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Lecturer Full Name *
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F2D52] focus:outline-none"
                placeholder="e.g. Mr. Kasun Perera"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Staff Code *
              </label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular text-slate-900 focus:border-[#0F2D52] focus:outline-none"
                placeholder="e.g. LEC0150"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Department *
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewDept((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  {showNewDept ? 'Cancel New Department' : 'New Department'}
                </button>
              </div>
              {showNewDept ? (
                <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-2.5">
                  <input
                    type="text"
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                    placeholder="Department Name"
                    className="flex-1 min-w-[140px] rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                    placeholder="Code (e.g. ENG)"
                    className="w-28 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular"
                  />
                  <button
                    type="button"
                    disabled={savingDept}
                    onClick={() => void handleQuickCreateDepartment()}
                    className="rounded bg-[#0F2D52] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163d6e] disabled:opacity-50"
                  >
                    {savingDept ? 'Adding...' : 'Save Dept'}
                  </button>
                </div>
              ) : (
                <select
                  value={newDeptId}
                  onChange={(e) => setNewDeptId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F2D52] focus:outline-none"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Designation
              </label>
              <input
                type="text"
                value={newDesignation}
                onChange={(e) => setNewDesignation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Faculty Type
              </label>
              <select
                value={newFacultyType}
                onChange={(e) => setNewFacultyType(e.target.value as FacultyType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="Visiting">Visiting</option>
                <option value="Internal">Internal</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="lecturer@bcas.lk"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowQuickAdd(false)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingLecturer}
              onClick={() => void handleQuickCreateLecturer()}
              className="rounded-lg bg-[#0F2D52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#163d6e] disabled:opacity-50"
            >
              {savingLecturer ? 'Saving Lecturer...' : 'Save & Select Lecturer'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
