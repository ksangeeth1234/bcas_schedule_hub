import React, { useMemo, useState } from 'react';
import { Award, ChevronDown, ChevronUp, Edit2, Plus, Search, Trash2, UserCheck, X } from 'lucide-react';
import { useAuth } from '../core/auth/AuthContext';
import type { Department, FacultyType, Lecturer, StaffStatus } from '../core/types';
import {
  createLecturerRecord,
  deleteLecturerRecord,
  updateLecturerRecord,
} from '../modules/late-arrivals/lateArrivalService';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { useToast } from '../components/shared/ToastContext';

const ACADEMIC_HIERARCHY_NORMS = [
  { rank: 'Rank 1', role: 'Head of Department (HOD)', norm: '48.0 hrs/mo', scope: 'Department executive leadership, syllabus governance, and academic administration.' },
  { rank: 'Rank 2', role: 'Deputy HOD', norm: '48.0 hrs/mo', scope: 'Departmental vice-chair supporting operations, student affairs, and scheduling oversight.' },
  { rank: 'Rank 3', role: 'Professor / Chair', norm: '48.0 hrs/mo', scope: 'Senior professorial faculty overseeing advanced research and degree programmes.' },
  { rank: 'Rank 4', role: 'Senior Lecturer Cum Coordinator', norm: '64.0 hrs/mo', scope: 'Senior academic staff leading course/batch coordination alongside core lecturing.' },
  { rank: 'Rank 5', role: 'Lecturer Cum Coordinator', norm: '64.0 hrs/mo', scope: 'Full-time lecturer managing batch scheduling, module delivery, and student mentoring.' },
  { rank: 'Rank 6', role: 'Assistant Lecturer Cum Coordinator', norm: '64.0 hrs/mo', scope: 'Assistant lecturer with additional programme coordination assignments.' },
  { rank: 'Rank 7', role: 'Internal Lecturer', norm: '80.0 hrs/mo', scope: 'Permanent core teaching faculty dedicated full-time to module lecturing.' },
  { rank: 'Rank 8', role: 'Internal Assistant Lecturer', norm: '80.0 hrs/mo', scope: 'Permanent junior faculty supporting tutorials, practicals, and module tutoring.' },
  { rank: 'Rank 9', role: 'Visiting Lecturer (Faculty)', norm: 'Flexible / Module Contract', scope: 'External industry professionals contracted on a per-session or per-module basis.' },
];

interface LecturersPageProps {
  lecturers: Lecturer[];
  departments: Department[];
  loading: boolean;
}

