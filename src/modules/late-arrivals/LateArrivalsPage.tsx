import React, { useMemo, useState } from 'react';
import {
  Edit2,
  Filter,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type { Department, LateArrivalRecord, Lecturer } from '../../core/types';
import { ConfirmDialog } from '../../components/shared/ConfirmDialog';
import { useToast } from '../../components/shared/ToastContext';
import { LateArrivalFormModal } from './LateArrivalFormModal';
import { bulkDeleteLateArrivalRecords, deleteLateArrivalRecord } from './lateArrivalService';
import { formatDateDisplay, formatTime12h } from './timeUtils';

interface LateArrivalsPageProps {
  records: LateArrivalRecord[];
  lecturers: Lecturer[];
  departments: Department[];
  loading: boolean;
}

const PAGE_SIZE = 15;

export const LateArrivalsPage: React.FC<LateArrivalsPageProps> = ({
  records,
  lecturers,
  departments,
  loading,
}) => {
  const { userProfile, permissions } = useAuth();
  const { showToast } = useToast();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [lecturerFilter, setLecturerFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [minLateFilter, setMinLateFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modals & selection
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<LateArrivalRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<LateArrivalRecord | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const uniqueMonths = useMemo(() => {
    const set = new Set(records.map((r) => r.yearMonth));
    return Array.from(set).sort().reverse();
  }, [records]);

  const uniqueBatches = useMemo(() => {
    const set = new Set(records.map((r) => r.batchNumber));
    return Array.from(set).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minLate = minLateFilter !== '' ? Number(minLateFilter) : null;

    return records.filter((r) => {
      if (dateFilter && r.date !== dateFilter) return false;
      if (monthFilter && r.yearMonth !== monthFilter) return false;
      if (lecturerFilter && r.lecturerId !== lecturerFilter) return false;
      if (departmentFilter && r.departmentId !== departmentFilter) return false;
      if (batchFilter && r.batchNumber !== batchFilter) return false;
      if (minLate !== null && !Number.isNaN(minLate) && r.lateMinutes < minLate) {
        return false;
      }
      if (q) {
        const hay = `${r.lecturerName} ${r.lecturerCode} ${r.departmentName} ${r.batchNumber} ${r.reason} ${r.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    records,
    searchQuery,
    dateFilter,
    monthFilter,
    lecturerFilter,
    departmentFilter,
    batchFilter,
    minLateFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRecords = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, currentPage]);

  const totalFilteredLateMinutes = useMemo(
    () => filteredRecords.reduce((acc, r) => acc + r.lateMinutes, 0),
    [filteredRecords]
  );

  const resetFilters = () => {
    setSearchQuery('');
    setDateFilter('');
    setMonthFilter('');
    setLecturerFilter('');
    setDepartmentFilter('');
    setBatchFilter('');
    setMinLateFilter('');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!userProfile || !deletingRecord) return;
    setDeletingBusy(true);
    try {
      await deleteLateArrivalRecord(userProfile, deletingRecord);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deletingRecord.id);
        return next;
      });
      showToast(
        'success',
        'Record deleted',
        `Removed entry for ${deletingRecord.lecturerName} on ${deletingRecord.date}.`
      );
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

  const handleConfirmBulkDelete = async () => {
    if (!userProfile || selectedRecords.length === 0) return;
    setDeletingBusy(true);
    try {
      const count = await bulkDeleteLateArrivalRecords(userProfile, selectedRecords);
      showToast(
        'success',
        'Records deleted',
        `Removed ${count} selected late-arrival record(s).`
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
            Lecturer Late Arrival Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Showing {filteredRecords.length} records ·{' '}
            <span className="font-mono-tabular font-semibold text-slate-800">
              {totalFilteredLateMinutes.toLocaleString()}
            </span>{' '}
            total late minutes (Asia/Colombo)
          </p>
        </div>

        {permissions.canEditRecords && (
          <button
            type="button"
            onClick={() => {
              setEditingRecord(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Record Late Arrival
          </button>
        )}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search lecturer, staff code, batch, or reason..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
            />
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by exact date"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-[#0F2D52] focus:outline-none"
          />

          <select
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by month"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
          >
            <option value="">All Months</option>
            {uniqueMonths.map((ym) => (
              <option key={ym} value={ym}>
                {ym}
              </option>
            ))}
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by department"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={lecturerFilter}
            onChange={(e) => {
              setLecturerFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by lecturer"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
          >
            <option value="">All Lecturers</option>
            {lecturers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.staffCode})
              </option>
            ))}
          </select>

          <select
            value={batchFilter}
            onChange={(e) => {
              setBatchFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by batch"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
          >
            <option value="">All Batches</option>
            {uniqueBatches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={minLateFilter}
            onChange={(e) => {
              setMinLateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by minimum late minutes"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F2D52] focus:outline-none"
          >
            <option value="">Any Late Duration</option>
            <option value="1">Late &gt; 0 mins</option>
            <option value="10">Late ≥ 10 mins</option>
            <option value="15">Late ≥ 15 mins</option>
            <option value="30">Late ≥ 30 mins</option>
            <option value="60">Late ≥ 60 mins</option>
          </select>
        </div>
      </div>

      {/* Bulk Selection Bar */}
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
                <th className="py-3 px-3">Lecturer</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Batch</th>
                <th className="py-3 px-3">Scheduled</th>
                <th className="py-3 px-3">Actual Start</th>
                <th className="py-3 px-3 text-right">Late (min)</th>
                <th className="py-3 px-3">Reason</th>
                {(permissions.canEditRecords || permissions.canDeleteLateArrivals) && (
                  <th className="py-3 px-3 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td colSpan={permissions.canDeleteLateArrivals ? 10 : 9} className="py-4 px-4">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : pageRecords.length === 0 ? (
                <tr>
                  <td colSpan={permissions.canDeleteLateArrivals ? 10 : 9} className="py-14 px-6 text-center">
                    <p className="text-sm font-semibold text-slate-800">
                      No late-arrival records match your current view
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {records.length === 0
                        ? 'Log the first lecturer late-arrival incident to begin tracking.'
                        : 'Try clearing or adjusting your search filters.'}
                    </p>
                    {permissions.canEditRecords && records.length === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecord(null);
                          setFormOpen(true);
                        }}
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163d6e]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Log First Entry
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                pageRecords.map((rec) => {
                  const severityClass =
                    rec.lateMinutes === 0
                      ? 'text-emerald-700'
                      : rec.lateMinutes >= 30
                      ? 'text-red-700 font-bold'
                      : rec.lateMinutes >= 15
                      ? 'text-amber-700 font-semibold'
                      : 'text-slate-900 font-semibold';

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
                      <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-xs text-slate-700">
                        {formatDateDisplay(rec.date)}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 whitespace-nowrap">
                          {rec.lecturerName}
                        </p>
                        <p className="text-xs font-mono-tabular text-slate-500">
                          {rec.lecturerCode}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 max-w-[180px] truncate" title={rec.departmentName}>
                        {rec.departmentName}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono-tabular text-slate-700 whitespace-nowrap">
                        {rec.batchNumber}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-xs text-slate-600">
                        {formatTime12h(rec.scheduledStartTime)} – {formatTime12h(rec.scheduledEndTime)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-xs text-slate-800">
                        {formatTime12h(rec.actualStartTime)}
                      </td>
                      <td className={`py-3 px-3 text-right whitespace-nowrap font-mono-tabular text-sm ${severityClass}`}>
                        {rec.lateMinutes}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 max-w-[180px] truncate" title={rec.reason}>
                        {rec.reason}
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
                                aria-label={`Edit record for ${rec.lecturerName}`}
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
                                aria-label={`Delete record for ${rec.lecturerName}`}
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
        <LateArrivalFormModal
          key={editingRecord?.id || 'new'}
          open={formOpen}
          editingRecord={editingRecord}
          lecturers={lecturers}
          departments={departments}
          existingRecords={records}
          onClose={() => {
            setFormOpen(false);
            setEditingRecord(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingRecord}
        title="Delete Late Arrival Record"
        description={
          deletingRecord
            ? `Are you sure you want to permanently delete the record for ${deletingRecord.lecturerName} on ${deletingRecord.date} (${deletingRecord.lateMinutes} minutes)? All reports and cumulative totals will immediately recalculate.`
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
        title="Delete Selected Late Arrival Records"
        description={`Are you sure you want to permanently delete ${selectedRecords.length} selected late-arrival record(s)? All reports and cumulative totals will immediately recalculate.`}
        confirmLabel={`Delete ${selectedRecords.length} Record(s)`}
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmBulkDelete()}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
};
