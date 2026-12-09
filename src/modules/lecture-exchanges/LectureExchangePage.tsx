import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Edit2,
  FileSpreadsheet,
  FileText,
  Filter,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type { Department, LectureExchangeRecord, Lecturer } from '../../core/types';
import { ConfirmDialog } from '../../components/shared/ConfirmDialog';
import { useToast } from '../../components/shared/ToastContext';
import { formatDateDisplay } from '../late-arrivals/timeUtils';
import {
  exportLectureExchangesExcel,
  exportLectureExchangesPdf,
} from './exchangeExportService';
import { LectureExchangeFormModal } from './LectureExchangeFormModal';
import {
  bulkDeleteLectureExchangeRecords,
  deleteLectureExchangeRecord,
} from './lectureExchangeService';

interface LectureExchangePageProps {
  records: LectureExchangeRecord[];
  lecturers: Lecturer[];
  departments: Department[];
  loading: boolean;
}

const PAGE_SIZE = 15;

export const LectureExchangePage: React.FC<LectureExchangePageProps> = ({
  records,
  lecturers,
  departments,
  loading,
}) => {
  const { userProfile, permissions } = useAuth();
  const { showToast } = useToast();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [lecturerFilter, setLecturerFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modal & delete states
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<LectureExchangeRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<LectureExchangeRecord | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      if (departmentFilter && r.departmentId !== departmentFilter) return false;
      if (
        lecturerFilter &&
        r.originalLecturerId !== lecturerFilter &&
        r.actingLecturerId !== lecturerFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${r.program} ${r.departmentName} ${r.originalModule} ${r.originalLecturerName} ${r.originalLecturerCode} ${r.conductedModule} ${r.actingLecturerName} ${r.actingLecturerCode} ${r.remark}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, fromDate, toDate, departmentFilter, lecturerFilter, searchQuery]);

  const kpis = useMemo(() => {
    const origSet = new Set<string>();
    const actSet = new Set<string>();
    const deptSet = new Set<string>();
    for (const r of filteredRecords) {
      origSet.add(r.originalLecturerId);
      actSet.add(r.actingLecturerId);
      deptSet.add(r.departmentId);
    }
    return {
      total: filteredRecords.length,
      distinctOriginal: origSet.size,
      distinctActing: actSet.size,
      distinctDepts: deptSet.size,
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
    setLecturerFilter('');
    setPage(1);
  };

  const scopeLabel = useMemo(() => {
    const parts: string[] = [];
    if (departmentFilter) {
      const d = departments.find((x) => x.id === departmentFilter);
      if (d) parts.push(d.name);
    }
    if (fromDate || toDate) {
      parts.push(`${fromDate || '...'} to ${toDate || '...'}`);
    }
    return parts.length > 0 ? parts.join(' · ') : 'All Recorded Exchanges';
  }, [departmentFilter, departments, fromDate, toDate]);

  const handleExport = async (format: 'xlsx' | 'pdf') => {
    if (filteredRecords.length === 0) {
      showToast('error', 'No records to export', 'Add or adjust filters to include exchange rows.');
      return;
    }
    setExporting(format);
    try {
      if (format === 'xlsx') {
        await exportLectureExchangesExcel(filteredRecords, scopeLabel);
      } else {
        exportLectureExchangesPdf(filteredRecords, scopeLabel);
      }
      showToast(
        'success',
        `${format.toUpperCase()} Report Downloaded`,
        `Exported ${filteredRecords.length} mutual exchange record(s).`
      );
    } catch (err) {
      showToast(
        'error',
        'Export failed',
        err instanceof Error ? err.message : 'Unable to generate report.'
      );
    } finally {
      setExporting(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userProfile || !deletingRecord) return;
    setDeletingBusy(true);
    try {
      await deleteLectureExchangeRecord(userProfile, deletingRecord);
      showToast(
        'success',
        'Exchange deleted',
        `Removed mutual exchange record on ${deletingRecord.date}.`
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
        err instanceof Error ? err.message : 'Unable to delete mutual exchange.'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (!userProfile || selectedRecords.length === 0) return;
    setDeletingBusy(true);
    try {
      const count = await bulkDeleteLectureExchangeRecords(userProfile, selectedRecords);
      showToast(
        'success',
        'Records deleted',
        `Removed ${count} selected mutual exchange record(s).`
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
      {/* Header + Report Export Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Mutual Lecture Exchange
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track mutual lecture coverage across programs, departments, and faculty with instant user reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exporting !== null || filteredRecords.length === 0}
            onClick={() => void handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            {exporting === 'xlsx' ? 'Exporting...' : 'Report Excel (.xlsx)'}
          </button>

          <button
            type="button"
            disabled={exporting !== null || filteredRecords.length === 0}
            onClick={() => void handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="h-4 w-4 text-red-700" />
            {exporting === 'pdf' ? 'Exporting...' : 'Report PDF (.pdf)'}
          </button>

          {permissions.canEditRecords && (
            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Record Mutual Exchange
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Exchanges</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
            {kpis.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Original Lecturers</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
            {kpis.distinctOriginal}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Acting Lecturers</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
            {kpis.distinctActing}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Departments Covered</p>
          <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
            {kpis.distinctDepts}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <span>Search & Filter Mutual Exchanges</span>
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
              placeholder="Search program, module, lecturer, or remark..."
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
            value={lecturerFilter}
            onChange={(e) => {
              setLecturerFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">All Lecturers (Original or Acting)</option>
            {lecturers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.staffCode})
              </option>
            ))}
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
                      aria-label="Select all exchanges on this page"
                      className="rounded border-slate-300 text-[#0F2D52]"
                    />
                  </th>
                )}
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Program</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Original Module</th>
                <th className="py-3 px-3">Original Lecturer</th>
                <th className="py-3 px-3">Conducted Module</th>
                <th className="py-3 px-3">Acting Lecturer (Instead of Assigned)</th>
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
                    <td colSpan={permissions.canDeleteLateArrivals ? 10 : 9} className="py-4 px-4">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : pageRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={permissions.canDeleteLateArrivals ? 10 : 9}
                    className="py-14 px-6 text-center"
                  >
                    <ArrowLeftRight className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-800">
                      No mutual lecture exchange records found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {records.length === 0
                        ? 'Record the first mutual lecture exchange to start tracking substitutions.'
                        : 'Try clearing or adjusting your search filters.'}
                    </p>
                  </td>
                </tr>
              ) : (
                pageRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                    {permissions.canDeleteLateArrivals && (
                      <td className="py-3 pl-3 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(rec.id)}
                          onChange={() => toggleSelectRow(rec.id)}
                          aria-label={`Select exchange on ${rec.date}`}
                          className="rounded border-slate-300 text-[#0F2D52]"
                        />
                      </td>
                    )}
                    <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-slate-700">
                      {formatDateDisplay(rec.date)}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 max-w-[140px] truncate" title={rec.program}>
                      {rec.program}
                    </td>
                    <td className="py-3 px-3 text-slate-700 max-w-[150px] truncate" title={rec.departmentName}>
                      {rec.departmentName}
                    </td>
                    <td className="py-3 px-3 text-slate-800 max-w-[150px] truncate" title={rec.originalModule}>
                      {rec.originalModule}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 whitespace-nowrap">
                        {rec.originalLecturerName}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-slate-500">
                        {rec.originalLecturerCode}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-800 max-w-[150px] truncate" title={rec.conductedModule}>
                      {rec.conductedModule}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-[#0F2D52] whitespace-nowrap">
                        {rec.actingLecturerName}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-slate-500">
                        {rec.actingLecturerCode}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-[160px] truncate" title={rec.remark}>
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
                              title="Edit exchange"
                              aria-label={`Edit exchange on ${rec.date}`}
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
                              title="Delete exchange"
                              aria-label={`Delete exchange on ${rec.date}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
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
        <LectureExchangeFormModal
          key={editingRecord?.id || 'new'}
          open={formOpen}
          editingRecord={editingRecord}
          lecturers={lecturers}
          departments={departments}
          onClose={() => {
            setFormOpen(false);
            setEditingRecord(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingRecord}
        title="Delete Mutual Lecture Exchange"
        description={
          deletingRecord
            ? `Are you sure you want to permanently delete the exchange on ${deletingRecord.date} (${deletingRecord.originalLecturerName} → ${deletingRecord.actingLecturerName})?`
            : ''
        }
        confirmLabel="Delete Exchange"
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingRecord(null)}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        title="Delete Selected Mutual Exchanges"
        description={`Are you sure you want to permanently delete ${selectedRecords.length} selected mutual lecture exchange record(s)?`}
        confirmLabel={`Delete ${selectedRecords.length} Record(s)`}
        variant="danger"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmBulkDelete()}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
};
