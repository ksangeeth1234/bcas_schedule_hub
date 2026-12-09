import React, { useMemo, useState } from 'react';
import { Building2, Edit2, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../core/auth/AuthContext';
import type { Department, Lecturer } from '../core/types';
import {
  createDepartmentRecord,
  deleteDepartmentRecord,
  updateDepartmentRecord,
} from '../modules/late-arrivals/lateArrivalService';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { useToast } from '../components/shared/ToastContext';

interface DepartmentsPageProps {
  departments: Department[];
  lecturers: Lecturer[];
  loading: boolean;
}

export const DepartmentsPage: React.FC<DepartmentsPageProps> = ({
  departments,
  lecturers,
  loading,
}) => {
  const { userProfile, permissions } = useAuth();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [shortName, setShortName] = useState('');
  const [hodName, setHodName] = useState('');
  const [deputyHodNames, setDeputyHodNames] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingDepartment, setDeletingDepartment] = useState<Department | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const staffCountsByDept = useMemo(() => {
    const map = new Map<
      string,
      { total: number; internal: number; visiting: number; normHours: number }
    >();
    for (const l of lecturers) {
      const cur = map.get(l.departmentId) || {
        total: 0,
        internal: 0,
        visiting: 0,
        normHours: 0,
      };
      cur.total += 1;
      if (l.facultyType === 'Internal') cur.internal += 1;
      else cur.visiting += 1;
      cur.normHours += Number(l.normHours) || 0;
      map.set(l.departmentId, cur);
    }
    return map;
  }, [lecturers]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setShortName('');
    setHodName('');
    setDeputyHodNames('');
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setName(d.name);
    setCode(d.code);
    setShortName(d.shortName);
    setHodName(d.hodName || '');
    setDeputyHodNames(d.deputyHodNames || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    setSaving(true);
    try {
      if (editing) {
        await updateDepartmentRecord(userProfile, editing.id, {
          name,
          code,
          shortName: shortName || name,
          hodName,
          deputyHodNames,
        });
        showToast('success', 'Department updated', `${name} updated.`);
      } else {
        await createDepartmentRecord(
          userProfile,
          { name, code, shortName, hodName, deputyHodNames },
          departments
        );
        showToast('success', 'Department created', `${name} added to master directory.`);
      }
      setModalOpen(false);
    } catch (err) {
      showToast(
        'error',
        'Save failed',
        err instanceof Error ? err.message : 'Unable to save department.'
      );
    } finally {
      setSaving(false);
    }
  };

  const canManageDepts = permissions.isAdmin || permissions.canDeleteRecords;

  const handleConfirmDelete = async () => {
    if (!userProfile || !deletingDepartment) return;
    const assignedCount = staffCountsByDept.get(deletingDepartment.id)?.total || 0;
    if (assignedCount > 0) {
      showToast(
        'warning',
        'Department has active staff',
        `Reassign or remove the ${assignedCount} lecturer(s) in ${deletingDepartment.name} before deleting it.`
      );
      setDeletingDepartment(null);
      return;
    }
    setDeletingBusy(true);
    try {
      await deleteDepartmentRecord(userProfile, deletingDepartment);
      showToast('success', 'Department deleted', `${deletingDepartment.name} removed.`);
      setDeletingDepartment(null);
    } catch (err) {
      showToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unable to delete department.'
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
            Academic Departments
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            BCAS City Campus departmental leadership and faculty distribution
          </p>
        </div>

        {permissions.canEditRecords && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Department
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Department Name</th>
                <th className="py-3 px-4">Head of Department (HOD)</th>
                <th className="py-3 px-4">Deputy HOD</th>
                <th className="py-3 px-4 text-right">Total Staff</th>
                <th className="py-3 px-4 text-right">Internal</th>
                <th className="py-3 px-4 text-right">Visiting</th>
                <th className="py-3 px-4 text-right">Monthly Norm</th>
                {canManageDepts && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Loading departments...
                  </td>
                </tr>
              ) : (
                departments.map((d) => {
                  const counts = staffCountsByDept.get(d.id) || {
                    total: 0,
                    internal: 0,
                    visiting: 0,
                    normHours: 0,
                  };
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-[#0F2D52]">
                        {d.code}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{d.name}</td>
                      <td className="py-3 px-4 text-slate-700">
                        {d.hodName ? `${d.hodName}${d.hodCode ? ` (${d.hodCode})` : ''}` : 'Acting / Unassigned'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {d.deputyHodNames || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                        {counts.total}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular">
                        {counts.internal}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular">
                        {counts.visiting}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                        {counts.normHours.toFixed(1)} hrs
                      </td>
                      {canManageDepts && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(d)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F2D52]"
                              aria-label={`Edit ${d.name}`}
                              title="Edit department"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            {permissions.isAdmin && (
                              <button
                                type="button"
                                onClick={() => setDeletingDepartment(d)}
                                className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                aria-label={`Delete ${d.name}`}
                                title="Delete department"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#0F2D52]" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editing ? 'Edit Department' : 'Add Department'}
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Name
                  </label>
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Head of Department (HOD)
                </label>
                <input
                  type="text"
                  value={hodName}
                  onChange={(e) => setHodName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deputy HOD(s)
                </label>
                <input
                  type="text"
                  value={deputyHodNames}
                  onChange={(e) => setDeputyHodNames(e.target.value)}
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
                  {saving ? 'Saving...' : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={!!deletingDepartment}
        title="Delete Academic Department"
        description={
          deletingDepartment
            ? `Permanently delete ${deletingDepartment.name} (${deletingDepartment.code}) from BCAS ScheduleHub?`
            : ''
        }
        confirmLabel="Delete Department"
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingDepartment(null)}
      />
    </div>
  );
};
