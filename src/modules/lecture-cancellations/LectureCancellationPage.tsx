import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarX2,
  Edit2,
  Filter,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type {
  AppPageId,
  BatchCatalogRecord,
  CourseModuleCatalogRecord,
  Department,
  LectureCancellationRecord,
  Lecturer,
} from '../../core/types';
import { ConfirmDialog } from '../../components/shared/ConfirmDialog';
import { useToast } from '../../components/shared/ToastContext';
import { formatDateDisplay } from '../late-arrivals/timeUtils';
import { classifyCancellationRecord } from './cancellationAnalytics';
import {
  bulkDeleteLectureCancellationRecords,
  deleteLectureCancellationRecord,
} from './cancellationService';
import { LectureCancellationFormModal } from './LectureCancellationFormModal';

interface LectureCancellationPageProps {
  records: LectureCancellationRecord[];
  lecturers: Lecturer[];
  departments: Department[];
  batches: BatchCatalogRecord[];
  courseModules: CourseModuleCatalogRecord[];
  extraBatchNames: string[];
  extraModuleNames: string[];
  loading: boolean;
  onNavigate: (page: AppPageId) => void;
}

const PAGE_SIZE = 15;

export const LectureCancellationPage: React.FC<LectureCancellationPageProps> = ({
  records,
  lecturers,
  departments,
  batches,
  courseModules,
  extraBatchNames,
  extraModuleNames,
  loading,
  onNavigate,
}) => {
  const { userProfile, permissions } = useAuth();
  const { showToast } = useToast();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modal & Delete states
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<LectureCancellationRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<LectureCancellationRecord | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      if (departmentFilter && r.departmentId !== departmentFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.batchNumber} ${r.departmentName} ${r.moduleName} ${r.lecturerName} ${r.lecturerCode} ${r.remark}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, fromDate, toDate, departmentFilter, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    let effectiveCancelled = 0;
    let conductedSameMonth = 0;
    let nextMonthSpillover = 0;
    for (const r of filteredRecords) {
      const cls = classifyCancellationRecord(r);
      if (cls.countsAsCancelled) effectiveCancelled += 1;
      if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
        conductedSameMonth += 1;
      }
      if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
        nextMonthSpillover += 1;
      }
    }
    return {
      total: filteredRecords.length,
      effectiveCancelled,
      conductedSameMonth,
      nextMonthSpillover,
    };
  }, [filteredRecords]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRecords = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, currentPage]);

  const selectedRecords = useMemo(
    () => records.filter((r) => selectedIds.has(r.id)),
    [records, selectedIds]
  );

  const allPageSelected =
    pageRecords.length > 0 && pageRecords.every((r) => selectedIds.has(r.id));

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const r of pageRecords) next.delete(r.id);
      } else {
        for (const r of pageRecords) next.add(r.id);
      }
      return next;
    });
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setFromDate('');
    setToDate('');
    setDepartmentFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!userProfile || !deletingRecord) return;
    setDeletingBusy(true);
    try {
      await deleteLectureCancellationRecord(userProfile, deletingRecord);
      showToast(
        'success',
        'Record deleted',
        `Removed cancellation entry for ${deletingRecord.lecturerName} (${deletingRecord.date}).`
      );
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deletingRecord.id);
        return next;
      });
      setDeletingRecord(null);
    } catch (err) {
      showToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unable to delete record.'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (!userProfile || selectedRecords.length === 0) return;
    setDeletingBusy(true);
    try {
      const count = await bulkDeleteLectureCancellationRecords(userProfile, selectedRecords);
      showToast(
        'success',
        'Records deleted',
        `Removed ${count} selected lecture cancellation record(s).`
      );
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
    } catch (err) {
      showToast(
        'error',
        'Bulk delete failed',
        err instanceof Error ? err.message : 'Unable to delete selected records.'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Lecture Cancellation & Rescheduling
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Log cancelled and re-scheduled lectures with batch & module database suggestions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {permissions.isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <BarChart3 className="h-4 w-4 text-[#0F2D52]" />
              Admin Cancellation Reports
            </button>
          )}
          {permissions.canEditRecords && (
            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Record Cancellation
            </button>
          )}
        </div>
      </div>

      {/* Live Status Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Logged Entries</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
            {summary.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Effective Cancel Count</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-red-700">
            {summary.effectiveCancelled}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Conducted (Same Month)</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-emerald-700">
            {summary.conductedSameMonth}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Next-Month Reschedules</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-amber-700">
            {summary.nextMonthSpillover}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <span>Search & Filter Records</span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search batch, module, lecturer, or remark..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
            />
          </div>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-label="From date"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-label="To date"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900"
          />

          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">All Statuses</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Re-scheduled">Re-scheduled</option>
          </select>
        </div>
      </div>

      {/* Bulk Delete Bar */}
      {permissions.canDeleteLateArrivals && selectedRecords.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <span className="font-semibold">
            {selectedRecords.length} line{selectedRecords.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Clear Selection
            </button>
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white hover:bg-red-700 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Selected ({selectedRecords.length})
            </button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                {permissions.canDeleteLateArrivals && (
                  <th className="py-3 pl-3 pr-2 w-8">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAllOnPage}
                      aria-label="Select all records on this page"
                      className="rounded border-slate-300 text-[#0F2D52]"
                    />
                  </th>
                )}
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Batch</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Module</th>
                <th className="py-3 px-3">Lecturer</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Re-scheduled Date</th>
                <th className="py-3 px-3">Conducted</th>
                <th className="py-3 px-3">Remark</th>
                {(permissions.canEditRecords || permissions.canDeleteLateArrivals) && (
                  <th className="py-3 px-3 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td
                      colSpan={permissions.canDeleteLateArrivals ? 11 : 10}
                      className="py-4 px-4"
                    >
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : pageRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={permissions.canDeleteLateArrivals ? 11 : 10}
                    className="py-14 px-6 text-center"
                  >
                    <CalendarX2 className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-800">
                      No lecture cancellation records found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {records.length === 0
                        ? 'Log cancelled or re-scheduled lectures to begin tracking.'
                        : 'Try clearing or adjusting your search filters.'}
                    </p>
                  </td>
                </tr>
              ) : (
                pageRecords.map((rec) => {
                  const cls = classifyCancellationRecord(rec);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                      {permissions.canDeleteLateArrivals && (
                        <td className="py-3 pl-3 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(rec.id)}
                            onChange={() => toggleSelectRow(rec.id)}
                            aria-label={`Select record for ${rec.lecturerName} on ${rec.date}`}
                            className="rounded border-slate-300 text-[#0F2D52]"
                          />
                        </td>
                      )}
                      <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-slate-700">
                        {formatDateDisplay(rec.date)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono-tabular font-semibold text-slate-900">
                        {rec.batchNumber}
                      </td>
                      <td
                        className="py-3 px-3 text-slate-700 max-w-[150px] truncate"
                        title={rec.departmentName}
                      >
                        {rec.departmentName}
                      </td>
                      <td
                        className="py-3 px-3 text-slate-800 max-w-[160px] truncate"
                        title={rec.moduleName}
                      >
                        {rec.moduleName}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 whitespace-nowrap">
                          {rec.lecturerName}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-slate-500">
                          {rec.lecturerCode}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold ${
                            rec.status === 'Cancelled'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : cls.countsAsCancelled
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-slate-700">
                        {rec.status === 'Re-scheduled' && rec.rescheduledDate
                          ? formatDateDisplay(rec.rescheduledDate)
                          : '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {rec.status === 'Re-scheduled' ? (
                          <span
                            className={`font-semibold ${
                              rec.rescheduledConducted
                                ? cls.isNextMonthReschedule
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                                : 'text-red-700'
                            }`}
                          >
                            {rec.rescheduledConducted
                              ? cls.isNextMonthReschedule
                                ? 'Yes (Next Month)'
                                : 'Yes'
                              : 'No'}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td
                        className="py-3 px-3 text-slate-600 max-w-[160px] truncate"
                        title={rec.remark}
                      >
                        {rec.remark || '—'}
                      </td>
                      {(permissions.canEditRecords || permissions.canDeleteLateArrivals) && (
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {permissions.canEditRecords && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRecord(rec);
                                  setFormOpen(true);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0F2D52] transition-colors"
                                title="Edit record"
                                aria-label={`Edit cancellation for ${rec.lecturerName}`}
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                            )}
                            {permissions.canDeleteLateArrivals && (
                              <button
                                type="button"
                                onClick={() => setDeletingRecord(rec)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50/70 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors"
                                title="Delete record"
                                aria-label={`Delete cancellation for ${rec.lecturerName}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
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

        {/* Pagination */}
        {filteredRecords.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span>
              Page <strong className="font-mono-tabular">{currentPage}</strong> of{' '}
              <strong className="font-mono-tabular">{totalPages}</strong> ·{' '}
              {filteredRecords.length} total records
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {formOpen && (
        <LectureCancellationFormModal
          key={editingRecord?.id || 'new'}
          open={formOpen}
          editingRecord={editingRecord}
          lecturers={lecturers}
          departments={departments}
          batches={batches}
          courseModules={courseModules}
          extraBatchNames={extraBatchNames}
          extraModuleNames={extraModuleNames}
          onClose={() => {
            setFormOpen(false);
            setEditingRecord(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingRecord}
        title="Delete Lecture Cancellation Record"
        description={
          deletingRecord
            ? `Permanently delete the ${deletingRecord.status} record for ${deletingRecord.lecturerName} (${deletingRecord.batchNumber}) on ${deletingRecord.date}?`
            : ''
        }
        confirmLabel="Delete Record"
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingRecord(null)}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        title="Delete Selected Cancellation Records"
        description={`Are you sure you want to permanently delete ${selectedRecords.length} selected lecture cancellation record(s)?`}
        confirmLabel={`Delete ${selectedRecords.length} Record(s)`}
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmBulkDelete()}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
};