export const LecturersPage: React.FC<LecturersPageProps> = ({
  lecturers,
  departments,
  loading,
}) => {
  const { userProfile, permissions } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showHierarchy, setShowHierarchy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Lecturer | null>(null);
  const [staffCode, setStaffCode] = useState('');
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designation, setDesignation] = useState('Lecturer');
  const [facultyType, setFacultyType] = useState<FacultyType>('Internal');
  const [normHours, setNormHours] = useState('80');
  const [status, setStatus] = useState<StaffStatus>('Active');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingLecturer, setDeletingLecturer] = useState<Lecturer | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lecturers.filter((l) => {
      if (deptFilter && l.departmentId !== deptFilter) return false;
      if (typeFilter && l.facultyType !== typeFilter) return false;
      if (q) {
        const hay = `${l.name} ${l.staffCode} ${l.departmentName} ${l.designation} ${l.email || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [lecturers, search, deptFilter, typeFilter]);

  const openAdd = () => {
    setEditing(null);
    setStaffCode('');
    setName('');
    setDepartmentId(departments[0]?.id || '');
    setDesignation('Lecturer');
    setFacultyType('Internal');
    setNormHours('80');
    setStatus('Active');
    setEmail('');
    setModalOpen(true);
  };

  const openEdit = (l: Lecturer) => {
    setEditing(l);
    setStaffCode(l.staffCode);
    setName(l.name);
    setDepartmentId(l.departmentId);
    setDesignation(l.designation);
    setFacultyType(l.facultyType);
    setNormHours(String(l.normHours));
    setStatus(l.status);
    setEmail(l.email || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    const dept = departments.find((d) => d.id === departmentId);
    if (!dept) {
      showToast('error', 'Department required', 'Please select a department.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateLecturerRecord(userProfile, editing.id, {
          name,
          departmentId: dept.id,
          departmentName: dept.name,
          designation,
          facultyType,
          normHours: Number(normHours) || 0,
          status,
          email,
        });
        showToast('success', 'Lecturer updated', `${name} has been updated.`);
      } else {
        await createLecturerRecord(
          userProfile,
          {
            staffCode,
            name,
            departmentId: dept.id,
            departmentName: dept.name,
            designation,
            facultyType,
            normHours: Number(normHours) || 80,
            email,
          },
          lecturers
        );
        showToast('success', 'Lecturer added', `${name} (${staffCode}) added to directory.`);
      }
      setModalOpen(false);
    } catch (err) {
      showToast(
        'error',
        'Save failed',
        err instanceof Error ? err.message : 'Unable to save lecturer.'
      );
    } finally {
      setSaving(false);
    }
  };

  const canEditExisting = permissions.isAdmin || permissions.canDeleteRecords;

  const handleConfirmDelete = async () => {
    if (!userProfile || !deletingLecturer) return;
    setDeletingBusy(true);
    try {
      await deleteLecturerRecord(userProfile, deletingLecturer);
      showToast('success', 'Lecturer deleted', `${deletingLecturer.name} removed from directory.`);
      setDeletingLecturer(null);
    } catch (err) {
      showToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unable to delete lecturer.'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Master Lecturer Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {lecturers.length} registered academic staff members across BCAS City Campus
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHierarchy((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Award className="h-3.5 w-3.5 text-[#0F2D52]" />
            Norm Hours & Hierarchy
            {showHierarchy ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {permissions.canEditRecords && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Lecturer
            </button>
          )}
        </div>
      </div>

      {showHierarchy && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h2 className="font-display text-xs font-bold text-[#0F2D52]">
              Institutional Academic Hierarchy & Monthly Norm Hours
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Level</th>
                  <th className="py-2.5 px-4">Role / Designation</th>
                  <th className="py-2.5 px-4">Standard Norm Hours</th>
                  <th className="py-2.5 px-4">Operational Responsibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ACADEMIC_HIERARCHY_NORMS.map((item) => (
                  <tr key={item.rank} className="hover:bg-slate-50/60">
                    <td className="py-2 px-4 font-mono-tabular font-semibold text-[#0F2D52] whitespace-nowrap">
                      {item.rank}
                    </td>
                    <td className="py-2 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {item.role}
                    </td>
                    <td className="py-2 px-4 font-mono-tabular text-slate-700 whitespace-nowrap">
                      {item.norm}
                    </td>
                    <td className="py-2 px-4 text-slate-600">{item.scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, staff code, email..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">All Faculty Types</option>
          <option value="Internal">Internal Faculty</option>
          <option value="Visiting">Visiting Faculty</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Staff Code</th>
                <th className="py-3 px-4">Lecturer Name</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Norm Hours</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Status</th>
                {canEditExisting && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Loading master lecturers...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No lecturers match your search.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#0F2D52]">
                      {l.staffCode}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{l.name}</td>
                    <td className="py-2.5 px-4 text-slate-700">{l.departmentName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{l.designation}</td>
                    <td className="py-2.5 px-4 text-slate-700">{l.facultyType}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular">
                      {l.normHours.toFixed(1)} hrs/mo
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">{l.email || '—'}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={
                          l.status === 'Active'
                            ? 'text-emerald-700 font-semibold'
                            : 'text-slate-400 font-semibold'
                        }
                      >
                        {l.status}
                      </span>
                    </td>
                    {canEditExisting && (
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(l)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F2D52]"
                            aria-label={`Edit ${l.name}`}
                            title="Edit lecturer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          {permissions.isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeletingLecturer(l)}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${l.name}`}
                              title="Delete lecturer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[#0F2D52]" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editing ? `Edit Lecturer (${editing.staffCode})` : 'Register New Lecturer'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Staff Code *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editing}
                    value={staffCode}
                    onChange={(e) => setStaffCode(e.target.value.toUpperCase())}
                    placeholder="LEC0150"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Dr. / Mr. / Ms."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department *
                </label>
                <select
                  required
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Faculty Type *
                  </label>
                  <select
                    value={facultyType}
                    onChange={(e) => setFacultyType(e.target.value as FacultyType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Internal">Internal</option>
                    <option value="Visiting">Visiting</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Norm Hours
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={250}
                    value={normHours}
                    onChange={(e) => setNormHours(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StaffStatus)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0F2D52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163d6e] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Update Lecturer' : 'Add Lecturer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={!!deletingLecturer}
        title="Delete Lecturer"
        description={
          deletingLecturer
            ? `Remove ${deletingLecturer.name} (${deletingLecturer.staffCode}) from the Master Lecturer Directory? Existing historical late-arrival records remain readable.`
            : ''
        }
        confirmLabel="Delete Lecturer"
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingLecturer(null)}
      />
    </div>
  );
};
